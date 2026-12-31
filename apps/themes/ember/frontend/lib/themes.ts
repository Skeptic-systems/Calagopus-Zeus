import { useThemeVariantStore } from '@/stores/themeVariant.ts';
import type { ZeusTheme } from './types.ts';
import { useLook } from './look.ts';

/** The panel without a Zeus theme. */
export const STOCK_THEME = 'stock';

const themes = new Map<string, ZeusTheme>();

export function registerTheme(theme: ZeusTheme) {
  if (themes.has(theme.id)) console.warn(`zeus: the theme "${theme.id}" was registered twice, the last one is used`);
  themes.set(theme.id, theme);
}

export const getThemes = (): ZeusTheme[] => [...themes.values()];
export const getTheme = (id: string): ZeusTheme | undefined => themes.get(id);

const PREFIX = 'zeus-';

/** Every Zeus theme is a theme variant of the panel, which loads its CSS and undoes it again. */
export const variantOf = (id: string) => (themes.has(id) ? PREFIX + id : 'standard');

export const themeOfVariant = (variant: string) =>
  variant.startsWith(PREFIX) ? variant.slice(PREFIX.length) : STOCK_THEME;

/** The theme that is on the screen, or nothing while the panel's own look is shown. */
export function useActiveTheme(): ZeusTheme | undefined {
  const variant = useThemeVariantStore((state) => state.activeVariant);
  return variant.startsWith(PREFIX) ? themes.get(variant.slice(PREFIX.length)) : undefined;
}

export function useSelectedTheme(): ZeusTheme | undefined {
  return themes.get(useLook().theme);
}
