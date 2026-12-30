import { Extension, type ExtensionContext } from 'shared';
import { updates } from '../modules/updates/index.tsx';
import { startModules, type ZeusModule } from './modules.ts';

/** One extension of Zeus: some modules, and the updates every one of them brings along. */
export class ZeusExtension extends Extension {
  constructor(private readonly modules: readonly ZeusModule[]) {
    super();
  }

  public initialize(ctx: ExtensionContext) {
    startModules(ctx, [...this.modules, updates(this.packageName)]);
  }

  public processCall(ctx: ExtensionContext, _name: string, _args: object): unknown {
    return ctx.skip();
  }
}
