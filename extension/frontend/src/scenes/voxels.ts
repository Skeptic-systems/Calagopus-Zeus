import type { Raster } from './raster.ts';
import { hash, mix, type RGB } from './math.ts';

/** `true` glows in the tone of the scene, a colour glows in that colour. */
export type Glow = boolean | RGB;

interface Voxel {
  x: number;
  y: number;
  z: number;
  color: RGB;
  glow: Glow;
}

export interface DrawOptions {
  /** Lights on (server running) or off. */
  on: boolean;
  tone: RGB;
  /** How far light travels, in voxels. */
  reach?: number;
  ambient?: number;
}

const OFFSET = 64;
const key = (x: number, y: number, z: number) => ((x + OFFSET) << 16) | ((y + OFFSET) << 8) | (z + OFFSET);

/**
 * Isometric voxel model. x runs to the lower right, y to the lower left, z up.
 * The viewer sees the top, the +y side (left) and the +x side (right).
 */
export class Voxels {
  private readonly cells = new Map<number, Voxel>();

  get size() {
    return this.cells.size;
  }

  put(px: number, py: number, pz: number, color: RGB, glow: Glow = false): this {
    const x = Math.round(px);
    const y = Math.round(py);
    const z = Math.round(pz);
    if (Math.abs(x) >= OFFSET || Math.abs(y) >= OFFSET || Math.abs(z) >= OFFSET) return this;
    this.cells.set(key(x, y, z), { x, y, z, color, glow });
    return this;
  }

  cut(x: number, y: number, z: number) {
    this.cells.delete(key(x, y, z));
  }

  has(x: number, y: number, z: number) {
    return this.cells.has(key(x, y, z));
  }

  /** Vertical extent, used to place a scene in its frame. */
  bounds() {
    let top = Infinity;
    let bottom = -Infinity;
    for (const v of this.cells.values()) {
      const y = v.x + v.y - v.z * 2;
      if (y < top) top = y;
      if (y + 4 > bottom) bottom = y + 4;
    }
    return { top, bottom };
  }

  draw(img: Raster, cx: number, cy: number, { on, tone, reach = 7, ambient = 1 }: DrawOptions) {
    const all = [...this.cells.values()].sort((a, b) => a.x + a.y + a.z - (b.x + b.y + b.z) || a.z - b.z);
    const lights = on ? all.filter((v) => v.glow && this.exposed(v)) : [];

    for (const v of all) {
      const top = !this.has(v.x, v.y, v.z + 1);
      const left = !this.has(v.x, v.y + 1, v.z);
      const right = !this.has(v.x + 1, v.y, v.z);
      if (!top && !left && !right) continue;

      const X = cx + (v.x - v.y) * 2 - 2;
      const Y = cy + (v.x + v.y) - v.z * 2;
      const grain = (0.9 + 0.2 * hash(v.x * 7 + v.z, v.y * 13 + v.z * 3, 5)) * ambient;

      let faces: [RGB, RGB, RGB];
      if (v.glow && on) {
        const c = v.glow === true ? tone : v.glow;
        faces = [mix(c, [255, 255, 255], 0.45), mix(c, [255, 255, 255], 0.12), [c[0] * 0.82, c[1] * 0.82, c[2] * 0.82]];
      } else {
        const c: RGB = v.glow ? [30, 30, 36] : v.color;
        const face = (k: number, dx: number, dy: number, dz: number): RGB => {
          let r = 0;
          let g = 0;
          let b = 0;
          for (const e of lights) {
            const ex = e.x - v.x;
            const ey = e.y - v.y;
            const ez = e.z - v.z;
            const d2 = ex * ex + ey * ey + ez * ez;
            if (d2 > reach * reach) continue;
            const d = Math.sqrt(d2) || 1;
            const facing = (ex * dx + ey * dy + ez * dz) / d;
            if (facing <= -0.15) continue;
            const amount = (facing + 0.25) * (1 - d / reach) ** 2 * 0.5;
            const lc = e.glow === true ? tone : (e.glow as RGB);
            r += lc[0] * amount;
            g += lc[1] * amount;
            b += lc[2] * amount;
          }
          const peak = Math.max(r, g, b);
          const limit = peak > 217 ? 217 / peak : 1;
          return [
            Math.min(255, c[0] * grain * k + r * limit * 0.75),
            Math.min(255, c[1] * grain * k + g * limit * 0.75),
            Math.min(255, c[2] * grain * k + b * limit * 0.75),
          ];
        };
        faces = [top ? face(1.35, 0, 0, 1) : c, left ? face(0.82, 0, 1, 0) : c, right ? face(0.55, 1, 0, 0) : c];
      }

      if (top) {
        img.set(X + 1, Y, faces[0]);
        img.set(X + 2, Y, faces[0]);
        for (let i = 0; i < 4; i++) img.set(X + i, Y + 1, faces[0]);
      }
      if (left) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) img.set(X + i, Y + 2 + j, faces[1]);
      if (right) for (let i = 2; i < 4; i++) for (let j = 0; j < 2; j++) img.set(X + i, Y + 2 + j, faces[2]);
    }
  }

  private exposed(v: Voxel) {
    return !this.has(v.x, v.y, v.z + 1) || !this.has(v.x, v.y + 1, v.z) || !this.has(v.x + 1, v.y, v.z);
  }
}
