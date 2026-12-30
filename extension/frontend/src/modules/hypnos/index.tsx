import { faMoon } from '@fortawesome/free-solid-svg-icons';
import { lazy } from 'react';
import type { ZeusModule } from '../../core/types.ts';
import translations from '../../translations.ts';

const AdminPage = lazy(() => import('./AdminPage.tsx'));

/** Puts servers without players to sleep. Everything happens in `src/modules/hypnos`. */
export const hypnos: ZeusModule = {
  id: 'hypnos',
  part: 'sleep',
  register(ctx) {
    ctx.extensionRegistry.enterRoutes((routes) => {
      routes.addAdminRoute({
        name: () => translations.getTranslations().t('hypnos.nav', {}),
        icon: faMoon,
        path: '/hypnos',
        element: () => <AdminPage />,
        permission: 'zeus-hypnos.read',
        category: 'system',
      });
    });
  },
};
