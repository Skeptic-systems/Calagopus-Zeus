import { clamp } from './math.ts';

/**
 * Uploaded pictures are not stored as files but as brightness maps with four bits per dot,
 * `<width>x<height>:<base64>`. That keeps them small enough for a user setting, and they are
 * tinted while drawing, so a picture follows the accent colour.
 */
export interface DotMap {
  w: number;
  h: number;
  /** Brightness per dot, 0..1. */
  dots: Float32Array;
}

export const HERO_DOTS = { w: 240, h: 62 };
export const CARD_DOTS = { w: 105, h: 48 };

export function encodeDots({ w, h, dots }: DotMap): string {
  let bytes = '';
  for (let i = 0; i < dots.length; i += 2) {
    const a = Math.round(clamp(dots[i]) * 15);
    const b = Math.round(clamp(dots[i + 1] ?? 0) * 15);
    bytes += String.fromCharCode((a << 4) | b);
  }
  return `${w}x${h}:${btoa(bytes)}`;
}

export function decodeDots(value: string): DotMap | null {
  const match = /^(\d{1,3})x(\d{1,3}):([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match) return null;
  const w = Number(match[1]);
  const h = Number(match[2]);
  let bytes: string;
  try {
    bytes = atob(match[3]);
  } catch {
    return null;
  }
  if (w === 0 || h === 0 || bytes.length < Math.ceil((w * h) / 2)) return null;
  const dots = new Float32Array(w * h);
  for (let i = 0; i < dots.length; i++) {
    const byte = bytes.charCodeAt(i >> 1);
    dots[i] = (i % 2 === 0 ? byte >> 4 : byte & 15) / 15;
  }
  return { w, h, dots };
}

/** Brightness at a relative position when the map covers a frame, like `object-fit: cover`. */
export function coverSampler(map: DotMap, w: number, h: number): (x: number, y: number) => number {
  const ratio = Math.min(map.w / w, map.h / h);
  const left = (map.w - w * ratio) / 2;
  const top = (map.h - h * ratio) / 2;
  return (x, y) => {
    const sx = clamp(Math.floor(left + x * ratio), 0, map.w - 1);
    const sy = clamp(Math.floor(top + y * ratio), 0, map.h - 1);
    return map.dots[sy * map.w + sx];
  };
}

/** Reads a picture file and turns it into dots. Only used in the browser. */
export async function dotsFromFile(file: Blob, size: { w: number; h: number }): Promise<DotMap> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = size.w;
  canvas.height = size.h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no 2d canvas');

  const ratio = Math.max(size.w / bitmap.width, size.h / bitmap.height);
  const w = bitmap.width * ratio;
  const h = bitmap.height * ratio;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, (size.w - w) / 2, (size.h - h) / 2, w, h);
  bitmap.close();

  const { data } = ctx.getImageData(0, 0, size.w, size.h);
  const dots = new Float32Array(size.w * size.h);
  for (let i = 0; i < dots.length; i++) {
    const p = i * 4;
    dots[i] = ((0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255) * (data[p + 3] / 255);
  }

  // Stretch the contrast, otherwise flat photos end up as an even grey raster.
  const sorted = Float32Array.from(dots).sort();
  const low = sorted[Math.floor(sorted.length * 0.02)];
  const high = Math.max(sorted[Math.floor(sorted.length * 0.98)], low + 0.05);
  for (let i = 0; i < dots.length; i++) dots[i] = clamp((dots[i] - low) / (high - low));
  return { ...size, dots };
}
