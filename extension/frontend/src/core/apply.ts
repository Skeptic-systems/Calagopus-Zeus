import type { ExtensionContext } from 'shared';
import { safeLocalStorageGet, safeLocalStorageSet } from '@/lib/safeStorage.ts';
import { setThemeVariant, useThemeVariantStore } from '@/stores/themeVariant.ts';
import { hex, mix } from '../scenes/math.ts';
import { getLook, patchLook, subscribeLook, useAppearanceStore } from './look.ts';
import { getTheme, getThemes, themeOfVariant, variantOf } from './themes.ts';

/** `?zeus-safe` leaves the custom CSS out, in case somebody locked themselves out with it. */
const SAFE = new URLSearchParams(window.location.search).has('zeus-safe');

const SCHEME_KEY = 'mantine-color-scheme-value';

/** Relative luminance, decides between black and white text on a colour. */
export const luminance = (color: string) => {
  const [r, g, b] = hex(color).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const toHex = (rgb: readonly number[]) =>
  `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** A dark accent would be unreadable as text on black, so text uses a lifted version of it. */
export function readable(color: string): string {
  let rgb = hex(color);
  for (let step = 0; step < 12 && luminance(toHex(rgb)) < 0.2; step++) rgb = mix(rgb, [255, 255, 255], 0.12);
  return toHex(rgb);
}

/** Puts the look on <html>. Stylesheets of themes react to these attributes and variables. */
function applyLook() {
  const root = document.documentElement;
  const look = getLook();
  const { tone, panel, draft } = useAppearanceStore.getState();
  const accent = look.tint && tone ? tone : look.accent;

  for (const field of ['background', 'cards', 'corners', 'spacing', 'navigation'] as const) {
    root.dataset[`zeus${field[0].toUpperCase()}${field.slice(1)}`] = look[field];
  }
  root.dataset.zeusMotion = look.motion ? 'on' : 'off';
  root.style.setProperty('--zeus-accent', accent);
  root.style.setProperty('--zeus-accent-text', readable(accent));
  root.style.setProperty('--zeus-on-accent', luminance(accent) > 0.3 ? '#0A0A0B' : '#FFFFFF');

  if (!SAFE) applyCustomCss(panel.customCss);

  const variant = variantOf(look.theme);
  if (useThemeVariantStore.getState().variant !== variant) {
    // The preview shares its storage with the page around it, so what it tries out is not stored.
    if (draft) useThemeVariantStore.setState({ variant });
    else setThemeVariant(variant);
  }
}

let customSheet: CSSStyleSheet | null = null;
let customCss = '';

function applyCustomCss(css: string) {
  if (css === customCss) return;
  customCss = css;
  customSheet ??= new CSSStyleSheet();
  customSheet.replaceSync(css);
  // Theme stylesheets are added later and would win, so the sheet always moves to the end.
  document.adoptedStyleSheets = [...document.adoptedStyleSheets.filter((sheet) => sheet !== customSheet), customSheet];
}

export function startThemes(ctx: ExtensionContext) {
  ctx.extensionRegistry.enterThemes((registry) => {
    for (const theme of getThemes()) {
      registry.addVariant({
        id: variantOf(theme.id),
        label: theme.label,
        icon: theme.icon,
        schemes: theme.schemes,
        mantineTheme: theme.mantineTheme,
        stylesheets: theme.stylesheets,
        enter: (scope) => {
          theme.enter?.(scope);
          if (customSheet) {
            const sheet = customSheet;
            document.adoptedStyleSheets = [...document.adoptedStyleSheets.filter((other) => other !== sheet), sheet];
          }
        },
      });
    }
  });

  // A theme that only exists in dark needs the dark scheme before the panel reads it.
  const theme = getTheme(getLook().theme);
  const scheme = safeLocalStorageGet(SCHEME_KEY) ?? 'dark';
  if (theme && !theme.schemes.includes(scheme as 'dark')) {
    safeLocalStorageSet(SCHEME_KEY, theme.schemes[0]);
    document.documentElement.setAttribute('data-mantine-color-scheme', theme.schemes[0]);
  }

  applyLook();
  subscribeLook(applyLook);

  // The theme can also be picked in the account menu of the panel. That choice belongs to the look.
  useThemeVariantStore.subscribe((state, previous) => {
    const { draft, panel } = useAppearanceStore.getState();
    if (state.variant === previous.variant || draft || state.variant === variantOf(getLook().theme)) return;
    if (panel.locked.includes('theme')) {
      queueMicrotask(applyLook);
      return;
    }
    patchLook({ theme: themeOfVariant(state.variant) });
  });
}
