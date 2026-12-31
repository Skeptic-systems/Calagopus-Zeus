import type { ExtensionContext } from 'shared';
import type { ZeusTheme } from './lib/types.ts';
import { ZeusExtension } from '../../../../core/frontend/extension.ts';
import { appearance } from './appearance/index.tsx';
import { startPreview } from './appearance/preview/frame.ts';
import { avatars } from './avatars/index.tsx';
import { startThemes } from './lib/apply.ts';
import { type PanelAppearance, setPanelAppearance } from './lib/look.ts';
import { registerTheme } from './lib/themes.ts';
import { startSlots } from './slots/index.tsx';
import { ember } from './theme/index.ts';

/** The Ember theme, with everything people can change about the look of the panel. */
class ThemeExtension extends ZeusExtension {
  /** Themes of other extensions that were announced before this one was started. */
  private started = false;

  public initialize(ctx: ExtensionContext) {
    setPanelAppearance(this.getIndexVariable<PanelAppearance>('appearance'));

    registerTheme(ember);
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
