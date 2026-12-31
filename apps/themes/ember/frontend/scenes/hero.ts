import type { Scene } from './types.ts';
import { BAYER, clamp, fbm, hash, hex, mix, noise, type RGB, scale, smooth } from './math.ts';
import { coverSampler, type DotMap } from './picture.ts';
import { Raster } from './raster.ts';
import { renderIsland } from './render.ts';

/** Wide pictures: the head of the dashboard, the sign-in page and the bands behind page titles. */
export type HeroId = 'temple' | 'ribbon' | 'horizon' | 'picture';

export interface HeroOptions {
  id: HeroId;
  w: number;
  h: number;
  tone: string;
  /** Horizontal position of the subject, 0..1. */
  focus?: number;
  /** Keeps the left side dark enough for text. */
  quietLeft?: boolean;
  /** Needed for `temple`. It comes from the scene library, which is loaded on demand. */
  temple?: Scene;
  /** Needed for `picture`. */
  picture?: DotMap | null;
}

type Band = readonly [offset: number, slope: number, width: number];

/** Soft diagonal bands of light, one value per position. */
export const ribbon = (span: number, bands: readonly Band[], haze: number, warp: number) => (x: number, y: number) => {
  const u = x / span;
  const v = y / span;
  let light = 0;
  for (const [offset, slope, width] of bands) {
    const middle =
      offset * 0.42 +
      slope * u +
      warp * (fbm(u * 2.6 + offset * 3, v * 2.2, 21) - 0.5) * 2 +
      0.04 * Math.sin(u * 9 + offset * 5);
    light += Math.exp(-(((v - middle) / width) ** 2)) * (0.55 + 0.6 * fbm(u * 7, v * 7, 7));
  }
  return light + haze * fbm(u * 4, v * 4, 31) * 2;
};

const WIDE: readonly Band[] = [
  [1.22, -0.55, 0.034],
  [1.66, -0.62, 0.05],
  [0.8, -0.42, 0.018],
];
const TALL: readonly Band[] = [
  [1.9, -0.7, 0.09],
  [3, -0.9, 0.12],
];

type Light = (x: number, y: number) => number;

function lightOf({ id, w, h, picture, focus = 0.74 }: HeroOptions): Light {
  const tall = h > w * 0.62;
  const bands = tall ? ribbon(w, TALL, 0.08, 0.12) : ribbon(w, WIDE, 0.05, 0.06);

  if (id === 'picture' && picture) return coverSampler(picture, w, h);

  if (id === 'horizon') {
    const radius = w * 0.88;
    const top = h * 0.55;
    return (x, y) => {
      const d = Math.hypot(x - w * focus, y - top - radius) - radius;
      const surface = d > 0 ? Math.exp(-d / (h * 0.09)) : Math.exp(d / (h * 0.26)) * 0.8;
      return surface * (0.75 + 0.5 * noise(x / 26, y / 9, 11)) + 0.12 * Math.exp(-((d / (h * 0.5)) ** 2));
    };
  }

  if (id === 'temple') {
    const cx = w * focus;
    return (x, y) =>
      Math.pow(bands(x, y), 1.7) * 0.8 + 0.16 * Math.exp(-(((x - cx) / 90) ** 2 + ((y - h * 0.51) / 46) ** 2));
  }

  return (x, y) => Math.pow(bands(x, y), 1.5) * 0.95;
}

const line = (img: Raster, points: readonly (readonly [number, number])[], width: number, tone: RGB, alpha: number) => {
  const edge = mix(tone, [255, 255, 255], 0.35);
  const core = mix(tone, [255, 255, 255], 0.88);
  for (let i = 0; i + 1 < points.length; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2;
    for (let k = 0; k <= steps; k++) {
      const x = Math.round(x0 + ((x1 - x0) * k) / steps);
      const y = Math.round(y0 + ((y1 - y0) * k) / steps);
      for (let j = 0; j < width; j++) img.set(x + j, y, j === 0 || j === width - 1 ? edge : core, alpha);
    }
  }
};

/** First row that is covered in a column, so the lightning ends on the roof at every size. */
const topOf = (img: Raster, x: number) => {
  for (let y = 0; y < img.h; y++) if (img.data[(y * img.w + x) * 4 + 3] > 0) return y + 2;
  return Math.round(img.h / 3);
};

export interface HeroPainting {
  readonly w: number;
  readonly h: number;
  /** Draws the picture for a point in time. `0` is the still version. */
  frame(t: number): Raster;
}

/**
 * Everything expensive happens once in here. A frame only compares stored light values with the
 * dither pattern again, which is cheap enough for the moving version.
 */
export function createHero(options: HeroOptions): HeroPainting {
  const { w, h, id, focus = 0.74, quietLeft = false } = options;
  const tone = hex(options.tone);
  const low = scale(tone, 0.28);
  const light = lightOf(options);

  const cols = Math.ceil(w / 2);
  const rows = Math.ceil(h / 2);
  const values = new Float32Array(cols * rows);
  const drift = new Float32Array(cols * rows);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * 2;
      const y = row * 2;
      const fade = quietLeft ? smooth(clamp((x / w - 0.25) / 0.35)) : 1;
      values[row * cols + col] = clamp(light(x, y)) * fade + 0.02 * (1 - fade);
      drift[row * cols + col] = fbm(x / 70, y / 34, 9) * Math.PI * 4 + x / 60;
    }
  }

  const still = new Raster(w, h);
  still.stars(4, 0.01);

  let subject: Raster | null = null;
  if (id === 'temple' && options.temple) {
    subject = renderIsland(options.temple, { on: true, w, h, focus, tone: options.tone });
    // Clouds in front of the foot of the island.
    const cloudLow = scale(tone, 0.2);
    const cloudHigh = scale(tone, 0.74);
    for (let y = 0; y < h; y += 2) {
      for (let x = 0; x < w; x += 2) {
        const height = clamp((y - h + Math.min(h * 0.24, 44) - 10 * Math.sin(x / 31) - 8 * noise(x / 14, 2, 3)) / 34);
        const side = quietLeft ? smooth(clamp((x / w - 0.4) / 0.2)) : 1;
        if (smooth(height) * side * 0.95 > BAYER[(y / 2) & 7][(x / 2) & 7]) {
          subject.set(x, y, mix(cloudLow, cloudHigh, fbm(x / 22, y / 8, 4)));
        }
      }
    }
  }

  const strike = Math.round(w * focus);
  const roof = subject ? topOf(subject, strike + 7) : 0;

  return {
    w,
    h,
    frame(t) {
      const img = new Raster(w, h);
      img.data.set(still.data);

      // Lightning every few seconds, never at the same distance.
      const round = Math.floor(t / 5);
      const since = t - round * 5 - hash(round, 7) * 2.5;
      const flash =
        t > 0 && since > 0 && since < 0.5 ? (1 - since / 0.5) * (since < 0.12 || since > 0.24 ? 1 : 0.3) : 0;
      const glow = id === 'temple' ? flash * 0.12 : 0;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const at = row * cols + col;
          const value = values[at];
          const v = t === 0 ? value : value * (1 + 0.16 * Math.sin(drift[at] - t * 0.9) + glow * 2);
          if (v > BAYER[row & 7][col & 7] * 0.92) img.set(col * 2, row * 2, mix(low, tone, clamp(v * 1.15)));
        }
      }

      if (subject) {
        const s = roof / 50;
        const bolt = (points: readonly (readonly [number, number])[], width: number, alpha: number) =>
          line(
            img,
            points.map(([x, y]) => [strike + Math.round(x * Math.min(1, s)), Math.round(y * s)] as const),
            width,
            tone,
            alpha,
          );
        const alpha = t === 0 ? 1 : 0.55 + 0.45 * flash;
        bolt(
          [
            [30, 0],
            [20, 13],
            [27, 15],
            [13, 31],
            [19, 33],
            [6, 50],
          ],
          3,
          alpha,
        );
        bolt(
          [
            [22, 28],
            [34, 38],
            [31, 41],
            [42, 50],
          ],
          1,
          alpha * 0.9,
        );
        img.over(subject);
      }
      return img;
    },
  };
}
