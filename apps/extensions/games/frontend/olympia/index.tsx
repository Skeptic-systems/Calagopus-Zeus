import { faGamepad } from '@fortawesome/free-solid-svg-icons';
import { lazy } from 'react';
import type { ZeusModule } from '../../../../../core/frontend/modules.ts';
import translations from '../translations.ts';
import { GameAccess, PlayerIndicator } from './presence.tsx';
import './menu.css';

const GamePage = lazy(() => import('./game/GamePage.tsx'));
const AdminPage = lazy(() => import('./admin/AdminPage.tsx'));

const PATH = '/game';

/** Knows the games behind the servers. What it knows is in `src/modules/olympia/games`. */
export const olympia: ZeusModule = {
  id: 'olympia',
  register(ctx) {
    ctx.extensionRegistry.enterRoutes((routes) => {
      routes.addServerRoute({
        name: () => translations.getTranslations().t('olympia.nav', {}),
        icon: faGamepad,
        path: PATH,
        element: () => <GamePage />,
        exact: true,
      });
      routes.addServerRouteInterceptor((all) => {
        const own = all.findIndex((route) => route.path === PATH);
        const console = all.findIndex((route) => route.path === '/');
        if (own > console && console >= 0) all.splice(console + 1, 0, ...all.splice(own, 1));
      });
      routes.addAdminRoute({
        name: () => translations.getTranslations().t('olympia.admin.nav', {}),
        icon: faGamepad,
        path: '/games',
        element: () => <AdminPage />,
        permission: 'zeus-olympia.read',
        category: 'system',
      });
    });
    ctx.extensionRegistry.enterPages((pages) => {
      pages.server.prependComponent(GameAccess);
      pages.server.console.indicatorComponents.appendComponent(PlayerIndicator);
    });
  },
};
