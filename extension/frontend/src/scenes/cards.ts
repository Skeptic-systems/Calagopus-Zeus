import type { Scene } from './types.ts';
import { hex, scale } from './math.ts';
import { coverSampler, type DotMap } from './picture.ts';
import { Raster } from './raster.ts';
import { phaseOf, renderIsland, renderSky } from './render.ts';

export interface CardOptions {
  scene: Scene;
  tone: string;
  on: boolean;
  w: number;
  h: number;
  focus?: number;
  /** An uploaded picture that takes the place of the island. */
  picture?: DotMap | null;
}

export interface CardPainting {
  readonly w: number;
  readonly h: number;
  frame(t: number): Raster;
}

/** Islands are expensive and shown again and again, so the last ones are kept. */
const islands = new Map<string, Raster>();
const KEEP = 160;

function islandOf({ scene, tone, on, w, h, focus }: CardOptions): Raster {
  const key = [scene.id, on ? tone : 'off', w, h, focus].join('|');
  let island = islands.get(key);
  if (island) {
    islands.delete(key);
  } else {
    island = renderIsland(scene, { on, w, h, focus, tone });
    if (islands.size >= KEEP) islands.delete(islands.keys().next().value as string);
  }
  islands.set(key, island);
  return island;
}

export function createCard(options: CardOptions): CardPainting {
  const { scene, tone, on, w, h, focus, picture } = options;

  if (picture) {
    const light = coverSampler(picture, w, h);
    const color = on ? hex(tone) : hex('#5A5A68');
    const img = new Raster(w, h);
    img.field((x, y) => light(x, y) * (on ? 1 : 0.55), scale(color, 0.28), color);
    return { w, h, frame: () => img };
  }

  const island = islandOf(options);
  const phase = phaseOf(scene.id);
  return {
    w,
    h,
    frame(t) {
      const img = renderSky(scene, { on, w, h, focus, tone }, t === 0 ? 0 : t + phase);
      img.over(island);
      return img;
    },
  };
}
