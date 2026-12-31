import { lazy } from 'react';
import Avatar from '@/elements/data-display/Avatar.tsx';
import type { ZeusModule } from '../../../../../core/frontend/modules.ts';
import { useAppearanceStore } from '../lib/look.ts';

const GravatarCard = lazy(() => import('./GravatarCard.tsx'));

/** Shows the Gravatar of users who have not uploaded a picture. Without one, the initials stay. */
export const avatars: ZeusModule = {
  id: 'avatars',
  register(ctx) {
    Avatar.addPropsInterceptor((props) =>
      props.src || !props.name || !useAppearanceStore.getState().panel.gravatar
        ? props
        : { ...props, src: `/api/client/zeus/avatars/${encodeURIComponent(props.name)}` },
    );
    ctx.extensionRegistry.enterPages((pages) => {
      pages.dashboard.account.enterAccountContainers((cards) => cards.appendComponent(GravatarCard));
    });
  },
};
