import { lazy } from 'react';
import type { ZeusModule } from '../../core/types.ts';

const UpdateCard = lazy(() => import('./UpdateCard.tsx'));

/** Updates of Zeus itself, on the page where the panel lists its own. */
export const updates: ZeusModule = {
  id: 'updates',
  register(ctx) {
    ctx.extensionRegistry.enterPages((pages) => {
      pages.admin.home.updates.enterCards((cards) => cards.prependComponent(() => <UpdateCard />));
    });
  },
};
