import { useCallback, useMemo } from 'react';
import type { Scene } from '../types.ts';
import { createCard } from '../cards.ts';
import { renderChart } from '../charts.ts';
import { createHero, type HeroId } from '../hero.ts';
import { decodeDots } from '../picture.ts';
import DotCanvas from './DotCanvas.tsx';
import { useLibrary } from './library.ts';

/** On a phone there is no room next to the subject, so it goes into the middle and text goes below. */
const NARROW = 300;

export { loadLibrary, useLibrary } from './library.ts';

interface SceneCanvasProps {
  scene: Scene;
  tone?: string;
  on: boolean;
  moving?: boolean;
  focus?: number;
  picture?: string | null;
  pixel?: number;
  className?: string;
}

/** The island of a game. Its lights are on while the server runs. */
export function SceneCanvas({
  scene,
  tone = scene.tone,
  on,
  moving,
  focus,
  picture,
  pixel,
  className,
}: SceneCanvasProps) {
  const dots = useMemo(() => (picture ? decodeDots(picture) : null), [picture]);
  const paint = useCallback(
    (w: number, h: number) =>
      createCard({ scene, tone, on, w, h, focus: !pixel && w < NARROW ? 0.5 : focus, picture: dots }),
    [scene, tone, on, focus, dots, pixel],
  );
  return <DotCanvas paint={paint} moving={moving && on && !dots} pixel={pixel} className={className} />;
}

interface HeroCanvasProps {
  id: string;
  tone: string;
  moving?: boolean;
  focus?: number;
  quietLeft?: boolean;
  picture?: string | null;
  pixel?: number;
  className?: string;
}

const HERO_IDS: readonly string[] = ['temple', 'ribbon', 'horizon', 'picture'] satisfies HeroId[];

export function HeroCanvas({ id, tone, moving, focus, quietLeft, picture, pixel, className }: HeroCanvasProps) {
  const temple = useLibrary()?.TEMPLE_SCENE;
  const dots = useMemo(() => (picture ? decodeDots(picture) : null), [picture]);
  // An unknown id or a missing picture falls back to something that can always be drawn.
  const known = HERO_IDS.includes(id) ? (id as HeroId) : 'temple';
  const hero = known === 'picture' && !dots ? 'ribbon' : known;

  const paint = useCallback(
    (w: number, h: number) => {
      if (hero === 'temple' && !temple) return null;
      const place = !pixel && w < NARROW ? { focus: 0.5 } : { focus, quietLeft };
      return createHero({ id: hero, w, h, tone, temple, picture: dots, ...place });
    },
    [hero, tone, focus, quietLeft, temple, dots, pixel],
  );
  return <DotCanvas paint={paint} moving={moving} pixel={pixel} className={className} />;
}

export function ChartCanvas({
  values,
  tone,
  className,
}: {
  values: readonly number[];
  tone: string;
  className?: string;
}) {
  const paint = useCallback(
    (w: number, h: number) => ({ w, h, frame: () => renderChart(values, w, h, tone) }),
    [values, tone],
  );
  return <DotCanvas paint={paint} className={className} />;
}
