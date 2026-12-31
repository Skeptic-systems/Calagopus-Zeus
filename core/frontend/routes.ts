import type { ExtensionContext } from 'shared';
import { useGlobalStore } from '@/stores/global.ts';

type RouteRegistry = ExtensionContext['extensionRegistry']['routes'];

/**
 * With an order of its own the panel blocks every named account page that is not part of it.
 * Without a name such a page stays reachable, and only its entry in the menu is gone.
 */
export function keepReachable(routes: RouteRegistry, path: string) {
  routes.addAccountRouteInterceptor((all) => {
    const order = useGlobalStore.getState().settings.user?.routeOrder;
    if (!order || order.some((item) => item.type === 'route' && item.path === path)) return;
    const at = all.findIndex((route) => route.path === path);
    if (at >= 0) all[at] = { ...all[at], name: undefined };
  });
}
