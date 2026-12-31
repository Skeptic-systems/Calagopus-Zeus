import { BAYER, clamp, fbm, hash, hex, mix, type RGB } from '@scenes/math.ts';

export interface CloudLayer {
  /** Height of the crests above the lower edge, in cells. */
  height: number;
  /** Cells per second. */
  speed: number;
  seed: number;
  rim: string;
  body: string;
  /** What the cloud fades into at its foot. */
  foot: string;
}

/** The upper edge of a bank of round puffs, large ones with small ones in between. */
const crest = (x: number, seed: number) => {
  let top = 0;
  for (const [gap, size, salt] of [
    [30, 21, 1],
    [13, 9, 2],
  ]) {
    const at = Math.floor(x / gap);
    for (let i = at - 2; i <= at + 2; i++) {
      const radius = size * (0.62 + 0.5 * hash(i, salt, seed));
      const dx = x - (i + 0.2 + 0.6 * hash(i, salt + 5, seed)) * gap;
      if (Math.abs(dx) >= radius) continue;
      const base = (fbm(i / 3, salt, seed) - 0.55) * 16;
      top = Math.max(top, base + Math.sqrt(radius * radius - dx * dx) * 0.8);
    }
  }
  return top;
};

/** Banks of pixel clouds that drift by. One cell is one pixel of `img`, which is shown enlarged. */
export function paintClouds(img: ImageData, layers: readonly CloudLayer[], t: number) {
  const { width: w, height: h, data } = img;
  for (const { height, speed, seed, rim, body, foot } of layers) {
    const [light, mid, low] = [hex(rim), hex(body), hex(foot)];
    const shift = Math.floor(t * speed);
    for (let x = 0; x < w; x++) {
      const top = Math.round(h - height - crest(x + shift + 900, seed));
      const slope = Math.max(-2, Math.min(2, crest(x + shift + 901, seed) - crest(x + shift + 899, seed)));
      for (let y = Math.max(0, top); y < h; y++) {
        const depth = y - top;
        const lit = clamp(1 - (depth + slope * 1.4) / 7);
        const deep = clamp(depth / Math.max(12, height * 0.95));
        const grain = BAYER[y & 7][(x + shift) & 7];
        let color: RGB = grain < lit ? light : mid;
        if (lit <= 0.02) color = grain < deep * 1.15 ? low : mid;
        const i = (y * w + x) * 4;
        data[i] = color[0];
        data[i + 1] = color[1];
        data[i + 2] = color[2];
        data[i + 3] = 255;
      }
    }
  }
}

/** A sky in flat bands of colour that melt into each other through the dither pattern. */
export function paintSky(
  img: ImageData,
  stops: readonly (readonly [at: number, color: string])[],
  stars = 0,
  /** Leaves out the stars where text is. */
  calm: (x: number, y: number) => boolean = () => false,
) {
  const { width: w, height: h, data } = img;
  const colors = stops.map(([at, color]) => [at, hex(color)] as const);
  for (let y = 0; y < h; y++) {
    const v = y / h;
    let n = 0;
    while (n < colors.length - 2 && v > colors[n + 1][0]) n++;
    const [from, a] = colors[n];
    const [to, b] = colors[n + 1];
    const share = clamp((v - from) / (to - from));
    for (let x = 0; x < w; x++) {
      // Four steps between two colours keep the bands visible without looking coarse.
      const step = (Math.floor(share * 4) + (share * 4 - Math.floor(share * 4) > BAYER[y & 7][x & 7] ? 1 : 0)) / 4;
      let color = mix(a, b, clamp(step));
      if (stars && hash(x, y, 9) < stars * (1 - v * 1.3) && !calm(x / w, v)) color = mix(color, [225, 232, 255], 0.25 + hash(y, x, 4) * 0.7);
      const i = (y * w + x) * 4;
      data[i] = color[0];
      data[i + 1] = color[1];
      data[i + 2] = color[2];
      data[i + 3] = 255;
    }
  }
}
