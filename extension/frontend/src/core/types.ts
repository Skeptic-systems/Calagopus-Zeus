import type { ComponentProps, ComponentType, ReactElement, ReactNode } from 'react';
import type { ExtensionContext } from 'shared';
import type { IconLike } from '@/elements/data-display/Icon.tsx';
import type ServerItem from '@/elements/servers/ServerItem.tsx';
import type { LazyString } from '@/lib/lazy.ts';
import type { ThemeScheme, ThemeVariantDefinition, ThemeVariantScope } from '@/lib/themeVariants.ts';
import type { LookField } from './look.ts';

export type ServerCardProps = ComponentProps<typeof ServerItem>;

export interface NavigationProps {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  /** The navigation of the panel itself, for the parts a theme does not want to build again. */
  stock: ReactElement;
}

export interface SignInProps {
  title?: string;
  /** The complete sign-in form of the panel. */
  stock: ReactElement;
}

/**
 * Places a theme can fill with a component of its own. A slot that is left out shows what the
 * panel shows without Zeus, so a small theme can be nothing but colours.
 */
export interface ThemeSlots {
  /** One server on the dashboard. */
  serverCard: ComponentType<ServerCardProps>;
  /** Above the list of servers. */
  dashboardHero: ComponentType;
  /** Behind the head of every page of a server. */
  serverBackdrop: ComponentType;
  /** Behind the head of every admin page. */
  adminBackdrop: ComponentType;
  navigation: ComponentType<NavigationProps>;
  signIn: ComponentType<SignInProps>;
}

export interface ZeusTheme {
  /** Saved in the settings of the panel and of users, so never rename one. */
  id: string;
  label: LazyString;
  description?: LazyString;
  icon?: IconLike;
  schemes: ThemeScheme[];
  /** Fields of the look this theme reacts to. The others are hidden while it is selected. */
  supports: readonly LookField[];
  slots?: Partial<ThemeSlots>;
  mantineTheme?: ThemeVariantDefinition['mantineTheme'];
  stylesheets?: ThemeVariantDefinition['stylesheets'];
  /** For everything else, such as icons. Undone automatically when the theme is left. */
  enter?: (scope: ThemeVariantScope) => void;
}

/** What the installer asks for, see `src/parts.rs`. */
export type Part = 'theme' | 'ai' | 'games' | 'sleep';

/** A feature of Zeus. Themes are looks, modules are functions. */
export interface ZeusModule {
  id: string;
  /** The part of Zeus it belongs to. Left out, it is always there. */
  part?: Part;
  register(ctx: ExtensionContext): void;
}
