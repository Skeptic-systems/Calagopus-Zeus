import {
  defaultVariantColorsResolver,
  type MantineThemeOverride,
  type VariantColorsResolverInput,
} from '@mantine/core';

const SURFACE = { hover: 'var(--z-raised-2)', border: '1px solid var(--z-line-strong)' };

/** Colours that carry a meaning get a tinted surface, everything else is a quiet dark button. */
const tinted = (color: string) => ({
  background: `color-mix(in srgb, ${color} 14%, transparent)`,
  hover: `color-mix(in srgb, ${color} 22%, transparent)`,
  color: `color-mix(in srgb, ${color} 82%, white)`,
  border: `1px solid color-mix(in srgb, ${color} 34%, transparent)`,
});

const MEANING: Record<string, string> = {
  red: 'var(--z-red)',
  green: 'var(--z-green)',
  teal: 'var(--z-green)',
  yellow: 'var(--z-amber)',
  orange: 'var(--z-amber)',
};

export const mantineTheme: MantineThemeOverride = {
  fontFamily: "'Zeus Sans', system-ui, sans-serif",
  fontFamilyMonospace: "'Zeus Mono', ui-monospace, monospace",
  headings: { fontFamily: "'Zeus Sans', system-ui, sans-serif", fontWeight: '600' },
  variantColorResolver: (input: VariantColorsResolverInput) => {
    const color = typeof input.color === 'string' ? input.color : undefined;
    if (input.variant === 'filled') {
      if (!color || color === 'blue') {
        return { background: 'var(--z-text)', hover: '#FFFFFF', color: '#0A0A0B', border: '1px solid transparent' };
      }
      if (color === 'gray' || color === 'dark') {
        return { background: 'var(--z-raised)', color: 'var(--z-text)', ...SURFACE };
      }
      if (MEANING[color]) return tinted(MEANING[color]);
    }
    if (input.variant === 'default') {
      return { background: 'var(--z-raised)', color: 'var(--z-text)', ...SURFACE };
    }
    return defaultVariantColorsResolver(input);
  },
};
