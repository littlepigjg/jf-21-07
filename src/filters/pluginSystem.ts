import type { FilterPipelinePlugin, CustomFilterDefinition } from '@/types';
import { registerCustomFilter, unregisterCustomFilter, getAllCustomFilters } from './registry';
import { getGlobalRenderer } from './renderer';

interface PluginManagerOptions {
  autoRegister?: boolean;
}

type PluginLifecycleHook = (plugin: FilterPipelinePlugin) => void | Promise<void>;

export class PluginManager {
  private plugins: Map<string, FilterPipelinePlugin> = new Map();
  private autoRegister: boolean = true;
  private hooks: {
    beforeRegister: PluginLifecycleHook[];
    afterRegister: PluginLifecycleHook[];
    beforeUnregister: PluginLifecycleHook[];
    afterUnregister: PluginLifecycleHook[];
  } = {
    beforeRegister: [],
    afterRegister: [],
    beforeUnregister: [],
    afterUnregister: [],
  };

  constructor(options: PluginManagerOptions = {}) {
    this.autoRegister = options.autoRegister ?? true;
  }

  on(hook: keyof typeof this.hooks, callback: PluginLifecycleHook): () => void {
    this.hooks[hook].push(callback);
    return () => {
      this.hooks[hook] = this.hooks[hook].filter((c) => c !== callback);
    };
  }

  private async runHooks(hook: keyof typeof this.hooks, plugin: FilterPipelinePlugin): Promise<void> {
    for (const cb of this.hooks[hook]) {
      await cb(plugin);
    }
  }

  async registerPlugin(plugin: FilterPipelinePlugin): Promise<boolean> {
    if (this.plugins.has(plugin.id)) {
      console.warn(`Plugin ${plugin.id} is already registered`);
      return false;
    }

    await this.runHooks('beforeRegister', plugin);

    this.plugins.set(plugin.id, plugin);

    if (this.autoRegister) {
      plugin.filters.forEach((filter) => {
        registerCustomFilter(filter);
        try {
          const renderer = getGlobalRenderer();
          renderer.registerCustomFilter(filter);
        } catch (e) {
          console.warn(`Failed to register filter ${filter.id} in renderer:`, e);
        }
      });
    }

    await this.runHooks('afterRegister', plugin);
    return true;
  }

  async unregisterPlugin(pluginId: string): Promise<boolean> {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) {
      console.warn(`Plugin ${pluginId} is not registered`);
      return false;
    }

    await this.runHooks('beforeUnregister', plugin);

    if (this.autoRegister) {
      plugin.filters.forEach((filter) => {
        unregisterCustomFilter(filter.id);
      });
    }

    this.plugins.delete(pluginId);
    await this.runHooks('afterUnregister', plugin);
    return true;
  }

  isRegistered(pluginId: string): boolean {
    return this.plugins.has(pluginId);
  }

  getPlugin(pluginId: string): FilterPipelinePlugin | null {
    return this.plugins.get(pluginId) || null;
  }

  getAllPlugins(): FilterPipelinePlugin[] {
    return Array.from(this.plugins.values());
  }

  getPluginFilters(pluginId: string): CustomFilterDefinition[] {
    const plugin = this.plugins.get(pluginId);
    return plugin?.filters || [];
  }

  getAllPluginFilters(): CustomFilterDefinition[] {
    const filters: CustomFilterDefinition[] = [];
    this.plugins.forEach((p) => filters.push(...p.filters));
    return [...filters, ...getAllCustomFilters()];
  }

  getPluginCount(): number {
    return this.plugins.size;
  }

  async loadPluginFromUrl(url: string): Promise<FilterPipelinePlugin | null> {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch plugin: ${response.statusText}`);
      }
      const plugin = (await response.json()) as FilterPipelinePlugin;
      const valid = this.validatePlugin(plugin);
      if (!valid) {
        throw new Error('Invalid plugin format');
      }
      await this.registerPlugin(plugin);
      return plugin;
    } catch (e) {
      console.error('Failed to load plugin from URL:', e);
      return null;
    }
  }

  validatePlugin(plugin: unknown): plugin is FilterPipelinePlugin {
    if (!plugin || typeof plugin !== 'object') return false;
    const p = plugin as Record<string, unknown>;
    return (
      typeof p.id === 'string' &&
      typeof p.name === 'string' &&
      typeof p.version === 'string' &&
      Array.isArray(p.filters)
    );
  }

  exportPlugin(pluginId: string): string | null {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) return null;
    return JSON.stringify(plugin, null, 2);
  }

  async importPlugin(json: string): Promise<FilterPipelinePlugin | null> {
    try {
      const plugin = JSON.parse(json) as FilterPipelinePlugin;
      if (!this.validatePlugin(plugin)) {
        return null;
      }
      await this.registerPlugin(plugin);
      return plugin;
    } catch (e) {
      console.error('Failed to import plugin:', e);
      return null;
    }
  }

  unregisterAll(): void {
    const ids = Array.from(this.plugins.keys());
    ids.forEach((id) => {
      const plugin = this.plugins.get(id);
      if (plugin && this.autoRegister) {
        plugin.filters.forEach((filter) => unregisterCustomFilter(filter.id));
      }
      this.plugins.delete(id);
    });
  }
}

let globalPluginManager: PluginManager | null = null;

export function getGlobalPluginManager(): PluginManager {
  if (!globalPluginManager) {
    globalPluginManager = new PluginManager();
  }
  return globalPluginManager;
}

export function disposeGlobalPluginManager(): void {
  if (globalPluginManager) {
    globalPluginManager.unregisterAll();
    globalPluginManager = null;
  }
}
