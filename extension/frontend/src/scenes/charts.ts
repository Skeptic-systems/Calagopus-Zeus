import { BAYER, clamp, hex, mix, scale } from './math.ts';
import { Raster } from './raster.ts';

/** A line made of dots with a fading area below. `values` are 0..1 and are spread over the width. */
export function renderChart(values: readonly number[], w: number, h: number, tone: string): Raster {
  const img = new Raster(w, h);
  const color = hex(tone);
  const low = scale(color, 0.25);
  if (values.length === 0) return img;

  for (let x = 0; x < w; x += 2) {
    const at = values.length === 1 ? 0 : (x / Math.max(1, w - 2)) * (values.length - 1);
    const left = Math.floor(at);
    const value = values[left] + ((values[left + 1] ?? values[left]) - values[left]) * (at - left);
    const top = Math.round(((1 - clamp(value, 0.04, 0.96)) * (h - 2)) / 2) * 2;
    img.set(x, top, mix(color, [255, 255, 255], 0.35));
    img.set(x + 1, top, mix(color, [255, 255, 255], 0.1));
    for (let y = top + 2; y < h; y += 2) {
      const v = 0.8 * (1 - (y - top) / (h * 0.9));
      if (v > BAYER[(y / 2) & 7][(x / 2) & 7]) img.set(x, y, mix(low, color, v));
    }
  }
  return img;
}
