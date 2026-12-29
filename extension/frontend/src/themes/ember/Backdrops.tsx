import { useLocation } from 'react-router';
import { useServerStore } from '@/stores/server.ts';
import { useEggLook } from '../../core/eggs.ts';
import { useLook } from '../../core/look.ts';
import { HeroCanvas, SceneCanvas } from '../../scenes/ui/index.tsx';

/** The island of the server behind the head of its pages, large on the console. */
export function ServerBackdrop() {
  const look = useLook();
  const { pathname } = useLocation();
  const server = useServerStore((state) => state.server);
  const on = useServerStore((state) => state.state === 'running' || state.state === 'starting');
  const egg = useEggLook(server.egg);
  const console = /^\/server\/[^/]+\/?$/.test(pathname);

  return (
    <div className='zeus-backdrop' data-size={console ? 'large' : 'small'} data-zeus-part='tint'>
      {egg && (
        <SceneCanvas
          scene={egg.scene}
          tone={egg.tone}
          picture={egg.picture}
          on={on}
          moving={look.motion}
          focus={console ? 0.64 : 0.82}
        />
      )}
    </div>
  );
}

export function AdminBackdrop() {
  const look = useLook();
  return (
    <div className='zeus-backdrop' data-size='admin'>
      <HeroCanvas id='ribbon' tone={look.accent} moving={look.motion} quietLeft />
    </div>
  );
}
