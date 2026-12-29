import type { Sky } from './types.ts';
import { clamp, fbm, hash, noise, smooth } from './math.ts';

export interface SkyFrame {
  w: number;
  h: number;
  /** Centre of the island. */
  cx: number;
  cy: number;
  /** Seconds. A still picture uses 0. */
  t: number;
}

type SkyField = (x: number, y: number, f: SkyFrame) => number;

const blob = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) =>
  Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

const mod = (v: number, n: number) => ((v % n) + n) % n;

/** Sparse particles on the dither grid that move by dx/dy pixels per second. */
const particles = (x: number, y: number, t: number, dx: number, dy: number, density: number) => {
  const px = Math.round((x - dx * t) / 2);
  const py = Math.round((y - dy * t) / 2);
  return hash(px, py, 77) < density ? 1 : 0;
};

export const SKIES: Record<Sky, SkyField> = {
  glow: (x, y, { cx, cy, t }) => (0.52 + 0.05 * Math.sin(t * 1.1)) * blob(x, y, cx, cy - 2, 72, 38),
  beam: (x, y, { cx, cy, t }) =>
    (y < cy
      ? Math.exp(-(((x - cx) / 3) ** 2)) + (0.36 + 0.08 * Math.sin(t * 2)) * Math.exp(-(((x - cx) / 16) ** 2))
      : 0) +
    0.4 * blob(x, y, cx, cy, 70, 34),
  fog: (x, y, { cx, cy, h, t }) =>
    0.9 * smooth(clamp((y - h * 0.3) / (h * 0.6))) * fbm((x - t * 5) / 26, y / 9, 4) + 0.3 * blob(x, y, cx, cy, 80, 40),
  smoke: (x, y, { cx, cy, t }) => {
    let s = 0;
    for (const [ox, oy] of [
      [-16, -20],
      [-7, -26],
      [4, -16],
    ]) {
      const up = cy + oy - y;
      if (up <= 0) continue;
      const drift = cx + ox + up * 0.9 + Math.sin(up * 0.16 - t * 1.6) * 3;
      s += Math.exp(-(((x - drift) / (3 + up * 0.24)) ** 2)) * 0.75 * Math.exp(-up / 50);
    }
    return s + 0.4 * blob(x, y, cx, cy - 4, 70, 32);
  },
  aurora: (x, y, { h, t }) => {
    const curtain = h * 0.2 + Math.sin(x / 19 + t * 0.5) * 7 + Math.sin(x / 8 - t * 0.7) * 2;
    const d = y - curtain;
    return (d > 0 ? Math.exp(-d / 16) : Math.exp(-((d / 3) ** 2))) * 1.25 * fbm((x + t * 4) / 14, 1, 3) + 0.12;
  },
  rays: (x, y, { cx, cy, t }) => {
    const d = Math.hypot(x - cx, (y - cy + 8) * 1.2);
    const a = Math.atan2(y - cy + 8, x - cx);
    return Math.exp(-d / 42) * (0.75 + 0.35 * Math.sin(a * 9 + t * 0.5));
  },
  rings: (x, y, { cx, cy, t }) => {
    const d = Math.hypot(x - cx, y - (cy - 30));
    return 0.36 * blob(x, y, cx, cy, 74, 34) + 0.42 * (Math.sin(d / 3.6 - t * 3) > 0.55 ? 1 : 0) * Math.exp(-d / 40);
  },
  halo: (x, y, { cx, cy, t }) => {
    const d = Math.hypot(x - cx, y - (cy - 8));
    return 0.8 * Math.exp(-(((d - 40 - Math.sin(t)) / 3) ** 2)) + 0.4 * blob(x, y, cx, cy - 8, 40, 34);
  },
  storm: (x, y, { cx, cy, h, t }) =>
    fbm((x + t * 6) / 16, y / 7, 5) ** 2 * 1.9 * clamp(1 - y / (h * 0.7)) + 0.38 * blob(x, y, cx, cy, 66, 32),
  rain: (x, y, { cx, cy, t }) =>
    (mod(Math.round((x + y * 0.5) / 2), 7) === 0 && noise(x / 4, (y - t * 60) / 9, 6) > 0.6 ? 0.75 : 0) +
    0.42 * blob(x, y, cx, cy, 72, 34),
  snow: (x, y, { cx, cy, t }) =>
    particles(x + Math.sin(t + y / 9) * 2, y, t, -3, 9, 0.035) + 0.4 * blob(x, y, cx, cy, 76, 36),
  embers: (x, y, { cx, cy, t }) =>
    particles(x, y, t, 4, -13, 0.03) * clamp(1.2 - Math.abs(x - cx) / 90) + 0.5 * blob(x, y, cx, cy + 4, 66, 30),
  moon: (x, y, { cx, cy, w }) => {
    const mx = cx + w * 0.22;
    const my = cy - 27;
    const d = Math.hypot(x - mx, y - my);
    const disc = d < 11 && Math.hypot(x - mx - 5, y - my + 3) > 9 ? 1 : 0;
    return disc + 0.3 * Math.exp(-d / 16) + 0.34 * blob(x, y, cx, cy, 70, 34);
  },
  sun: (x, y, { cx, cy, t }) => {
    const d = Math.hypot(x - cx, y - (cy - 6));
    const band = mod(Math.round((y + t * 2) / 2), 4) === 0 && y > cy - 14 ? 0.35 : 1;
    return (d < 38 ? 0.7 * band : 0) + 0.45 * Math.exp(-Math.max(0, d - 38) / 14);
  },
  grid: (x, y, { cx, cy, t }) => {
    const line = mod(x, 14) < 2 || mod(y, 14) < 2 ? 0.75 : 0;
    const pulse = 0.6 + 0.4 * Math.sin((x + y) / 18 - t * 1.6);
    return line * pulse * blob(x, y, cx, cy, 84, 44) + 0.3 * blob(x, y, cx, cy, 60, 32);
  },
  speed: (x, y, { cx, cy, t }) =>
    (hash(Math.floor((x + t * 90) / 26), y, 12) > 0.86 ? 0.8 : 0) * clamp(Math.abs(x - cx) / 40) +
    0.42 * blob(x, y, cx, cy, 70, 30),
  nebula: (x, y, { cx, cy, t }) =>
    fbm((x + t * 2) / 24, (y + x * 0.35) / 13, 15) ** 1.6 * 1.15 * (0.35 + blob(x, y, cx, cy - 12, 80, 40)),
  deep: (x, y, { cx, cy, h, t }) =>
    0.75 * clamp(1 - y / (h * 0.85)) * clamp(Math.sin((x + y * 0.55) / 9 + Math.sin(t * 0.6) * 0.8) * 0.8) +
    particles(x, y, t, 0, -8, 0.012) +
    0.36 * blob(x, y, cx, cy, 74, 36),
  toxic: (x, y, { cx, cy, h, t }) =>
    0.75 * smooth(clamp((y - h * 0.5) / (h * 0.45))) * fbm((x + t * 4) / 18, y / 7, 8) * 1.3 +
    particles(x, y, t, 1, -6, 0.014) +
    0.42 * blob(x, y, cx, cy, 64, 34),
};
