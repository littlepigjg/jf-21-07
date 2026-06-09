import type {
  FilterDefinition,
  FilterInstance,
  FilterParam,
  PipelineExecutionMode,
  PipelineStats,
  PipelineExecutionResult,
  ShaderValidationResult,
  FilterBlendMode,
  CustomFilterDefinition,
} from '@/types';
import { getFilterDefinition, registerCustomFilter } from './registry';
import {
  PASS_THROUGH_FRAGMENT,
  DEFAULT_VERTEX_SHADER,
  createMultiInputFragmentShader,
} from './shaders';

export interface RendererStats {
  drawCalls: number;
  shaderCompilations: number;
  textureSwaps: number;
}

interface CompiledProgram {
  program: WebGLProgram;
  uniformLocations: Map<string, WebGLUniformLocation | null>;
  attribLocations: Map<string, number>;
}

interface FilterGroup {
  filters: FilterInstance[];
  canParallel: boolean;
  blendMode: FilterBlendMode;
}

const MAX_PARALLEL_TEXTURES = 8;

export class FilterPipeline {
  private gl: WebGLRenderingContext | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private programs: Map<string, CompiledProgram> = new Map();
  private framebuffers: WebGLFramebuffer[] = [];
  private textures: WebGLTexture[] = [];
  private tempTextures: WebGLTexture[] = [];
  private quadBuffer: WebGLBuffer | null = null;
  private texCoordBuffer: WebGLBuffer | null = null;
  private currentWidth: number = 0;
  private currentHeight: number = 0;
  private stats: RendererStats = { drawCalls: 0, shaderCompilations: 0, textureSwaps: 0 };
  private customShaders: Map<string, string> = new Map();
  private inputTexture: WebGLTexture | null = null;
  private startTime: number = 0;

  constructor() {}

  init(): boolean {
    this.canvas = document.createElement('canvas');
    this.gl = this.canvas.getContext('webgl', { preserveDrawingBuffer: true });
    if (!this.gl) {
      console.warn('WebGL not supported, falling back to Canvas 2D');
      return false;
    }
    this.setupQuadBuffers();
    return true;
  }

  private setupQuadBuffers(): void {
    if (!this.gl) return;
    const gl = this.gl;

    const quadVertices = new Float32Array([
      -1, -1, 1, -1, -1, 1,
      -1, 1, 1, -1, 1, 1,
    ]);
    this.quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW);

    const texCoords = new Float32Array([
      0, 0, 1, 0, 0, 1,
      0, 1, 1, 0, 1, 1,
    ]);
    this.texCoordBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.texCoordBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, texCoords, gl.STATIC_DRAW);
  }

  setSize(width: number, height: number): void {
    if (!this.canvas || !this.gl) return;
    if (this.currentWidth === width && this.currentHeight === height) return;

    this.currentWidth = width;
    this.currentHeight = height;
    this.canvas.width = width;
    this.canvas.height = height;
    this.cleanupFramebuffers();
    this.cleanupTextures();
    this.createFramebuffers();
    this.createTempTextures();
  }

  private createFramebuffers(): void {
    if (!this.gl) return;
    const gl = this.gl;

    for (let i = 0; i < 2; i++) {
      const fb = gl.createFramebuffer();
      if (!fb) continue;
      this.framebuffers.push(fb);

      const tex = this.createTexture(this.currentWidth, this.currentHeight);
      if (!tex) continue;
      this.textures.push(tex);

      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  private createTempTextures(): void {
    if (!this.gl) return;
    for (let i = 0; i < MAX_PARALLEL_TEXTURES; i++) {
      const tex = this.createTexture(this.currentWidth, this.currentHeight);
      if (tex) this.tempTextures.push(tex);
    }
  }

  private createTexture(width: number, height: number): WebGLTexture | null {
    if (!this.gl) return null;
    const gl = this.gl;
    const tex = gl.createTexture();
    if (!tex) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return tex;
  }

  private uploadImageData(imageData: ImageData): WebGLTexture | null {
    if (!this.gl) return null;
    const gl = this.gl;
    const tex = this.createTexture(imageData.width, imageData.height);
    if (!tex) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imageData);
    return tex;
  }

  private cleanupFramebuffers(): void {
    if (!this.gl) return;
    this.framebuffers.forEach((fb) => this.gl!.deleteFramebuffer(fb));
    this.framebuffers = [];
  }

  private cleanupTextures(): void {
    if (!this.gl) return;
    this.textures.forEach((tex) => this.gl!.deleteTexture(tex));
    this.tempTextures.forEach((tex) => this.gl!.deleteTexture(tex));
    if (this.inputTexture) this.gl.deleteTexture(this.inputTexture);
    this.textures = [];
    this.tempTextures = [];
    this.inputTexture = null;
  }

  setCustomShader(filterId: string, fragment: string): void {
    this.customShaders.set(filterId, fragment);
    this.programs.delete(filterId);
    this.programs.delete(`blend_${filterId}`);
  }

  registerCustomFilter(def: CustomFilterDefinition): void {
    registerCustomFilter(def);
    if (def.shader?.fragment) {
      this.customShaders.set(def.id, def.shader.fragment);
    }
  }

  private getOrCompileProgram(filter: FilterDefinition): CompiledProgram | null {
    const cached = this.programs.get(filter.id);
    if (cached) return cached;

    if (!this.gl) return null;
    const gl = this.gl;

    const vertexShader = this.compileShader(gl.VERTEX_SHADER, filter.shader.vertex);
    const fragmentShader = this.compileShader(gl.FRAGMENT_SHADER, filter.shader.fragment);
    if (!vertexShader || !fragmentShader) return null;

    const program = gl.createProgram();
    if (!program) return null;

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Program link error:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      return null;
    }

    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);

    const uniformLocations = new Map<string, WebGLUniformLocation | null>();
    const attribLocations = new Map<string, number>();
    const programInfo: CompiledProgram = { program, uniformLocations, attribLocations };

    this.programs.set(filter.id, programInfo);
    this.stats.shaderCompilations++;
    return programInfo;
  }

  private compileShader(type: number, source: string): WebGLShader | null {
    if (!this.gl) return null;
    const gl = this.gl;
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const errorLog = gl.getShaderInfoLog(shader);
      console.error('Shader compile error:', errorLog);
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  validateShader(fragment: string): ShaderValidationResult {
    if (!this.gl) return { valid: false, error: 'WebGL not initialized' };
    const gl = this.gl;

    const vertexShader = this.compileShader(gl.VERTEX_SHADER, DEFAULT_VERTEX_SHADER);
    if (!vertexShader) {
      return { valid: false, error: 'Vertex shader compilation failed' };
    }

    const shader = gl.createShader(gl.FRAGMENT_SHADER);
    if (!shader) {
      gl.deleteShader(vertexShader);
      return { valid: false, error: 'Failed to create shader object' };
    }

    gl.shaderSource(shader, fragment);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const error = gl.getShaderInfoLog(shader) || 'Unknown shader error';
      gl.deleteShader(shader);
      gl.deleteShader(vertexShader);

      const lineMatch = error.match(/ERROR: (\d+):/);
      const errorLine = lineMatch ? parseInt(lineMatch[1]) : undefined;

      return { valid: false, error, errorLine };
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(shader);
      gl.deleteShader(vertexShader);
      return { valid: false, error: 'Failed to create program' };
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, shader);
    gl.linkProgram(program);

    const uniforms: string[] = [];
    const attributes: string[] = [];

    if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const uniformCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < uniformCount; i++) {
        const info = gl.getActiveUniform(program, i);
        if (info && info.name !== 'u_image' && info.name !== 'u_resolution') {
          uniforms.push(info.name);
        }
      }

      const attribCount = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
      for (let i = 0; i < attribCount; i++) {
        const info = gl.getActiveAttrib(program, i);
        if (info) attributes.push(info.name);
      }
    }

    gl.deleteProgram(program);
    gl.deleteShader(shader);
    gl.deleteShader(vertexShader);

    return { valid: true, uniforms, attributes };
  }

  private setUniforms(
    programInfo: CompiledProgram,
    params: Record<string, number | number[] | boolean>,
    filterDef: FilterDefinition,
    textureUnit: number = 0
  ): void {
    if (!this.gl) return;
    const gl = this.gl;

    const setUniform = (name: string, type: FilterParam['type'], value: number | number[] | boolean) => {
      const loc = programInfo.uniformLocations.get(name) ?? gl.getUniformLocation(programInfo.program, name);
      programInfo.uniformLocations.set(name, loc);
      if (loc === null) return;

      switch (type) {
        case 'float':
        case 'color':
          if (Array.isArray(value)) {
            gl.uniform1f(loc, value[0] as number);
          } else {
            gl.uniform1f(loc, value as number);
          }
          break;
        case 'int':
          gl.uniform1i(loc, value as number);
          break;
        case 'vec2':
          gl.uniform2fv(loc, value as number[]);
          break;
        case 'vec3':
          gl.uniform3fv(loc, value as number[]);
          break;
        case 'vec4':
          gl.uniform4fv(loc, value as number[]);
          break;
        case 'boolean':
          gl.uniform1i(loc, value ? 1 : 0);
          break;
      }
    };

    for (const paramDef of filterDef.params) {
      const value = params[paramDef.name];
      if (value !== undefined) {
        setUniform(paramDef.name, paramDef.type, value);
      }
    }

    const resLoc = programInfo.uniformLocations.get('u_resolution') ?? gl.getUniformLocation(programInfo.program, 'u_resolution');
    programInfo.uniformLocations.set('u_resolution', resLoc);
    if (resLoc !== null) {
      gl.uniform2f(resLoc, this.currentWidth, this.currentHeight);
    }

    const imgLoc = programInfo.uniformLocations.get('u_image') ?? gl.getUniformLocation(programInfo.program, 'u_image');
    programInfo.uniformLocations.set('u_image', imgLoc);
    if (imgLoc !== null) {
      gl.uniform1i(imgLoc, textureUnit);
    }
  }

  private bindQuad(programInfo: CompiledProgram): void {
    if (!this.gl || !this.quadBuffer || !this.texCoordBuffer) return;
    const gl = this.gl;

    const posLoc = programInfo.attribLocations.get('a_position') ?? gl.getAttribLocation(programInfo.program, 'a_position');
    programInfo.attribLocations.set('a_position', posLoc);
    if (posLoc >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
    }

    const texLoc = programInfo.attribLocations.get('a_texCoord') ?? gl.getAttribLocation(programInfo.program, 'a_texCoord');
    programInfo.attribLocations.set('a_texCoord', texLoc);
    if (texLoc >= 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.texCoordBuffer);
      gl.enableVertexAttribArray(texLoc);
      gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 0, 0);
    }
  }

  private drawQuad(): void {
    if (!this.gl) return;
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 6);
    this.stats.drawCalls++;
  }

  private applyFilterSingle(
    inputTexture: WebGLTexture,
    outputFramebuffer: WebGLFramebuffer | null,
    filter: FilterInstance,
    textureUnit: number = 0
  ): boolean {
    if (!this.gl) return false;
    const gl = this.gl;

    const shaderFragment = this.customShaders.get(filter.filterId);
    const filterDef = getFilterDefinition(filter.filterId, shaderFragment);
    if (!filterDef) return false;

    const programInfo = this.getOrCompileProgram(filterDef);
    if (!programInfo) return false;

    gl.useProgram(programInfo.program);
    this.bindQuad(programInfo);
    this.setUniforms(programInfo, filter.params, filterDef, textureUnit);

    gl.activeTexture(gl.TEXTURE0 + textureUnit);
    gl.bindTexture(gl.TEXTURE_2D, inputTexture);
    this.stats.textureSwaps++;

    gl.bindFramebuffer(gl.FRAMEBUFFER, outputFramebuffer);
    gl.viewport(0, 0, this.currentWidth, this.currentHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.drawQuad();

    return true;
  }

  private renderToScreen(texture: WebGLTexture): void {
    if (!this.gl) return;

    const passDef: FilterDefinition = {
      id: '_pass_through',
      name: '',
      description: '',
      category: '',
      params: [],
      shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: PASS_THROUGH_FRAGMENT },
      supportsParallel: true,
    };
    const passProgram = this.getOrCompileProgram(passDef);
    if (!passProgram) return;

    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    this.gl.viewport(0, 0, this.currentWidth, this.currentHeight);
    this.gl.clearColor(0, 0, 0, 0);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);

    this.gl.useProgram(passProgram.program);
    this.bindQuad(passProgram);
    this.gl.activeTexture(this.gl.TEXTURE0);
    this.gl.bindTexture(this.gl.TEXTURE_2D, texture);
    const imgLoc = this.gl.getUniformLocation(passProgram.program, 'u_image');
    if (imgLoc) this.gl.uniform1i(imgLoc, 0);
    this.drawQuad();
  }

  private optimizeFilterGroups(filters: FilterInstance[], mode: PipelineExecutionMode): FilterGroup[] {
    const active = filters.filter((f) => f.enabled).sort((a, b) => a.order - b.order);

    if (mode === 'sequential') {
      return active.map((f) => ({
        filters: [f],
        canParallel: false,
        blendMode: f.blendMode || 'normal',
      }));
    }

    const groups: FilterGroup[] = [];
    let currentGroup: FilterInstance[] = [];
    let currentBlendMode: FilterBlendMode = 'normal';

    for (const filter of active) {
      const shaderFragment = this.customShaders.get(filter.filterId);
      const filterDef = getFilterDefinition(filter.filterId, shaderFragment);
      const canParallel = filterDef?.supportsParallel ?? false;
      const blendMode = filter.blendMode || 'normal';

      if (!canParallel) {
        if (currentGroup.length > 0) {
          groups.push({ filters: currentGroup, canParallel: true, blendMode: currentBlendMode });
          currentGroup = [];
        }
        groups.push({ filters: [filter], canParallel: false, blendMode });
      } else {
        if (currentGroup.length > 0) {
          const lastFilter = currentGroup[currentGroup.length - 1];
          const sameGroup = filter.group !== undefined && lastFilter.group === filter.group;
          const sameBlend = blendMode === currentBlendMode;
          const hasRoom = currentGroup.length < MAX_PARALLEL_TEXTURES;

          if ((sameGroup || mode === 'parallel') && sameBlend && hasRoom) {
            currentGroup.push(filter);
          } else {
            groups.push({ filters: currentGroup, canParallel: true, blendMode: currentBlendMode });
            currentGroup = [filter];
            currentBlendMode = blendMode;
          }
        } else {
          currentGroup = [filter];
          currentBlendMode = blendMode;
        }
      }
    }

    if (currentGroup.length > 0) {
      groups.push({ filters: currentGroup, canParallel: true, blendMode: currentBlendMode });
    }

    return groups;
  }

  private processParallelGroupGPU(
    inputTex: WebGLTexture,
    group: FilterGroup,
    outputFbIndex: number
  ): boolean {
    if (!this.gl || group.filters.length === 0) return false;
    const gl = this.gl;

    if (group.filters.length === 1) {
      return this.applyFilterSingle(
        inputTex,
        this.framebuffers[outputFbIndex % 2],
        group.filters[0],
        0
      );
    }

    const batchSize = Math.min(group.filters.length, MAX_PARALLEL_TEXTURES);
    for (let i = 0; i < batchSize; i++) {
      const filter = group.filters[i];
      this.applyFilterSingle(inputTex, null, filter, 0);

      const tex = this.tempTextures[i];
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, this.currentWidth, this.currentHeight, 0);
    }

    const blendShader = createMultiInputFragmentShader(batchSize, group.blendMode);
    const blendDef: FilterDefinition = {
      id: `_blend_${batchSize}_${group.blendMode}`,
      name: '',
      description: '',
      category: '',
      params: [],
      shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: blendShader },
      supportsParallel: false,
    };

    const blendProgram = this.getOrCompileProgram(blendDef);
    if (!blendProgram) return false;

    gl.useProgram(blendProgram.program);
    this.bindQuad(blendProgram);

    for (let i = 0; i < batchSize; i++) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.tempTextures[i]);
      const loc = gl.getUniformLocation(blendProgram.program, `u_texture${i}`);
      if (loc) gl.uniform1i(loc, i);
    }

    const opacities = group.filters.map((f) => f.opacity ?? 1.0);
    const opacityLoc = gl.getUniformLocation(blendProgram.program, 'u_opacities');
    if (opacityLoc) gl.uniform1fv(opacityLoc, new Float32Array(opacities));

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.framebuffers[outputFbIndex % 2]);
    gl.viewport(0, 0, this.currentWidth, this.currentHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.drawQuad();

    return true;
  }

  execute(
    imageData: ImageData,
    filters: FilterInstance[],
    mode: PipelineExecutionMode = 'optimized'
  ): PipelineExecutionResult {
    this.startTime = performance.now();
    this.resetStats();

    const emptyStats: PipelineStats = {
      totalFilters: filters.length,
      activeFilters: 0,
      parallelGroups: 0,
      sequentialPasses: 0,
      executionTime: 0,
      gpuTime: 0,
      drawCalls: 0,
      shaderSwitches: 0,
      textureMemory: 0,
    };

    if (!this.gl || !this.canvas) {
      return { success: false, stats: emptyStats, error: 'WebGL not initialized' };
    }

    this.setSize(imageData.width, imageData.height);

    if (this.inputTexture) {
      this.gl.deleteTexture(this.inputTexture);
    }
    this.inputTexture = this.uploadImageData(imageData);
    if (!this.inputTexture) {
      return { success: false, stats: emptyStats, error: 'Failed to upload texture' };
    }

    const activeFilters = filters.filter((f) => f.enabled);

    if (activeFilters.length === 0) {
      this.renderToScreen(this.inputTexture);
      const ctx = this.canvas.getContext('2d');
      const output = ctx ? ctx.getImageData(0, 0, this.currentWidth, this.currentHeight) : imageData;
      return {
        success: true,
        outputImageData: output,
        stats: {
          ...emptyStats,
          executionTime: performance.now() - this.startTime,
        },
      };
    }

    const groups = this.optimizeFilterGroups(filters, mode);
    let readTex = this.inputTexture;
    let fbIndex = 0;
    let sequentialPasses = 0;
    let parallelGroups = 0;

    for (const group of groups) {
      if (group.canParallel && group.filters.length > 1) {
        const success = this.processParallelGroupGPU(readTex, group, fbIndex);
        if (success) {
          readTex = this.textures[fbIndex % 2];
          fbIndex++;
          parallelGroups++;
        }
      } else {
        for (const filter of group.filters) {
          const outputFb = this.framebuffers[fbIndex % 2];
          const success = this.applyFilterSingle(readTex, outputFb, filter, 0);
          if (success) {
            readTex = this.textures[fbIndex % 2];
            fbIndex++;
            sequentialPasses++;
          }
        }
      }
    }

    this.renderToScreen(readTex);

    const ctx = this.canvas.getContext('2d');
    const output = ctx ? ctx.getImageData(0, 0, this.currentWidth, this.currentHeight) : null;

    const executionTime = performance.now() - this.startTime;
    const textureMemory = (this.currentWidth * this.currentHeight * 4 * (this.textures.length + this.tempTextures.length + 1)) / (1024 * 1024);

    return {
      success: true,
      outputImageData: output || undefined,
      stats: {
        totalFilters: filters.length,
        activeFilters: activeFilters.length,
        parallelGroups,
        sequentialPasses,
        executionTime,
        gpuTime: executionTime,
        drawCalls: this.stats.drawCalls,
        shaderSwitches: this.stats.shaderCompilations,
        textureMemory,
      },
    };
  }

  processImageData(
    imageData: ImageData,
    filters: FilterInstance[],
    mode: 'sequential' | 'optimized' = 'optimized'
  ): ImageData | null {
    const result = this.execute(imageData, filters, mode);
    return result.success ? result.outputImageData || null : null;
  }

  applyFilter(
    inputTexture: WebGLTexture,
    outputFramebuffer: WebGLFramebuffer | null,
    filter: FilterInstance,
    customFragment?: string
  ): boolean {
    if (customFragment) {
      this.customShaders.set(filter.filterId, customFragment);
    }
    return this.applyFilterSingle(inputTexture, outputFramebuffer, filter, 0);
  }

  getStats(): RendererStats {
    return { ...this.stats };
  }

  resetStats(): void {
    this.stats = { drawCalls: 0, shaderCompilations: 0, textureSwaps: 0 };
  }

  getCanvas(): HTMLCanvasElement | null {
    return this.canvas;
  }

  getGL(): WebGLRenderingContext | null {
    return this.gl;
  }

  dispose(): void {
    if (!this.gl) return;
    this.cleanupFramebuffers();
    this.cleanupTextures();
    this.programs.forEach((p) => this.gl!.deleteProgram(p.program));
    this.programs.clear();
    if (this.quadBuffer) this.gl.deleteBuffer(this.quadBuffer);
    if (this.texCoordBuffer) this.gl.deleteBuffer(this.texCoordBuffer);
    this.quadBuffer = null;
    this.texCoordBuffer = null;
    this.gl = null;
    this.canvas = null;
    this.customShaders.clear();
  }
}

let globalRenderer: FilterPipeline | null = null;

export function getGlobalRenderer(): FilterPipeline {
  if (!globalRenderer) {
    globalRenderer = new FilterPipeline();
    globalRenderer.init();
  }
  return globalRenderer;
}

export function disposeGlobalRenderer(): void {
  if (globalRenderer) {
    globalRenderer.dispose();
    globalRenderer = null;
  }
}

export { WebGLRenderer } from './rendererLegacy';
