import { Extension, type ExtensionContext } from 'shared';
import type { Part, ZeusTheme } from './core/types.ts';
import { startThemes } from './core/apply.ts';
import { type PanelAppearance, setPanelAppearance } from './core/look.ts';
import { startModules } from './core/modules.ts';
import { startSlots } from './core/slots/index.tsx';
import { registerTheme } from './core/themes.ts';
import { startPreview } from './modules/appearance/preview/frame.ts';
import { modules } from './modules/index.ts';
import { themes } from './themes/index.ts';

class ZeusExtension extends Extension {
  /** Themes of other extensions that were announced before Zeus itself was started. */
  private started = false;

  public initialize(ctx: ExtensionContext) {
    setPanelAppearance(this.getIndexVariable<PanelAppearance>('appearance'));

    const parts = this.getIndexVariable<Part[]>('parts');
    const isOn = (part?: Part) => !part || !parts || parts.includes(part);

    if (isOn('theme')) for (const theme of themes) registerTheme(theme);
    // Other extensions can answer this call with a theme or a list of themes.
    for (const extension of ctx.extensions) {
      if (extension === this) continue;
      const answer = extension.processCall(ctx, 'zeus_themes', {});
      for (const theme of Array.isArray(answer) ? answer : [answer]) {
        if (isTheme(theme)) registerTheme(theme);
      }
    }

    startPreview();
    startSlots(ctx);
    startModules(
      ctx,
      modules.filter((module) => isOn(module.part)),
    );
    startThemes(ctx);
    this.started = true;
  }

  public processCall(ctx: ExtensionContext, name: string, _args: object): unknown {
    return name === 'zeus_ready' ? this.started : ctx.skip();
  }
}

const isTheme = (value: unknown): value is ZeusTheme =>
  typeof value === 'object' && value !== null && 'id' in value && 'label' in value && 'schemes' in value;

export default new ZeusExtension();
