import type { ZeusModule } from '../../../../../core/frontend/modules.ts';
import DefaultsButton from './DefaultsButton.tsx';

/** One button that creates the usual schedules of a server. `src/modules/schedules` decides which. */
export const schedules: ZeusModule = {
  id: 'schedules',
  register(ctx) {
    ctx.extensionRegistry.enterPages((pages) => {
      pages.server.schedules.enterContainer((container) =>
        container.addPropsInterceptor((props) => ({
          ...props,
          contentRight: (
            <>
              <DefaultsButton />
              {props.contentRight}
            </>
          ),
        })),
      );
    });
  },
};
