import type { ExtensionContext } from 'shared';
import { shared } from './shared.ts';

/** A feature of Zeus. Themes are looks, modules are functions. */
export interface ZeusModule {
  id: string;
  register(ctx: ExtensionContext): void;
}

const installed = shared('modules', () => new Set<string>());

/** Whether any extension of Zeus in this panel brought this module. */
export const hasModule = (id: string) => installed.has(id);

/** A module that fails must not take the others or the panel with it. */
export function startModules(ctx: ExtensionContext, modules: readonly ZeusModule[]) {
  for (const module of modules) {
    try {
      module.register(ctx);
      installed.add(module.id);
    } catch (err) {
      console.error(`zeus: the module "${module.id}" could not be started`, err);
    }
  }
}
