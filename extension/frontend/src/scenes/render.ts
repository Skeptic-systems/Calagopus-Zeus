import type { Scene } from './types.ts';
import { Kit } from './kit.ts';
import { hash, hex, noise, type RGB, scale } from './math.ts';
import { Raster } from './raster.ts';
import { SKIES } from './sky.ts';

/** Logical size of a card picture. It is shown at two CSS pixels per picture pixel. */
export const CARD_WIDTH = 210;
export const CARD_HEIGHT = 96;

export interface RenderOptions {
  on: boolean;
  w?: number;
  h?: number;
  /** Horizontal position of the island, 0..1. */
  focus?: number;
  /** Overrides the light colour of the scene. */
  tone?: string;
}

const seedOf = (id: string) => {
  let seed = 0;
  for (let i = 0; i < id.length; i++) seed = (Math.imul(seed, 31) + id.charCodeAt(i)) | 0;
  return (seed >>> 0) % 997;
};

const place = ({ w = CARD_WIDTH, h = CARD_HEIGHT, focus = 0.5 }: RenderOptions) => ({
  w,
  h,
  cx: Math.round((w * focus) / 2) * 2,
  cy: Math.round((h * 0.48) / 2) * 2,
});

/** White stone would still look lit without its lamps, so a stopped island loses its highlights. */
function dim({ data }: Raster) {
  for (let i = 0; i < data.length; i += 4) {
    const light = 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
    if (light <= DUSK) continue;
    const factor = (DUSK + (light - DUSK) * 0.3) / light;
    for (let c = i; c < i + 3; c++) data[c] *= factor;
  }
}

const DUSK = 46;

/** The island alone on a transparent picture. Expensive, so callers cache it. */
export function renderIsland(scene: Scene, options: RenderOptions): Raster {
  const { w, h, cx } = place(options);
  const kit = new Kit(seedOf(scene.id));
  scene.build(kit);

  // Keep the tallest prop inside the frame, and let the underside run out of it if there is no room.
  const { top, bottom } = kit.bounds();
  const centred = Math.round((h - (bottom - top)) / 2 - top);
  const base = Math.max(Math.min(centred + 3, Math.round(h * 0.48) - 20), 5 - top);

  const img = new Raster(w, h);
  kit.draw(img, cx, base, { on: options.on, tone: hex(options.tone ?? scene.tone), ambient: options.on ? 1.12 : 0.72 });
  if (!options.on) dim(img);
  return img;
}

/** The dithered air behind the island. Cheap enough to be redrawn for the moving version. */
export function renderSky(scene: Scene, options: RenderOptions, t = 0): Raster {
  const { w, h, cx, cy } = place(options);
  const img = new Raster(w, h);
  const seed = seedOf(scene.id);

  if (options.on) {
    const tone: RGB = hex(options.tone ?? scene.tone);
    const sky = SKIES[scene.sky];
    img.stars(seed);
    img.field(
      (x, y) => sky(x, y, { w, h, cx, cy, t }) * (0.82 + 0.36 * noise(x / 9, y / 9, seed)) + 0.015,
      scale(tone, 0.3),
      tone,
    );
  } else {
    img.stars(seed, 0.02);
    img.field((x, y) => 0.13 * Math.exp(-(((x - cx) / 80) ** 2 + ((y - cy) / 36) ** 2)), [40, 40, 48], [90, 90, 104]);
  }
  return img;
}

/** Small deterministic offset so that not every island moves in step. */
export const phaseOf = (id: string) => hash(seedOf(id), 3) * Math.PI * 2;
