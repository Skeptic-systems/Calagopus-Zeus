import type { ComponentProps, FC, ReactElement } from 'react';
import type { ExtensionContext } from 'shared';
import Sidebar from '@/elements/navigation/Sidebar.tsx';
import AuthWrapper from '@/pages/auth/AuthWrapper.tsx';
import type { ThemeSlots } from '../lib/types.ts';
import ServerTone from '../lib/ServerTone.tsx';
import { useActiveTheme } from '../lib/themes.ts';

type PlainSlot = 'dashboardHero' | 'serverBackdrop' | 'adminBackdrop';

/** A component that renders what the active theme has for a slot, and nothing if it has nothing. */
function plain(name: PlainSlot): FC {
  return function ZeusSlot() {
    const Component = useActiveTheme()?.slots?.[name];
    return Component ? <Component /> : null;
  };
}

function NavigationSlot({ stock, ...props }: ComponentProps<ThemeSlots['navigation']>) {
  const Component = useActiveTheme()?.slots?.navigation;
  return Component ? <Component {...props} stock={stock} /> : stock;
}

function SignInSlot({ stock, title }: ComponentProps<ThemeSlots['signIn']>) {
  const Component = useActiveTheme()?.slots?.signIn;
  return Component ? <Component title={title} stock={stock} /> : stock;
}

export function startSlots(ctx: ExtensionContext) {
  ctx.extensionRegistry.enterPages((pages) => {
    const hero = plain('dashboardHero');
    pages.dashboard.home.containerAll.prependComponent(hero);
    pages.dashboard.home.containerGrouped.prependComponent(hero);
    pages.server.prependComponent(ServerTone);
    pages.server.prependComponent(plain('serverBackdrop'));
    pages.admin.prependComponent(plain('adminBackdrop'));
  });

  Sidebar.addRenderInterceptor(
    (element, props) => (<NavigationSlot {...props} stock={element as ReactElement} />) as typeof element,
  );
  AuthWrapper.addRenderInterceptor(
    (element, props) =>
      (<SignInSlot title={props.title} stock={element as ReactElement} />) as unknown as typeof element,
  );
}
