import { lazy } from 'react';
import type { ZeusModule } from '../../../../../core/frontend/modules.ts';
import { keepReachable } from '../../../../../core/frontend/routes.ts';
import translations from '../translations.ts';
import { AI_ICON, AiAccess, mayHaveAccess } from './status.tsx';
import './menu.css';

const ChatPage = lazy(() => import('./chat/ChatPage.tsx'));
const ServerChatPage = lazy(() => import('./chat/ServerChatPage.tsx'));
const AdminPage = lazy(() => import('./admin/AdminPage.tsx'));
const UpdateCard = lazy(() => import('./admin/UpdateCard.tsx'));

const PATH = '/ai';

/** An assistant that manages servers. Codex runs on the host, see `src/modules/ai/host`. */
export const ai: ZeusModule = {
  id: 'ai',
  register(ctx) {
    const name = () => translations.getTranslations().t('ai.nav', {});

    ctx.extensionRegistry.enterRoutes((routes) => {
      routes.addAccountRoute({
        name,
        icon: AI_ICON,
        path: PATH,
        element: () => <ChatPage />,
        exact: true,
        filter: mayHaveAccess,
      });
      keepReachable(routes, PATH);
      routes.addServerRoute({
        name,
        icon: AI_ICON,
        path: PATH,
        element: () => <ServerChatPage />,
        exact: true,
        filter: mayHaveAccess,
      });
      // Next to the console, because that is where the questions come up.
      routes.addServerRouteInterceptor((all) => {
        const own = all.findIndex((route) => route.path === PATH);
        const console = all.findIndex((route) => route.path === '/');
        if (own > console && console >= 0) all.splice(console + 1, 0, ...all.splice(own, 1));
      });
      routes.addAdminRoute({
        name,
        icon: AI_ICON,
        path: PATH,
        element: () => <AdminPage />,
        permission: 'zeus-ai.read',
        category: 'system',
      });
    });
    ctx.extensionRegistry.enterPages((pages) => {
      pages.dashboard.prependComponent(AiAccess);
      pages.server.prependComponent(AiAccess);
      pages.admin.prependComponent(AiAccess);
      pages.admin.home.updates.enterCards((cards) => cards.prependComponent(() => <UpdateCard />));
    });
  },
};
