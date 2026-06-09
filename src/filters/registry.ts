import type { FilterDefinition, CustomFilterDefinition } from '@/types';
import {
  DEFAULT_VERTEX_SHADER,
  GRAYSCALE_FRAGMENT,
  SEPIA_FRAGMENT,
  BRIGHTNESS_FRAGMENT,
  CONTRAST_FRAGMENT,
  SATURATION_FRAGMENT,
  INVERT_FRAGMENT,
  HUE_ROTATE_FRAGMENT,
  BLUR_FRAGMENT,
  SHARPEN_FRAGMENT,
  VIGNETTE_FRAGMENT,
  NOISE_FRAGMENT,
  CHROMA_ABERRATION_FRAGMENT,
  PIXELATE_FRAGMENT,
  EMBOSS_FRAGMENT,
  COLOR_TINT_FRAGMENT,
  GAMMA_FRAGMENT,
  THRESHOLD_FRAGMENT,
} from './shaders';

const customFilters: Map<string, CustomFilterDefinition> = new Map();

export const FILTER_REGISTRY: Record<string, FilterDefinition> = {
  grayscale: {
    id: 'grayscale',
    name: '灰度',
    description: '将图像转换为灰度效果',
    category: '基础调整',
    params: [
      { name: 'u_intensity', label: '强度', type: 'float', defaultValue: 1, min: 0, max: 1, step: 0.01 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: GRAYSCALE_FRAGMENT },
    supportsParallel: true,
  },
  sepia: {
    id: 'sepia',
    name: '怀旧棕褐色',
    description: '将图像转换为复古棕褐色调',
    category: '基础调整',
    params: [
      { name: 'u_intensity', label: '强度', type: 'float', defaultValue: 1, min: 0, max: 1, step: 0.01 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: SEPIA_FRAGMENT },
    supportsParallel: true,
  },
  brightness: {
    id: 'brightness',
    name: '亮度',
    description: '调整图像的整体亮度',
    category: '基础调整',
    params: [
      { name: 'u_brightness', label: '亮度', type: 'float', defaultValue: 0, min: -0.5, max: 0.5, step: 0.01 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: BRIGHTNESS_FRAGMENT },
    supportsParallel: true,
  },
  contrast: {
    id: 'contrast',
    name: '对比度',
    description: '调整图像的对比度',
    category: '基础调整',
    params: [
      { name: 'u_contrast', label: '对比度', type: 'float', defaultValue: 1, min: 0, max: 3, step: 0.01 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: CONTRAST_FRAGMENT },
    supportsParallel: true,
  },
  saturation: {
    id: 'saturation',
    name: '饱和度',
    description: '调整图像的色彩饱和度',
    category: '基础调整',
    params: [
      { name: 'u_saturation', label: '饱和度', type: 'float', defaultValue: 1, min: 0, max: 3, step: 0.01 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: SATURATION_FRAGMENT },
    supportsParallel: true,
  },
  invert: {
    id: 'invert',
    name: '反色',
    description: '反转图像颜色',
    category: '基础调整',
    params: [
      { name: 'u_intensity', label: '强度', type: 'float', defaultValue: 1, min: 0, max: 1, step: 0.01 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: INVERT_FRAGMENT },
    supportsParallel: true,
  },
  hueRotate: {
    id: 'hueRotate',
    name: '色相旋转',
    description: '旋转图像的色相',
    category: '基础调整',
    params: [
      { name: 'u_hue', label: '色相角度', type: 'float', defaultValue: 0, min: 0, max: 360, step: 1 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: HUE_ROTATE_FRAGMENT },
    supportsParallel: true,
  },
  blur: {
    id: 'blur',
    name: '方向模糊',
    description: '按指定方向进行高斯模糊',
    category: '模糊与锐化',
    params: [
      { name: 'u_radius', label: '半径', type: 'float', defaultValue: 5, min: 0, max: 20, step: 0.5 },
      { name: 'u_direction', label: '方向(弧度)', type: 'float', defaultValue: 0, min: 0, max: 6.28, step: 0.01 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: BLUR_FRAGMENT },
    supportsParallel: false,
  },
  gaussianBlur: {
    id: 'gaussianBlur',
    name: '高斯模糊',
    description: '水平和垂直双向高斯模糊',
    category: '模糊与锐化',
    params: [
      { name: 'u_radius', label: '半径', type: 'float', defaultValue: 5, min: 0, max: 20, step: 0.5 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: BLUR_FRAGMENT },
    supportsParallel: false,
  },
  sharpen: {
    id: 'sharpen',
    name: '锐化',
    description: '增强图像边缘清晰度',
    category: '模糊与锐化',
    params: [
      { name: 'u_amount', label: '锐化强度', type: 'float', defaultValue: 1, min: 0, max: 5, step: 0.1 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: SHARPEN_FRAGMENT },
    supportsParallel: true,
  },
  vignette: {
    id: 'vignette',
    name: '暗角',
    description: '为图像添加渐暗的边缘效果',
    category: '艺术效果',
    params: [
      { name: 'u_intensity', label: '强度', type: 'float', defaultValue: 0.5, min: 0, max: 1, step: 0.01 },
      { name: 'u_radius', label: '半径', type: 'float', defaultValue: 0.8, min: 0.1, max: 1.5, step: 0.01 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: VIGNETTE_FRAGMENT },
    supportsParallel: true,
  },
  noise: {
    id: 'noise',
    name: '噪点',
    description: '为图像添加随机噪点',
    category: '艺术效果',
    params: [
      { name: 'u_amount', label: '强度', type: 'float', defaultValue: 0.1, min: 0, max: 1, step: 0.01 },
      { name: 'u_seed', label: '随机种子', type: 'float', defaultValue: 0, min: 0, max: 1000, step: 1 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: NOISE_FRAGMENT },
    supportsParallel: true,
  },
  chromaAberration: {
    id: 'chromaAberration',
    name: '色差',
    description: '模拟镜头色差效果',
    category: '艺术效果',
    params: [
      { name: 'u_amount', label: '强度', type: 'float', defaultValue: 3, min: 0, max: 20, step: 0.5 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: CHROMA_ABERRATION_FRAGMENT },
    supportsParallel: true,
  },
  pixelate: {
    id: 'pixelate',
    name: '像素化',
    description: '将图像转换为像素风格',
    category: '艺术效果',
    params: [
      { name: 'u_pixelSize', label: '像素大小', type: 'float', defaultValue: 4, min: 1, max: 50, step: 1 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: PIXELATE_FRAGMENT },
    supportsParallel: true,
  },
  emboss: {
    id: 'emboss',
    name: '浮雕',
    description: '添加浮雕凹凸效果',
    category: '艺术效果',
    params: [
      { name: 'u_strength', label: '强度', type: 'float', defaultValue: 2, min: 0, max: 10, step: 0.5 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: EMBOSS_FRAGMENT },
    supportsParallel: true,
  },
  colorTint: {
    id: 'colorTint',
    name: '色彩滤镜',
    description: '为图像应用色彩滤镜',
    category: '色彩调整',
    params: [
      { name: 'u_tint', label: '滤镜颜色', type: 'color', defaultValue: [1, 1, 1] },
      { name: 'u_intensity', label: '强度', type: 'float', defaultValue: 0.5, min: 0, max: 1, step: 0.01 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: COLOR_TINT_FRAGMENT },
    supportsParallel: true,
  },
  gamma: {
    id: 'gamma',
    name: '伽马校正',
    description: '调整图像伽马值',
    category: '色彩调整',
    params: [
      { name: 'u_gamma', label: '伽马', type: 'float', defaultValue: 1, min: 0.1, max: 5, step: 0.01 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: GAMMA_FRAGMENT },
    supportsParallel: true,
  },
  threshold: {
    id: 'threshold',
    name: '阈值',
    description: '将图像转换为黑白二值图像',
    category: '色彩调整',
    params: [
      { name: 'u_threshold', label: '阈值', type: 'float', defaultValue: 0.5, min: 0, max: 1, step: 0.01 },
    ],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment: THRESHOLD_FRAGMENT },
    supportsParallel: true,
  },
};

export const CUSTOM_FILTER_ID = 'custom';

export function createCustomFilterDefinition(fragment: string): FilterDefinition {
  return {
    id: CUSTOM_FILTER_ID,
    name: '自定义着色器',
    description: '用户自定义 GLSL 片段着色器',
    category: '自定义',
    params: [],
    shader: { vertex: DEFAULT_VERTEX_SHADER, fragment },
    supportsParallel: false,
  };
}

export function getFilterDefinition(id: string, customFragment?: string): FilterDefinition | null {
  if (id === CUSTOM_FILTER_ID && customFragment) {
    return createCustomFilterDefinition(customFragment);
  }
  return FILTER_REGISTRY[id] || customFilters.get(id) || null;
}

export function getFilterCategories(): string[] {
  const categories = new Set<string>();
  Object.values(FILTER_REGISTRY).forEach((f) => categories.add(f.category));
  customFilters.forEach((f) => categories.add(f.category));
  return Array.from(categories);
}

export function getFiltersByCategory(category: string): FilterDefinition[] {
  const builtIn = Object.values(FILTER_REGISTRY).filter((f) => f.category === category);
  const custom = Array.from(customFilters.values()).filter((f) => f.category === category);
  return [...builtIn, ...custom];
}

export function getDefaultParams(filterId: string): Record<string, number | number[] | boolean> {
  const def = FILTER_REGISTRY[filterId] || customFilters.get(filterId);
  if (!def) return {};
  const params: Record<string, number | number[] | boolean> = {};
  def.params.forEach((p) => {
    params[p.name] = p.defaultValue;
  });
  return params;
}

export function registerCustomFilter(def: CustomFilterDefinition): void {
  customFilters.set(def.id, def);
}

export function unregisterCustomFilter(id: string): boolean {
  return customFilters.delete(id);
}

export function getCustomFilter(id: string): CustomFilterDefinition | null {
  return customFilters.get(id) || null;
}

export function getAllCustomFilters(): CustomFilterDefinition[] {
  return Array.from(customFilters.values());
}

export function getAllFilterDefinitions(): FilterDefinition[] {
  return [...Object.values(FILTER_REGISTRY), ...Array.from(customFilters.values())];
}
