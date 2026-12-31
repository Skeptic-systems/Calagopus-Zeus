/** Small deterministic maths used by the scene engine. No DOM, so it also runs in Node. */

export type RGB = readonly [number, number, number];

export const hex = (value: string): RGB => [
  parseInt(value.slice(1, 3), 16),
  parseInt(value.slice(3, 5), 16),
  parseInt(value.slice(5, 7), 16),
];

export const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export const scale = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

export const clamp = (v: number, min = 0, max = 1) => (v < min ? min : v > max ? max : v);

export const smooth = (t: number) => t * t * (3 - 2 * t);

/** Hash of an integer position, 0..1. The same input always gives the same value. */
export const hash = (x: number, y: number, seed = 0) => {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

export const noise = (x: number, y: number, seed = 0) => {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const u = smooth(x - i);
  const v = smooth(y - j);
  return (
    (hash(i, j, seed) * (1 - u) + hash(i + 1, j, seed) * u) * (1 - v) +
    (hash(i, j + 1, seed) * (1 - u) + hash(i + 1, j + 1, seed) * u) * v
  );
};

export const fbm = (x: number, y: number, seed = 0) =>
  noise(x, y, seed) * 0.55 + noise(x * 2.1, y * 2.1, seed + 1) * 0.3 + noise(x * 4.3, y * 4.3, seed + 2) * 0.15;

/** 8x8 ordered dither thresholds (Bayer). */
export const BAYER: readonly (readonly number[])[] = (() => {
  let m: number[][] = [[0]];
  for (let step = 0; step < 3; step++) {
    const n = m.length;
    const next: number[][] = Array.from({ length: 2 * n }, () => []);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const v = 4 * m[y][x];
        next[y][x] = v;
        next[y][x + n] = v + 2;
        next[y + n][x] = v + 3;
        next[y + n][x + n] = v + 1;
      }
    }
    m = next;
  }
  return m.map((row) => row.map((v) => (v + 0.5) / 64));
})();
