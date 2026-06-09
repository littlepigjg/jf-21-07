import type { FilterDefinition, FilterInstance, FilterParam } from '@/types';
import { getFilterDefinition } from './registry';
import { PASS_THROUGH_FRAGMENT, DEFAULT_VERTEX_SHADER } from './shaders';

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

export class WebGLRenderer {
  private gl: WebGLRenderingContext | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private programs: Map<string, CompiledProgram> = new Map();
  private framebuffers: WebGLFramebuffer[] = [];
  private textures: WebGLTexture[] = [];
  private quadBuffer: WebGLBuffer | null = null;
  private texCoordBuffer: WebGLBuffer | null = null;
  private currentWidth: number = 0;
  private currentHeight: number = 0;
  private stats: RendererStats = { drawCalls: 0, shaderCompilations: 0, textureSwaps: 0 };
  private customShaders: Map<string, string> = new Map();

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
    this.textures = [];
  }

  setCustomShader(filterId: string, fragment: string): void {
    this.customShaders.set(filterId, fragment);
    this.programs.delete(filterId);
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
      console.error('Shader compile error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  validateShader(fragment: string): { valid: boolean; error?: string } {
    if (!this.gl) return { valid: false, error: 'WebGL not initialized' };
    const gl = this.gl;
    const vertexShader = this.compileShader(gl.VERTEX_SHADER, DEFAULT_VERTEX_SHADER);
    const fragmentShader = this.compileShader(gl.FRAGMENT_SHADER, fragment);
    if (!vertexShader || !fragmentShader) {
      const error = gl.getShaderInfoLog(fragmentShader || vertexShader!);
      if (vertexShader) gl.deleteShader(vertexShader);
      if (fragmentShader) gl.deleteShader(fragmentShader);
      return { valid: false, error: error || 'Unknown shader error' };
    }
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    return { valid: true };
  }

  private setUniforms(programInfo: CompiledProgram, params: Record<string, number | number[] | boolean>, filterDef: FilterDefinition): void {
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
      gl.uniform1i(imgLoc, 0);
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

  applyFilter(
    inputTexture: WebGLTexture,
    outputFramebuffer: WebGLFramebuffer | null,
    filter: FilterInstance,
    customFragment?: string
  ): boolean {
    if (!this.gl) return false;
    const gl = this.gl;

    const shaderFragment = customFragment || this.customShaders.get(filter.id);
    const filterDef = getFilterDefinition(filter.id, shaderFragment);
    if (!filterDef) return false;

    const programInfo = this.getOrCompileProgram(filterDef);
    if (!programInfo) return false;

    gl.useProgram(programInfo.program);
    this.bindQuad(programInfo);
    this.setUniforms(programInfo, filter.params, filterDef);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, inputTexture);
    this.stats.textureSwaps++;

    gl.bindFramebuffer(gl.FRAMEBUFFER, outputFramebuffer);
    gl.viewport(0, 0, this.currentWidth, this.currentHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.drawQuad();

    return true;
  }

  processImageData(imageData: ImageData, filters: FilterInstance[], mode: 'sequential' | 'optimized' = 'optimized'): ImageData | null {
    if (!this.gl || !this.canvas) return null;

    this.setSize(imageData.width, imageData.height);
    this.resetStats();

    const inputTex = this.uploadImageData(imageData);
    if (!inputTex) return null;

    let readTex = inputTex;
    let fbIndex = 0;

    const activeFilters = filters.filter((f) => f.enabled).sort((a, b) => a.order - b.order);

    for (const filter of activeFilters) {
      const outputFb = this.framebuffers[fbIndex % 2];
      const customFragment = this.customShaders.get(filter.id);
      const result = this.applyFilter(readTex, outputFb, filter, customFragment);
      if (!result) continue;
      readTex = this.textures[fbIndex % 2];
      fbIndex++;
    }

    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null);
    this.gl.viewport(0, 0, this.currentWidth, this.currentHeight);
    this.gl.clearColor(0, 0, 0, 0);
    this.gl.clear(this.gl.COLOR_BUFFER_BIT);

    this.gl.activeTexture(this.gl.TEXTURE0);
    this.gl.bindTexture(this.gl.TEXTURE_2D, readTex);

    const passDef: FilterDefinition = {
      id: '_pass',
      name: '',
      description: '',
      category: '',
      params: [],
      shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: PASS_THROUGH_FRAGMENT },
      supportsParallel: true,
    };
    const passProgram = this.getOrCompileProgram(passDef);
    if (passProgram) {
      this.gl.useProgram(passProgram.program);
      this.bindQuad(passProgram);
      const imgLoc = this.gl.getUniformLocation(passProgram.program, 'u_image');
      if (imgLoc) this.gl.uniform1i(imgLoc, 0);
      this.drawQuad();
    }

    this.gl.deleteTexture(inputTex);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) return null;
    return ctx.getImageData(0, 0, this.currentWidth, this.currentHeight);
  }

  getStats(): RendererStats {
    return { ...this.stats };
  }

  resetStats(): void {
    this.stats = { drawCalls: 0, shaderCompilations: 0, textureSwaps: 0 };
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
  }
}
