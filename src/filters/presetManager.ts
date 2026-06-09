import type { FilterPreset, FilterInstance } from '@/types';
import { getBuiltInPresets } from './builtInPresets';
import { generateId } from '@/utils/imageUtils';

const STORAGE_KEY = 'filter_presets';

interface PresetManagerOptions {
  autoSave?: boolean;
  storage?: Storage | null;
}

export class PresetManager {
  private presets: Map<string, FilterPreset> = new Map();
  private autoSave: boolean = true;
  private storage: Storage | null = null;
  private listeners: Set<() => void> = new Set();

  constructor(options: PresetManagerOptions = {}) {
    this.autoSave = options.autoSave ?? true;
    this.storage = options.storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    this.loadBuiltInPresets();
    this.loadFromStorage();
  }

  private loadBuiltInPresets(): void {
    const builtIn = getBuiltInPresets();
    builtIn.forEach((p) => this.presets.set(p.id, p));
  }

  private loadFromStorage(): void {
    if (!this.storage) return;
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data: FilterPreset[] = JSON.parse(raw);
      data.forEach((p) => {
        if (!p.isBuiltIn) {
          this.presets.set(p.id, p);
        }
      });
    } catch (e) {
      console.error('Failed to load presets from storage:', e);
    }
  }

  private saveToStorage(): void {
    if (!this.storage || !this.autoSave) return;
    try {
      const userPresets = this.getUserPresets();
      this.storage.setItem(STORAGE_KEY, JSON.stringify(userPresets));
    } catch (e) {
      console.error('Failed to save presets to storage:', e);
    }
  }

  private notifyListeners(): void {
    this.listeners.forEach((l) => l());
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getAllPresets(): FilterPreset[] {
    return Array.from(this.presets.values());
  }

  getBuiltInPresetsList(): FilterPreset[] {
    return Array.from(this.presets.values()).filter((p) => p.isBuiltIn);
  }

  getUserPresets(): FilterPreset[] {
    return Array.from(this.presets.values()).filter((p) => !p.isBuiltIn);
  }

  getPresetById(id: string): FilterPreset | null {
    return this.presets.get(id) || null;
  }

  getPresetsByTag(tag: string): FilterPreset[] {
    return Array.from(this.presets.values()).filter(
      (p) => p.tags?.includes(tag)
    );
  }

  searchPresets(query: string): FilterPreset[] {
    const lower = query.toLowerCase();
    return Array.from(this.presets.values()).filter(
      (p) =>
        p.name.toLowerCase().includes(lower) ||
        p.description.toLowerCase().includes(lower) ||
        p.tags?.some((t) => t.toLowerCase().includes(lower))
    );
  }

  createPreset(
    name: string,
    filters: FilterInstance[],
    options: Partial<Omit<FilterPreset, 'id' | 'filters' | 'createdAt' | 'updatedAt'>> = {}
  ): FilterPreset {
    const now = Date.now();
    const preset: FilterPreset = {
      id: `preset_${generateId()}`,
      name,
      description: options.description || '',
      thumbnail: options.thumbnail,
      filters: filters.map((f, i) => ({ ...f, order: i })),
      isBuiltIn: false,
      tags: options.tags || [],
      createdAt: now,
      updatedAt: now,
    };
    this.presets.set(preset.id, preset);
    this.saveToStorage();
    this.notifyListeners();
    return preset;
  }

  updatePreset(
    id: string,
    updates: Partial<Omit<FilterPreset, 'id' | 'createdAt'>>
  ): FilterPreset | null {
    const existing = this.presets.get(id);
    if (!existing || existing.isBuiltIn) return null;

    const updated: FilterPreset = {
      ...existing,
      ...updates,
      updatedAt: Date.now(),
    };
    this.presets.set(id, updated);
    this.saveToStorage();
    this.notifyListeners();
    return updated;
  }

  deletePreset(id: string): boolean {
    const existing = this.presets.get(id);
    if (!existing || existing.isBuiltIn) return false;

    const deleted = this.presets.delete(id);
    if (deleted) {
      this.saveToStorage();
      this.notifyListeners();
    }
    return deleted;
  }

  duplicatePreset(id: string, newName?: string): FilterPreset | null {
    const existing = this.presets.get(id);
    if (!existing) return null;

    const now = Date.now();
    const duplicate: FilterPreset = {
      ...existing,
      id: `preset_${generateId()}`,
      name: newName || `${existing.name} (副本)`,
      isBuiltIn: false,
      filters: existing.filters.map((f) => ({ ...f, id: generateId() })),
      createdAt: now,
      updatedAt: now,
    };
    this.presets.set(duplicate.id, duplicate);
    this.saveToStorage();
    this.notifyListeners();
    return duplicate;
  }

  applyPreset(id: string): FilterInstance[] | null {
    const preset = this.presets.get(id);
    if (!preset) return null;
    return preset.filters.map((f) => ({
      ...f,
      id: generateId(),
    }));
  }

  exportPreset(id: string): string | null {
    const preset = this.presets.get(id);
    if (!preset) return null;
    return JSON.stringify(preset, null, 2);
  }

  importPreset(json: string): FilterPreset | null {
    try {
      const preset = JSON.parse(json) as FilterPreset;
      if (!preset.id || !preset.name || !Array.isArray(preset.filters)) {
        return null;
      }
      const now = Date.now();
      const imported: FilterPreset = {
        ...preset,
        id: `preset_${generateId()}`,
        isBuiltIn: false,
        createdAt: now,
        updatedAt: now,
      };
      this.presets.set(imported.id, imported);
      this.saveToStorage();
      this.notifyListeners();
      return imported;
    } catch (e) {
      console.error('Failed to import preset:', e);
      return null;
    }
  }

  resetToDefaults(): void {
    this.presets.clear();
    this.loadBuiltInPresets();
    this.saveToStorage();
    this.notifyListeners();
  }

  clearUserPresets(): void {
    const ids = Array.from(this.presets.keys());
    ids.forEach((id) => {
      const p = this.presets.get(id);
      if (p && !p.isBuiltIn) {
        this.presets.delete(id);
      }
    });
    this.saveToStorage();
    this.notifyListeners();
  }

  getPresetCount(): { total: number; builtIn: number; user: number } {
    const all = Array.from(this.presets.values());
    return {
      total: all.length,
      builtIn: all.filter((p) => p.isBuiltIn).length,
      user: all.filter((p) => !p.isBuiltIn).length,
    };
  }
}

let globalPresetManager: PresetManager | null = null;

export function getGlobalPresetManager(): PresetManager {
  if (!globalPresetManager) {
    globalPresetManager = new PresetManager();
  }
  return globalPresetManager;
}

export function disposeGlobalPresetManager(): void {
  globalPresetManager = null;
}
