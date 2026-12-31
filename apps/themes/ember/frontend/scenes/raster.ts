import { BAYER, clamp, hash, mix, type RGB } from './math.ts';

/** Straight-alpha RGBA picture with a few drawing helpers. */
export class Raster {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray<ArrayBuffer>;

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 4);
  }

  set(px: number, py: number, color: RGB, alpha = 1) {
    const x = px | 0;
    const y = py | 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4;
    const d = this.data;
    const before = d[i + 3] / 255;
    const after = before * (1 - alpha) + alpha;
    for (let k = 0; k < 3; k++) d[i + k] = (d[i + k] * before * (1 - alpha) + color[k] * alpha) / after;
    d[i + 3] = after * 255;
  }

  /** Dithered value field: only every second pixel can light up, which gives the dot texture. */
  field(value: (x: number, y: number) => number, low: RGB, high: RGB, pitch = 2) {
    for (let y = 0; y < this.h; y += pitch) {
      for (let x = 0; x < this.w; x += pitch) {
        const v = clamp(value(x, y));
        if (v > BAYER[(y / pitch) & 7][(x / pitch) & 7] * 0.92) this.set(x, y, mix(low, high, clamp(v * 1.15)));
      }
    }
  }

  stars(seed: number, density = 0.012) {
    for (let y = 0; y < this.h; y += 2) {
      for (let x = 0; x < this.w; x += 2) {
        if (hash(x, y, seed) < density * (1 - y / this.h)) {
          this.set(x, y, [90, 90, 104], 0.4 + hash(y, x, seed) * 0.6);
        }
      }
    }
  }

  /** Puts another picture of the same size on top. */
  over(other: Raster, alpha = 1) {
    const d = this.data;
    const o = other.data;
    for (let i = 0; i < o.length; i += 4) {
      const a = (o[i + 3] / 255) * alpha;
      if (a === 0) continue;
      const before = d[i + 3] / 255;
      const after = before * (1 - a) + a;
      for (let k = 0; k < 3; k++) d[i + k] = (d[i + k] * before * (1 - a) + o[i + k] * a) / after;
      d[i + 3] = after * 255;
    }
  }
}
