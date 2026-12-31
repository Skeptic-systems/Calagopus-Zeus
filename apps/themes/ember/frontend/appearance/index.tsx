import { faPaintbrush } from '@fortawesome/free-solid-svg-icons';
import { lazy } from 'react';
import type { ZeusModule } from '../../../../../core/frontend/modules.ts';
import { keepReachable } from '../../../../../core/frontend/routes.ts';
import translations from '../translations.ts';

const CustomizePage = lazy(() => import('./CustomizePage.tsx'));
const AdminPage = lazy(() => import('./admin/AdminPage.tsx'));
const SignInPreview = lazy(() => import('./preview/SignInPreview.tsx'));

const CUSTOMIZE = '/customize';

/** The page where people change their look, and the one where admins set it for everyone. */
export const appearance: ZeusModule = {
  id: 'appearance',
  register(ctx) {
    ctx.extensionRegistry.enterRoutes((routes) => {
      routes.addAccountRoute({
        name: () => translations.getTranslations().t('nav.customize', {}),
        icon: faPaintbrush,
        path: CUSTOMIZE,
        element: () => <CustomizePage />,
        exact: true,
      });
      keepReachable(routes, CUSTOMIZE);
      routes.addAdminRoute({
        name: () => translations.getTranslations().t('nav.appearance', {}),
        icon: faPaintbrush,
        path: '/appearance',
        element: () => <AdminPage />,
        permission: 'zeus-appearance.read',
        category: 'system',
      });
      routes.addGlobalRoute({ path: '/zeus/sign-in', element: () => <SignInPreview />, exact: true });
    });
  },
};
