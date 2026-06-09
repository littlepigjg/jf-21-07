import { create } from 'zustand';
import type {
  Frame,
  Caption,
  CropConfig,
  ExportConfig,
  FilterInstance,
  FilterPreset,
  CustomFilterDefinition,
  PipelineExecutionMode,
  FilterBlendMode,
  PipelineStats,
  ShaderValidationResult,
  FilterPipelinePlugin,
} from '@/types';
import { generateId, cloneImageData, createBlankImageData } from '@/utils/imageUtils';
import {
  getGlobalRenderer,
  getGlobalPresetManager,
  getGlobalPluginManager,
  getFilterDefinition,
  getDefaultParams,
  getFilterCategories,
  getFiltersByCategory,
  getAllFilterDefinitions,
  getAllCustomFilters,
  registerCustomFilter,
  unregisterCustomFilter,
  getBuiltInPresets,
} from '@/filters';

interface EditorStore {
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
  showImportDialog: boolean;
  showExportDialog: boolean;

  filters: FilterInstance[];
  filterPresets: FilterPreset[];
  customFilters: CustomFilterDefinition[];
  pipelineMode: PipelineExecutionMode;
  showFilterPanel: boolean;
  activePresetId?: string;
  lastPipelineStats?: PipelineStats;

  setFrames: (frames: Frame[]) => void;
  setSelectedFrameIndex: (index: number) => void;
  setCurrentFrameIndex: (index: number) => void;
  setIsPlaying: (playing: boolean) => void;
  setPlaybackSpeed: (speed: number) => void;
  setShowImportDialog: (show: boolean) => void;
  setShowExportDialog: (show: boolean) => void;

  addFrame: (imageData?: ImageData, afterIndex?: number) => void;
  deleteFrame: (index: number) => void;
  duplicateFrame: (index: number) => void;
  moveFrame: (fromIndex: number, toIndex: number) => void;
  setFrameDelay: (index: number, delay: number) => void;
  setAllFrameDelays: (delay: number) => void;

  addCaption: (caption?: Partial<Caption>) => void;
  updateCaption: (id: string, updates: Partial<Caption>) => void;
  deleteCaption: (id: string) => void;

  setCrop: (crop: Partial<CropConfig>) => void;
  setExportConfig: (config: Partial<ExportConfig>) => void;

  addFilter: (filterId: string, params?: Record<string, number | number[] | boolean>) => void;
  removeFilter: (filterInstanceId: string) => void;
  updateFilter: (filterInstanceId: string, updates: Partial<FilterInstance>) => void;
  updateFilterParams: (filterInstanceId: string, params: Record<string, number | number[] | boolean>) => void;
  setFilterEnabled: (filterInstanceId: string, enabled: boolean) => void;
  setFilterOrder: (filterInstanceId: string, order: number) => void;
  moveFilter: (fromIndex: number, toIndex: number) => void;
  setFilterOpacity: (filterInstanceId: string, opacity: number) => void;
  setFilterBlendMode: (filterInstanceId: string, blendMode: FilterBlendMode) => void;
  setFilterGroup: (filterInstanceId: string, group: number | undefined) => void;
  clearFilters: () => void;
  duplicateFilter: (filterInstanceId: string) => void;

  setPipelineMode: (mode: PipelineExecutionMode) => void;
  setShowFilterPanel: (show: boolean) => void;
  applyFilterPipeline: (imageData: ImageData) => ImageData | null;
  validateCustomShader: (fragment: string) => ShaderValidationResult;

  refreshPresets: () => void;
  applyPreset: (presetId: string) => void;
  saveAsPreset: (name: string, description?: string, tags?: string[]) => FilterPreset | null;
  deletePreset: (presetId: string) => boolean;
  duplicatePreset: (presetId: string, newName?: string) => FilterPreset | null;
  updatePreset: (presetId: string, updates: Partial<FilterPreset>) => FilterPreset | null;
  exportPreset: (presetId: string) => string | null;
  importPreset: (json: string) => FilterPreset | null;
  setActivePreset: (presetId: string | undefined) => void;

  addCustomFilter: (def: CustomFilterDefinition) => void;
  removeCustomFilter: (id: string) => boolean;
  refreshCustomFilters: () => void;

  registerPlugin: (plugin: FilterPipelinePlugin) => Promise<boolean>;
  unregisterPlugin: (pluginId: string) => Promise<boolean>;

  clearAll: () => void;
}

const defaultCrop: CropConfig = {
  enabled: false,
  x: 0,
  y: 0,
  width: 0,
  height: 0,
};

const defaultExportConfig: ExportConfig = {
  colors: 256,
  quality: 80,
  fps: 15,
  dither: true,
  repeat: 0,
  width: 0,
  height: 0,
};

export const useEditorStore = create<EditorStore>((set, get) => ({
  frames: [],
  selectedFrameIndex: -1,
  captions: [],
  crop: defaultCrop,
  exportConfig: defaultExportConfig,
  isPlaying: false,
  playbackSpeed: 1,
  currentFrameIndex: 0,
  canvasWidth: 640,
  canvasHeight: 480,
  showImportDialog: false,
  showExportDialog: false,

  filters: [],
  filterPresets: getBuiltInPresets(),
  customFilters: [],
  pipelineMode: 'optimized',
  showFilterPanel: false,
  activePresetId: undefined,
  lastPipelineStats: undefined,

  setFrames: (frames) => {
    if (frames.length > 0) {
      const firstFrame = frames[0];
      const exportCfg = get().exportConfig;
      set({
        frames,
        selectedFrameIndex: 0,
        currentFrameIndex: 0,
        canvasWidth: firstFrame.width,
        canvasHeight: firstFrame.height,
        crop: {
          ...get().crop,
          width: firstFrame.width,
          height: firstFrame.height,
        },
        exportConfig: {
          ...exportCfg,
          width: exportCfg.width || firstFrame.width,
          height: exportCfg.height || firstFrame.height,
        },
      });
    } else {
      set({ frames, selectedFrameIndex: -1, currentFrameIndex: 0 });
    }
  },

  setSelectedFrameIndex: (index) => set({ selectedFrameIndex: index }),
  setCurrentFrameIndex: (index) => set({ currentFrameIndex: index }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setPlaybackSpeed: (speed) => set({ playbackSpeed: speed }),
  setShowImportDialog: (show) => set({ showImportDialog: show }),
  setShowExportDialog: (show) => set({ showExportDialog: show }),

  addFrame: (imageData, afterIndex) => {
    const state = get();
    const width = state.canvasWidth;
    const height = state.canvasHeight;
    const newFrame: Frame = {
      id: generateId(),
      imageData: imageData || createBlankImageData(width, height),
      delay: 100,
      width,
      height,
      disposalMethod: 2,
    };

    const newFrames = [...state.frames];
    if (afterIndex !== undefined && afterIndex >= 0 && afterIndex < newFrames.length) {
      newFrames.splice(afterIndex + 1, 0, newFrame);
      set({ frames: newFrames, selectedFrameIndex: afterIndex + 1 });
    } else {
      newFrames.push(newFrame);
      set({ frames: newFrames, selectedFrameIndex: newFrames.length - 1 });
    }
  },

  deleteFrame: (index) => {
    const state = get();
    if (state.frames.length <= 1) {
      set({ frames: [], selectedFrameIndex: -1, currentFrameIndex: 0 });
      return;
    }
    const newFrames = state.frames.filter((_, i) => i !== index);
    const newSelected = index >= newFrames.length ? newFrames.length - 1 : index;
    set({
      frames: newFrames,
      selectedFrameIndex: newSelected,
      currentFrameIndex: Math.min(state.currentFrameIndex, newFrames.length - 1),
    });
  },

  duplicateFrame: (index) => {
    const state = get();
    const frame = state.frames[index];
    if (!frame) return;

    const newFrame: Frame = {
      ...frame,
      id: generateId(),
      imageData: cloneImageData(frame.imageData),
    };

    const newFrames = [...state.frames];
    newFrames.splice(index + 1, 0, newFrame);
    set({ frames: newFrames, selectedFrameIndex: index + 1 });
  },

  moveFrame: (fromIndex, toIndex) => {
    const state = get();
    if (fromIndex === toIndex) return;
    const newFrames = [...state.frames];
    const [removed] = newFrames.splice(fromIndex, 1);
    newFrames.splice(toIndex, 0, removed);
    set({ frames: newFrames, selectedFrameIndex: toIndex });
  },

  setFrameDelay: (index, delay) => {
    const state = get();
    const newFrames = [...state.frames];
    if (newFrames[index]) {
      newFrames[index] = { ...newFrames[index], delay: Math.max(10, delay) };
      set({ frames: newFrames });
    }
  },

  setAllFrameDelays: (delay) => {
    const state = get();
    const newFrames = state.frames.map((f) => ({ ...f, delay: Math.max(10, delay) }));
    set({ frames: newFrames });
  },

  addCaption: (caption) => {
    const state = get();
    const maxFrames = Math.max(0, state.frames.length - 1);
    const newCaption: Caption = {
      id: generateId(),
      text: caption?.text || '新字幕',
      frameRange: caption?.frameRange || [0, maxFrames],
      x: caption?.x ?? state.canvasWidth / 2,
      y: caption?.y ?? state.canvasHeight - 60,
      fontSize: caption?.fontSize || 32,
      fontFamily: caption?.fontFamily || 'Arial, sans-serif',
      color: caption?.color || '#FFFFFF',
      strokeColor: caption?.strokeColor || '#000000',
      strokeWidth: caption?.strokeWidth ?? 2,
      align: caption?.align || 'center',
    };
    set({ captions: [...state.captions, newCaption] });
  },

  updateCaption: (id, updates) => {
    const state = get();
    const newCaptions = state.captions.map((c) =>
      c.id === id ? { ...c, ...updates } : c
    );
    set({ captions: newCaptions });
  },

  deleteCaption: (id) => {
    const state = get();
    set({ captions: state.captions.filter((c) => c.id !== id) });
  },

  setCrop: (crop) => set({ crop: { ...get().crop, ...crop } }),
  setExportConfig: (config) => set({ exportConfig: { ...get().exportConfig, ...config } }),

  addFilter: (filterId, params) => {
    const state = get();
    const def = getFilterDefinition(filterId);
    if (!def) return;

    const defaultParams = getDefaultParams(filterId);
    const newFilter: FilterInstance = {
      id: generateId(),
      filterId,
      name: def.name,
      enabled: true,
      params: { ...defaultParams, ...params },
      order: state.filters.length,
      opacity: 1,
      blendMode: 'normal',
    };
    set({ filters: [...state.filters, newFilter], activePresetId: undefined });
  },

  removeFilter: (filterInstanceId) => {
    const state = get();
    const newFilters = state.filters
      .filter((f) => f.id !== filterInstanceId)
      .map((f, i) => ({ ...f, order: i }));
    set({ filters: newFilters, activePresetId: undefined });
  },

  updateFilter: (filterInstanceId, updates) => {
    const state = get();
    const newFilters = state.filters.map((f) =>
      f.id === filterInstanceId ? { ...f, ...updates } : f
    );
    set({ filters: newFilters, activePresetId: undefined });
  },

  updateFilterParams: (filterInstanceId, params) => {
    const state = get();
    const newFilters = state.filters.map((f) =>
      f.id === filterInstanceId ? { ...f, params: { ...f.params, ...params } } : f
    );
    set({ filters: newFilters, activePresetId: undefined });
  },

  setFilterEnabled: (filterInstanceId, enabled) => {
    get().updateFilter(filterInstanceId, { enabled });
  },

  setFilterOrder: (filterInstanceId, order) => {
    const state = get();
    const filters = [...state.filters];
    const idx = filters.findIndex((f) => f.id === filterInstanceId);
    if (idx === -1) return;

    const [moved] = filters.splice(idx, 1);
    filters.splice(order, 0, moved);
    const reordered = filters.map((f, i) => ({ ...f, order: i }));
    set({ filters: reordered, activePresetId: undefined });
  },

  moveFilter: (fromIndex, toIndex) => {
    const state = get();
    if (fromIndex === toIndex) return;
    const filters = [...state.filters];
    const [removed] = filters.splice(fromIndex, 1);
    filters.splice(toIndex, 0, removed);
    const reordered = filters.map((f, i) => ({ ...f, order: i }));
    set({ filters: reordered, activePresetId: undefined });
  },

  setFilterOpacity: (filterInstanceId, opacity) => {
    get().updateFilter(filterInstanceId, { opacity: Math.max(0, Math.min(1, opacity)) });
  },

  setFilterBlendMode: (filterInstanceId, blendMode) => {
    get().updateFilter(filterInstanceId, { blendMode });
  },

  setFilterGroup: (filterInstanceId, group) => {
    get().updateFilter(filterInstanceId, { group });
  },

  clearFilters: () => {
    set({ filters: [], activePresetId: undefined });
  },

  duplicateFilter: (filterInstanceId) => {
    const state = get();
    const filter = state.filters.find((f) => f.id === filterInstanceId);
    if (!filter) return;
    const duplicate: FilterInstance = {
      ...filter,
      id: generateId(),
      order: state.filters.length,
      params: { ...filter.params },
    };
    set({ filters: [...state.filters, duplicate], activePresetId: undefined });
  },

  setPipelineMode: (mode) => {
    set({ pipelineMode: mode });
  },

  setShowFilterPanel: (show) => {
    set({ showFilterPanel: show });
  },

  applyFilterPipeline: (imageData) => {
    const state = get();
    const renderer = getGlobalRenderer();
    const result = renderer.execute(imageData, state.filters, state.pipelineMode);
    set({ lastPipelineStats: result.stats });
    return result.success ? result.outputImageData || null : null;
  },

  validateCustomShader: (fragment) => {
    const renderer = getGlobalRenderer();
    return renderer.validateShader(fragment);
  },

  refreshPresets: () => {
    const presetManager = getGlobalPresetManager();
    set({ filterPresets: presetManager.getAllPresets() });
  },

  applyPreset: (presetId) => {
    const presetManager = getGlobalPresetManager();
    const filters = presetManager.applyPreset(presetId);
    if (filters) {
      set({ filters, activePresetId: presetId });
    }
  },

  saveAsPreset: (name, description, tags) => {
    const state = get();
    if (state.filters.length === 0) return null;
    const presetManager = getGlobalPresetManager();
    const preset = presetManager.createPreset(name, state.filters, {
      description: description || '',
      tags,
    });
    state.refreshPresets();
    set({ activePresetId: preset.id });
    return preset;
  },

  deletePreset: (presetId) => {
    const presetManager = getGlobalPresetManager();
    const success = presetManager.deletePreset(presetId);
    if (success) {
      get().refreshPresets();
      if (get().activePresetId === presetId) {
        set({ activePresetId: undefined });
      }
    }
    return success;
  },

  duplicatePreset: (presetId, newName) => {
    const presetManager = getGlobalPresetManager();
    const preset = presetManager.duplicatePreset(presetId, newName);
    if (preset) {
      get().refreshPresets();
    }
    return preset;
  },

  updatePreset: (presetId, updates) => {
    const presetManager = getGlobalPresetManager();
    const preset = presetManager.updatePreset(presetId, updates);
    if (preset) {
      get().refreshPresets();
    }
    return preset;
  },

  exportPreset: (presetId) => {
    const presetManager = getGlobalPresetManager();
    return presetManager.exportPreset(presetId);
  },

  importPreset: (json) => {
    const presetManager = getGlobalPresetManager();
    const preset = presetManager.importPreset(json);
    if (preset) {
      get().refreshPresets();
    }
    return preset;
  },

  setActivePreset: (presetId) => {
    set({ activePresetId: presetId });
  },

  addCustomFilter: (def) => {
    registerCustomFilter(def);
    try {
      const renderer = getGlobalRenderer();
      renderer.registerCustomFilter(def);
    } catch (e) {
      console.warn('Failed to register custom filter in renderer:', e);
    }
    get().refreshCustomFilters();
  },

  removeCustomFilter: (id) => {
    const success = unregisterCustomFilter(id);
    if (success) {
      const state = get();
      const newFilters = state.filters.filter((f) => f.filterId !== id);
      set({ customFilters: getAllCustomFilters(), filters: newFilters });
    }
    return success;
  },

  refreshCustomFilters: () => {
    set({ customFilters: getAllCustomFilters() });
  },

  registerPlugin: async (plugin) => {
    const pluginManager = getGlobalPluginManager();
    const success = await pluginManager.registerPlugin(plugin);
    if (success) {
      get().refreshCustomFilters();
    }
    return success;
  },

  unregisterPlugin: async (pluginId) => {
    const pluginManager = getGlobalPluginManager();
    const plugin = pluginManager.getPlugin(pluginId);
    const success = await pluginManager.unregisterPlugin(pluginId);
    if (success && plugin) {
      const state = get();
      const pluginFilterIds = plugin.filters.map((f) => f.id);
      const newFilters = state.filters.filter((f) => !pluginFilterIds.includes(f.filterId));
      set({ filters: newFilters });
      get().refreshCustomFilters();
    }
    return success;
  },

  clearAll: () =>
    set({
      frames: [],
      selectedFrameIndex: -1,
      captions: [],
      crop: defaultCrop,
      isPlaying: false,
      currentFrameIndex: 0,
      showImportDialog: false,
      showExportDialog: false,
      filters: [],
      activePresetId: undefined,
      lastPipelineStats: undefined,
    }),
}));

export { getFilterCategories, getFiltersByCategory, getAllFilterDefinitions };
