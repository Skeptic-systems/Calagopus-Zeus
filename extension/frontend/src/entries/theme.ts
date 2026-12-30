import type { ExtensionContext } from 'shared';
import type { ZeusTheme } from '../core/types.ts';
import { startThemes } from '../core/apply.ts';
import { ZeusExtension } from '../core/extension.ts';
import { type PanelAppearance, setPanelAppearance } from '../core/look.ts';
import { startSlots } from '../core/slots/index.tsx';
import { registerTheme } from '../core/themes.ts';
import { appearance } from '../modules/appearance/index.tsx';
import { startPreview } from '../modules/appearance/preview/frame.ts';
import { avatars } from '../modules/avatars/index.tsx';
import { themes } from '../themes/index.ts';

/** The Ember theme, with everything people can change about the look of the panel. */
class ThemeExtension extends ZeusExtension {
  /** Themes of other extensions that were announced before this one was started. */
  private started = false;

  public initialize(ctx: ExtensionContext) {
    setPanelAppearance(this.getIndexVariable<PanelAppearance>('appearance'));

    for (const theme of themes) registerTheme(theme);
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
    super.initialize(ctx);
    startThemes(ctx);
    this.started = true;
  }

  public processCall(ctx: ExtensionContext, name: string, _args: object): unknown {
    return name === 'zeus_ready' ? this.started : ctx.skip();
  }
}

const isTheme = (value: unknown): value is ZeusTheme =>
  typeof value === 'object' && value !== null && 'id' in value && 'label' in value && 'schemes' in value;

export default new ThemeExtension([appearance, avatars]);
