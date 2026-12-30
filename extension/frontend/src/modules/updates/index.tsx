import { lazy } from 'react';
import type { ZeusModule } from '../../core/modules.ts';
import { claim } from '../../core/shared.ts';

const UpdateCard = lazy(() => import('./UpdateCard.tsx'));

/**
 * Updates of Zeus itself, on the page where the panel lists its own. All extensions of Zeus bring
 * them along, but one card is enough because it takes care of every one that is installed.
 */
export const updates = (packageName: string): ZeusModule => ({
  id: 'updates',
  register(ctx) {
    if (!claim('updates')) return;
    ctx.extensionRegistry.enterPages((pages) => {
      pages.admin.home.updates.enterCards((cards) =>
        cards.prependComponent(() => <UpdateCard packageName={packageName} />),
      );
    });
  },
});
