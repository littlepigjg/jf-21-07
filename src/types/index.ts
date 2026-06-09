export interface Frame {
  id: string;
  imageData: ImageData;
  delay: number;
  width: number;
  height: number;
  disposalMethod: number;
}

export interface Caption {
  id: string;
  text: string;
  frameRange: [number, number];
  x: number;
  y: number;
  fontSize: number;
  fontFamily: string;
  color: string;
  strokeColor: string;
  strokeWidth: number;
  align: 'left' | 'center' | 'right';
}

export interface CropConfig {
  enabled: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ExportConfig {
  colors: number;
  quality: number;
  fps: number;
  dither: boolean;
  repeat: number;
  width: number;
  height: number;
}

export type FilterParamType = 'float' | 'int' | 'vec2' | 'vec3' | 'vec4' | 'color' | 'boolean';

export interface FilterParam {
  name: string;
  label: string;
  type: FilterParamType;
  defaultValue: number | number[] | boolean;
  min?: number;
  max?: number;
  step?: number;
  options?: { label: string; value: number | number[] | boolean }[];
}

export interface FilterShader {
  vertex: string;
  fragment: string;
}

export interface FilterDefinition {
  id: string;
  name: string;
  description: string;
  category: string;
  params: FilterParam[];
  shader: FilterShader;
  supportsParallel: boolean;
  isCustom?: boolean;
}

export interface FilterInstance {
  id: string;
  filterId: string;
  name: string;
  enabled: boolean;
  params: Record<string, number | number[] | boolean>;
  group?: number;
  order: number;
  opacity?: number;
  blendMode?: FilterBlendMode;
}

export type FilterBlendMode = 'normal' | 'add' | 'multiply' | 'screen' | 'overlay';

export interface CustomFilterDefinition extends FilterDefinition {
  isCustom: true;
  author?: string;
  version?: string;
  tags?: string[];
}

export interface FilterPreset {
  id: string;
  name: string;
  description: string;
  thumbnail?: string;
  filters: FilterInstance[];
  isBuiltIn?: boolean;
  tags?: string[];
  createdAt: number;
  updatedAt: number;
}

export type PipelineExecutionMode = 'sequential' | 'optimized' | 'parallel';

export interface PipelineStats {
  totalFilters: number;
  activeFilters: number;
  parallelGroups: number;
  sequentialPasses: number;
  executionTime: number;
  gpuTime: number;
  drawCalls: number;
  shaderSwitches: number;
  textureMemory: number;
}

export interface PipelineExecutionResult {
  success: boolean;
  outputTexture?: WebGLTexture;
  outputImageData?: ImageData;
  stats: PipelineStats;
  error?: string;
}

export interface ShaderValidationResult {
  valid: boolean;
  error?: string;
  errorLine?: number;
  uniforms?: string[];
  attributes?: string[];
}

export interface FilterPipelinePlugin {
  id: string;
  name: string;
  version: string;
  filters: CustomFilterDefinition[];
}

export interface EditorState {
  frames: Frame[];
  selectedFrameIndex: number;
  captions: Caption[];
  crop: CropConfig;
  exportConfig: ExportConfig;
  isPlaying: boolean;
  playbackSpeed: number;
  currentFrameIndex: number;
  canvasWidth: number;
  canvasHeight: number;
  filters: FilterInstance[];
  filterPresets: FilterPreset[];
  customFilters: CustomFilterDefinition[];
  pipelineMode: PipelineExecutionMode;
  showFilterPanel: boolean;
  activePresetId?: string;
}
