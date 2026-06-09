import type { FilterPreset, FilterInstance } from '@/types';
import { generateId } from '@/utils/imageUtils';

function createFilterInstance(
  filterId: string,
  params: Record<string, number | number[] | boolean> = {},
  options: Partial<FilterInstance> = {}
): FilterInstance {
  return {
    id: generateId(),
    filterId,
    name: filterId,
    enabled: true,
    params,
    order: 0,
    opacity: 1,
    blendMode: 'normal',
    ...options,
  };
}

const now = Date.now();

export const BUILT_IN_PRESETS: FilterPreset[] = [
  {
    id: 'preset_vintage',
    name: '复古怀旧',
    description: '经典棕褐色调配合暗角，营造复古电影感',
    isBuiltIn: true,
    tags: ['复古', '电影感'],
    createdAt: now,
    updatedAt: now,
    filters: [
      createFilterInstance('sepia', { u_intensity: 0.7 }, { order: 0 }),
      createFilterInstance('contrast', { u_contrast: 1.15 }, { order: 1 }),
      createFilterInstance('vignette', { u_intensity: 0.6, u_radius: 0.85 }, { order: 2 }),
    ],
  },
  {
    id: 'preset_cinematic',
    name: '电影质感',
    description: '高对比度+低饱和度，专业电影调色风格',
    isBuiltIn: true,
    tags: ['电影', '专业'],
    createdAt: now,
    updatedAt: now,
    filters: [
      createFilterInstance('contrast', { u_contrast: 1.3 }, { order: 0 }),
      createFilterInstance('saturation', { u_saturation: 0.8 }, { order: 1 }),
      createFilterInstance('vignette', { u_intensity: 0.4, u_radius: 0.9 }, { order: 2 }),
      createFilterInstance('gamma', { u_gamma: 0.95 }, { order: 3 }),
    ],
  },
  {
    id: 'preset_bw_dramatic',
    name: '戏剧黑白',
    description: '高对比度黑白效果，强调光影对比',
    isBuiltIn: true,
    tags: ['黑白', '戏剧'],
    createdAt: now,
    updatedAt: now,
    filters: [
      createFilterInstance('grayscale', { u_intensity: 1 }, { order: 0 }),
      createFilterInstance('contrast', { u_contrast: 1.4 }, { order: 1 }),
      createFilterInstance('brightness', { u_brightness: -0.05 }, { order: 2 }),
    ],
  },
  {
    id: 'preset_dreamy',
    name: '梦幻柔光',
    description: '轻微模糊+高亮度，营造梦幻氛围',
    isBuiltIn: true,
    tags: ['梦幻', '柔光'],
    createdAt: now,
    updatedAt: now,
    filters: [
      createFilterInstance('brightness', { u_brightness: 0.08 }, { order: 0 }),
      createFilterInstance('gaussianBlur', { u_radius: 2 }, { order: 1 }),
      createFilterInstance('saturation', { u_saturation: 1.15 }, { order: 2 }),
    ],
  },
  {
    id: 'preset_pixel_art',
    name: '像素艺术',
    description: '像素化+高饱和度，复古游戏风格',
    isBuiltIn: true,
    tags: ['像素', '游戏'],
    createdAt: now,
    updatedAt: now,
    filters: [
      createFilterInstance('pixelate', { u_pixelSize: 6 }, { order: 0 }),
      createFilterInstance('saturation', { u_saturation: 1.3 }, { order: 1 }),
      createFilterInstance('contrast', { u_contrast: 1.1 }, { order: 2 }),
    ],
  },
  {
    id: 'preset_noir',
    name: '黑色电影',
    description: '高反差黑白+暗角+噪点，经典黑色电影风格',
    isBuiltIn: true,
    tags: ['黑白', '黑色电影', '复古'],
    createdAt: now,
    updatedAt: now,
    filters: [
      createFilterInstance('grayscale', { u_intensity: 1 }, { order: 0 }),
      createFilterInstance('contrast', { u_contrast: 1.5 }, { order: 1 }),
      createFilterInstance('vignette', { u_intensity: 0.7, u_radius: 0.75 }, { order: 2 }),
      createFilterInstance('noise', { u_amount: 0.08, u_seed: 42 }, { order: 3 }),
    ],
  },
  {
    id: 'preset_warm_glow',
    name: '暖色光晕',
    description: '温暖色调+柔和亮度，阳光感效果',
    isBuiltIn: true,
    tags: ['暖色', '阳光'],
    createdAt: now,
    updatedAt: now,
    filters: [
      createFilterInstance('colorTint', { u_tint: [1, 0.92, 0.8], u_intensity: 0.3 }, { order: 0 }),
      createFilterInstance('brightness', { u_brightness: 0.06 }, { order: 1 }),
      createFilterInstance('saturation', { u_saturation: 1.1 }, { order: 2 }),
    ],
  },
  {
    id: 'preset_cool_blue',
    name: '冷色调蓝',
    description: '清冷蓝色调，科技感未来风',
    isBuiltIn: true,
    tags: ['冷色', '科技'],
    createdAt: now,
    updatedAt: now,
    filters: [
      createFilterInstance('colorTint', { u_tint: [0.85, 0.92, 1.05], u_intensity: 0.35 }, { order: 0 }),
      createFilterInstance('contrast', { u_contrast: 1.15 }, { order: 1 }),
      createFilterInstance('saturation', { u_saturation: 0.9 }, { order: 2 }),
    ],
  },
  {
    id: 'preset_sharp_detail',
    name: '锐化细节',
    description: '增强锐度和对比度，突出图像细节',
    isBuiltIn: true,
    tags: ['锐化', '细节'],
    createdAt: now,
    updatedAt: now,
    filters: [
      createFilterInstance('sharpen', { u_amount: 1.5 }, { order: 0 }),
      createFilterInstance('contrast', { u_contrast: 1.1 }, { order: 1 }),
      createFilterInstance('saturation', { u_saturation: 1.05 }, { order: 2 }),
    ],
  },
  {
    id: 'preset_glitch',
    name: '故障艺术',
    description: '色差+噪点，赛博朋克故障风格',
    isBuiltIn: true,
    tags: ['故障', '赛博朋克'],
    createdAt: now,
    updatedAt: now,
    filters: [
      createFilterInstance('chromaAberration', { u_amount: 5 }, { order: 0 }),
      createFilterInstance('noise', { u_amount: 0.05, u_seed: 123 }, { order: 1 }),
      createFilterInstance('contrast', { u_contrast: 1.2 }, { order: 2 }),
      createFilterInstance('saturation', { u_saturation: 1.2 }, { order: 3 }),
    ],
  },
  {
    id: 'preset_emboss_3d',
    name: '浮雕3D',
    description: '浮雕效果+灰度，立体凹凸感',
    isBuiltIn: true,
    tags: ['浮雕', '3D'],
    createdAt: now,
    updatedAt: now,
    filters: [
      createFilterInstance('emboss', { u_strength: 3 }, { order: 0 }),
      createFilterInstance('grayscale', { u_intensity: 1 }, { order: 1 }),
    ],
  },
  {
    id: 'preset_threshold_art',
    name: '阈值版画',
    description: '二值化阈值效果，高对比版画风格',
    isBuiltIn: true,
    tags: ['版画', '艺术'],
    createdAt: now,
    updatedAt: now,
    filters: [
      createFilterInstance('grayscale', { u_intensity: 1 }, { order: 0 }),
      createFilterInstance('threshold', { u_threshold: 0.55 }, { order: 1 }),
    ],
  },
];

export function getBuiltInPresets(): FilterPreset[] {
  return BUILT_IN_PRESETS.map((p) => ({ ...p }));
}
