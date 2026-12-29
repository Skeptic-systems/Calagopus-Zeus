import type { ExtensionContext } from 'shared';
import type { ZeusModule } from './types.ts';

/** A module that fails must not take the others or the panel with it. */
export function startModules(ctx: ExtensionContext, modules: readonly ZeusModule[]) {
  for (const module of modules) {
    try {
      module.register(ctx);
    } catch (err) {
      console.error(`zeus: the module "${module.id}" could not be started`, err);
    }
  }
}
