import { lazy } from 'react';
import type { ZeusModule } from '../../../../../core/frontend/modules.ts';

const DefaultRoleCard = lazy(() => import('./DefaultRoleCard.tsx'));

/** The role new users start with, above the list of roles. */
export const roles: ZeusModule = {
  id: 'roles',
  register(ctx) {
    ctx.extensionRegistry.enterPages((pages) => {
      pages.admin.roles.enterContainer((container) => container.prependContentComponent(DefaultRoleCard));
    });
  },
};
