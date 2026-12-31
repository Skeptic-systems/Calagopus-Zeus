import { hash, noise, type RGB } from './math.ts';
import { type Glow, Voxels } from './voxels.ts';

/** Muted materials. Scenes stay dark so that the light of a running server is what you notice. */
export const C = {
  stone: [62, 62, 74],
  slate: [46, 46, 56],
  dark: [36, 36, 45],
  black: [23, 23, 29],
  metal: [84, 86, 98],
  steel: [112, 116, 130],
  light: [150, 150, 162],
  white: [188, 188, 200],
  wood: [80, 62, 52],
  bark: [54, 42, 40],
  plank: [104, 80, 60],
  leaf: [50, 90, 58],
  pine: [36, 72, 60],
  grass: [56, 84, 58],
  dirt: [58, 48, 44],
  sand: [112, 98, 74],
  snow: [134, 140, 156],
  ice: [92, 126, 152],
  water: [34, 56, 92],
  brick: [100, 60, 54],
  rust: [112, 70, 52],
  red: [136, 50, 54],
  orange: [146, 86, 46],
  yellow: [150, 122, 54],
  green: [58, 112, 66],
  teal: [42, 104, 100],
  blue: [50, 76, 132],
  purple: [88, 66, 124],
  pink: [148, 84, 112],
  skin: [148, 112, 90],
  bone: [140, 134, 122],
} as const satisfies Record<string, RGB>;

/** Lamp colours for the few places that should not glow in the tone of the scene. */
export const L = {
  white: [226, 230, 240],
  warm: [247, 183, 51],
  fire: [255, 128, 48],
  red: [255, 77, 97],
  green: [95, 211, 107],
  cyan: [76, 201, 255],
  blue: [96, 130, 255],
  violet: [169, 139, 255],
  pink: [255, 120, 190],
} as const satisfies Record<string, RGB>;

const GROUNDS = {
  grass: [C.grass, C.dirt],
  field: [[70, 88, 54], C.dirt],
  jungle: [
    [40, 70, 54],
    [46, 46, 46],
  ],
  swamp: [
    [50, 62, 50],
    [42, 42, 40],
  ],
  sand: [C.sand, [84, 70, 58]],
  desert: [
    [118, 86, 62],
    [84, 60, 50],
  ],
  snow: [C.snow, [70, 76, 92]],
  ice: [C.ice, [58, 80, 108]],
  stone: [
    [58, 58, 68],
    [42, 42, 52],
  ],
  night: [
    [50, 48, 64],
    [40, 36, 52],
  ],
  ash: [
    [52, 48, 50],
    [40, 36, 40],
  ],
  lava: [
    [60, 44, 44],
    [48, 34, 36],
  ],
  concrete: [
    [78, 78, 86],
    [48, 48, 56],
  ],
  asphalt: [
    [44, 44, 52],
    [40, 38, 46],
  ],
  steel: [
    [70, 74, 86],
    [42, 44, 54],
  ],
  planks: [
    [92, 72, 58],
    [62, 50, 46],
  ],
  mars: [
    [116, 66, 52],
    [82, 48, 44],
  ],
  moon: [
    [104, 104, 114],
    [66, 66, 76],
  ],
  alien: [
    [62, 60, 92],
    [48, 42, 66],
  ],
  mud: [
    [74, 62, 50],
    [54, 44, 40],
  ],
} as const satisfies Record<string, readonly [RGB, RGB]>;

export type Ground = keyof typeof GROUNDS;

export interface LandOptions {
  /** Size along x, 26 by default. */
  n?: number;
  /** Size along y. */
  m?: number;
  depth?: number;
}

type Axis = 'x' | 'y';
type Palette = Record<string, RGB | [RGB, Glow]>;

/** Voxels plus a library of props. Scenes are written with this. */
export class Kit extends Voxels {
  private readonly seed: number;

  constructor(seed: number) {
    super();
    this.seed = seed;
  }

  rnd(a: number, b = 0) {
    return hash(a, b, this.seed);
  }

  // ---- primitives --------------------------------------------------------------------------

  box(x: number, y: number, z: number, w: number, d: number, h: number, c: RGB, e: Glow = false) {
    for (let i = 0; i < w; i++)
      for (let j = 0; j < d; j++) for (let k = 0; k < h; k++) this.put(x + i, y + j, z + k, c, e);
    return this;
  }

  /** Glowing box. */
  lit(x: number, y: number, z: number, w = 1, d = 1, h = 1, e: Glow = true) {
    return this.box(x, y, z, w, d, h, C.stone, e);
  }

  clear(x: number, y: number, z: number, w: number, d: number, h: number) {
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) for (let k = 0; k < h; k++) this.cut(x + i, y + j, z + k);
    return this;
  }

  /** Vertical cylinder around x/y. */
  cyl(x: number, y: number, z: number, r: number, h: number, c: RGB, e: Glow = false) {
    const n = Math.ceil(r);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) if (i * i + j * j <= r * r + 0.3) this.box(x + i, y + j, z, 1, 1, h, c, e);
    return this;
  }

  /** Hollow vertical cylinder. */
  tube(x: number, y: number, z: number, r: number, h: number, c: RGB, e: Glow = false) {
    const n = Math.ceil(r);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++) {
        const d = i * i + j * j;
        if (d <= r * r + 0.3 && d > (r - 1) * (r - 1) + 0.3) this.box(x + i, y + j, z, 1, 1, h, c, e);
      }
    return this;
  }

  cone(x: number, y: number, z: number, r: number, h: number, c: RGB, e: Glow = false) {
    for (let k = 0; k < h; k++) this.cyl(x, y, z + k, r * (1 - k / h), 1, c, e);
    return this;
  }

  /** Ellipsoid around a centre. */
  ball(x: number, y: number, z: number, r: number, c: RGB, e: Glow = false, rz = r) {
    const n = Math.ceil(r);
    const m = Math.ceil(rz);
    for (let i = -n; i <= n; i++)
      for (let j = -n; j <= n; j++)
        for (let k = -m; k <= m; k++)
          if ((i * i + j * j) / (r * r + 0.4) + (k * k) / (rz * rz + 0.4) <= 1) this.put(x + i, y + j, z + k, c, e);
    return this;
  }

  /** Half shell sitting on the ground. */
  dome(x: number, y: number, z: number, r: number, c: RGB, ribs: Glow = false) {
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++)
        for (let k = 0; k <= r; k++) {
          const d = i * i + j * j + k * k;
          if (d <= r * r + 1 && d > (r - 1.3) * (r - 1.3)) {
            const rib = ribs !== false && k % 3 === 2 && (i + j + 40) % 2 === 0;
            this.put(x + i, y + j, z + k, c, rib ? ribs : false);
          }
        }
    return this;
  }

  line(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: RGB, e: Glow = false) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), 1);
    for (let i = 0; i <= n; i++) {
      this.put(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, z0 + ((z1 - z0) * i) / n, c, e);
    }
    return this;
  }

  /** Upright ring in the x/z plane (faces the viewer's left). */
  ring(
    x: number,
    y: number,
    z: number,
    r: number,
    width: number,
    c: RGB,
    e: Glow = false,
    depth = 1,
    axis: Axis = 'x',
  ) {
    const n = Math.ceil(r);
    for (let i = -n; i <= n; i++)
      for (let k = -n; k <= n; k++) {
        const d = Math.hypot(i, k);
        if (d > r + 0.35 || d < r - width + 0.35) continue;
        for (let t = 0; t < depth; t++) {
          if (axis === 'x') this.put(x + i, y + t, z + k, c, e);
          else this.put(x + t, y + i, z + k, c, e);
        }
      }
    return this;
  }

  /**
   * Upright pixel art. Rows are listed top to bottom, a space is empty.
   * axis 'x' faces the lower left, 'y' faces the lower right. Both read left to right.
   */
  art(x: number, y: number, z: number, rows: string[], palette: Palette, depth = 1, axis: Axis = 'x') {
    rows.forEach((row, r) => {
      for (let i = 0; i < row.length; i++) {
        const entry = palette[row[i]];
        if (!entry) continue;
        const [color, glow] = Array.isArray(entry[0]) ? (entry as [RGB, Glow]) : [entry as RGB, false];
        const pz = z + rows.length - 1 - r;
        for (let t = 0; t < depth; t++) {
          if (axis === 'x') this.put(x + i, y - t, pz, color, glow);
          else this.put(x - t, y + row.length - 1 - i, pz, color, glow);
        }
      }
    });
    return this;
  }

  /** Flat pixel art on the ground. */
  floor(x: number, y: number, z: number, rows: string[], palette: Palette) {
    rows.forEach((row, r) => {
      for (let i = 0; i < row.length; i++) {
        const entry = palette[row[i]];
        if (!entry) continue;
        const [color, glow] = Array.isArray(entry[0]) ? (entry as [RGB, Glow]) : [entry as RGB, false];
        this.put(x + i, y + r, z, color, glow);
      }
    });
    return this;
  }

  // ---- ground ------------------------------------------------------------------------------

  land(kind: Ground, { n = 26, m = n, depth = 7 }: LandOptions = {}) {
    const [top, side] = GROUNDS[kind];
    for (let x = 0; x < n; x++)
      for (let y = 0; y < m; y++) {
        const dx = (x + 0.5) / n - 0.5;
        const dy = (y + 0.5) / m - 0.5;
        const q = (Math.abs(dx * 2) ** 4 + Math.abs(dy * 2) ** 4) ** 0.25;
        if (q > 0.94 + 0.2 * (noise(x * 0.4, y * 0.4, this.seed) - 0.5)) continue;
        const deep = Math.round((1 - q) * depth * 1.3 + noise(x * 0.35, y * 0.35, this.seed + 3) * 3) + 1;
        for (let k = 0; k < deep; k++) this.put(x, y, -1 - k, k === 0 ? top : side);
      }
    return this;
  }

  /** Machine deck: a thin square plate with seams, used by everything that is software. */
  deck(c: RGB = [50, 50, 60], n = 24) {
    const o = Math.floor((26 - n) / 2);
    this.box(o + 2, o + 2, -3, n - 4, n - 4, 1, C.black);
    this.box(o, o, -2, n, n, 2, c);
    for (let i = 5; i < n - 1; i += 6)
      for (let j = 0; j < n; j++) {
        this.put(o + i, o + j, -1, C.dark);
        this.put(o + j, o + i, -1, C.dark);
      }
    this.lit(o + 1, o + n - 1, -2, 2, 1, 1);
    this.lit(o + n - 1, o + 1, -2, 1, 2, 1);
    return this;
  }

  /** Slab of water with a few lighter waves. */
  sea(c: RGB = C.water) {
    for (let x = 0; x < 26; x++)
      for (let y = 0; y < 26; y++)
        if (((x - 12.5) / 13) ** 4 + ((y - 12.5) / 13) ** 4 < 1)
          this.box(x, y, -3, 1, 1, 2, hash(x, y, this.seed) > 0.9 ? [c[0] * 1.5, c[1] * 1.35, c[2] * 1.15] : c);
    return this;
  }

  /** Round patch in the ground, e.g. a pond or lava. */
  pool(x: number, y: number, r: number, c: RGB = C.water, e: Glow = false) {
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++)
        if (i * i + j * j <= r * r + 0.6 && this.has(x + i, y + j, -1)) this.put(x + i, y + j, -1, c, e);
    return this;
  }

  /** Raised hill. */
  hill(x: number, y: number, r: number, h: number, c: RGB, cap?: RGB) {
    for (let k = 0; k < h; k++) {
      const q = r * (1 - k / h) ** 0.75;
      const n = Math.ceil(q);
      for (let i = -n; i <= n; i++)
        for (let j = -n; j <= n; j++)
          if (i * i + j * j <= q * q + (hash(x + i, y + j, this.seed) - 0.4) * q * 1.6)
            this.put(x + i, y + j, k, cap && k > h * 0.62 ? cap : c);
    }
    return this;
  }

  /** Straight strip on the ground, for roads, rails and runways. */
  road(axis: Axis, at: number, width: number, c: RGB = C.dark, dashes: Glow = false) {
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < width; j++) {
        const x = axis === 'x' ? i : at + j;
        const y = axis === 'x' ? at + j : i;
        if (!this.has(x, y, -1)) continue;
        const middle = dashes !== false && j === width >> 1 && i % 5 < 2;
        this.put(x, y, -1, middle ? C.light : c, middle ? dashes : false);
      }
    return this;
  }

  // ---- nature ------------------------------------------------------------------------------

  tree(x: number, y: number, h = 5, r = 3, c: RGB = C.leaf, e: Glow = false, z = 0) {
    this.box(x, y, z, 1, 1, h, C.bark);
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++)
        for (let k = -r + 1; k <= r; k++)
          if (i * i + j * j + k * k * 1.2 <= r * r + 0.8 + hash(x + i, y + j + k * 5, 2) * 1.5)
            this.put(x + i, y + j, z + h + k, c, e);
    return this;
  }

  pine(x: number, y: number, h = 10, c: RGB = C.pine, z = 0) {
    this.box(x, y, z, 1, 1, 2, C.bark);
    for (let k = 0; k < h - 1; k++) {
      const r = ((h - 1 - k) / h) * 3.1 - (k % 3 === 2 ? 0.9 : 0);
      this.cyl(x, y, z + 2 + k, Math.max(0, r), 1, c);
    }
    return this;
  }

  palm(x: number, y: number, h = 8) {
    this.box(x, y, 0, 1, 1, h, C.wood);
    for (const [i, j] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      this.put(x + i, y + j, h, C.leaf);
      this.put(x + i * 2, y + j * 2, h, C.leaf);
      this.put(x + i * 3, y + j * 3, h - 1, C.leaf);
    }
    this.put(x, y, h, C.leaf);
    return this;
  }

  /** Bare trunk with a few branches. */
  dead(x: number, y: number, h = 7, c: RGB = C.bark) {
    this.box(x, y, 0, 1, 1, h, c);
    this.line(x, y, h - 3, x + 2, y, h - 1, c)
      .line(x, y, h - 2, x, y + 2, h, c)
      .line(x, y, h - 4, x - 2, y, h - 2, c);
    return this;
  }

  rock(x: number, y: number, r = 2, c: RGB = C.stone) {
    return this.ball(x, y, 0, r, c, false, r * 0.8);
  }

  crystal(x: number, y: number, h = 5, e: Glow = true, z = 0) {
    this.lit(x, y, z, 1, 1, h, e)
      .lit(x + 1, y, z, 1, 1, Math.ceil(h * 0.6), e)
      .lit(x, y + 1, z, 1, 1, Math.ceil(h * 0.45), e);
    return this;
  }

  mushroom(x: number, y: number, h = 5, r = 3, c: RGB = C.red, e: Glow = false) {
    this.box(x, y, 0, 1, 1, h, C.bone);
    this.cyl(x, y, h, r, 1, c, e).cyl(x, y, h + 1, r - 1, 1, c, e);
    return this;
  }

  // ---- buildings ---------------------------------------------------------------------------

  /** Gable house with a door and lit windows on both visible sides. */
  house(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    wall: RGB = C.wood,
    roof: RGB = C.slate,
    e: Glow = true,
  ) {
    this.box(x, y, z, w, d, h, wall);
    const half = Math.ceil(d / 2) + 1;
    for (let i = 0; i < half; i++) this.box(x - 1, y - 1 + i, z + h + i, w + 2, Math.max(1, d + 2 - 2 * i), 1, roof);
    const wz = z + Math.max(1, h >> 1);
    for (let i = 1; i < w - 1; i += 3) this.lit(x + i, y + d - 1, wz, Math.min(2, w - 1 - i), 1, h > 4 ? 2 : 1, e);
    this.lit(x + w - 1, y + (d >> 1), wz, 1, 1, h > 4 ? 2 : 1, e);
    return this;
  }

  /** Flat block with a grid of windows. */
  block(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    c: RGB = C.slate,
    e: Glow = true,
    density = 0.45,
  ) {
    this.box(x, y, z, w, d, h, c);
    for (let k = 2; k < h - 1; k += 2) {
      for (let i = 1; i < w - 1; i += 2)
        if (hash(x + i, z + k, 7) < density) this.lit(x + i, y + d - 1, z + k, 1, 1, 1, e);
      for (let j = 1; j < d - 1; j += 2)
        if (hash(y + j, z + k, 8) < density) this.lit(x + w - 1, y + j, z + k, 1, 1, 1, e);
    }
    return this;
  }

  /** Round tower with battlements or a pointed roof. */
  tower(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    c: RGB = C.stone,
    roof: RGB | null = null,
    e: Glow = true,
  ) {
    this.cyl(x, y, z, r, h, c);
    this.lit(x, y + Math.floor(r), z + h - 4, 1, 1, 2, e).lit(x + Math.floor(r), y, z + h - 4, 1, 1, 2, e);
    if (roof) this.cone(x, y, z + h, r + 1, r * 2 + 2, roof);
    else {
      this.cyl(x, y, z + h, r + 1, 1, c);
      const n = Math.ceil(r) + 1;
      for (let i = -n; i <= n; i++)
        for (let j = -n; j <= n; j++)
          if (Math.abs(Math.hypot(i, j) - n + 0.2) < 0.7 && (i + j + 40) % 2 === 0)
            this.put(x + i, y + j, z + h + 1, c);
    }
    return this;
  }

  /** Straight wall with battlements. */
  wall(x: number, y: number, z: number, w: number, d: number, h: number, c: RGB = C.stone) {
    this.box(x, y, z, w, d, h, c);
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) if ((i + j) % 2 === 0) this.put(x + i, y + j, z + h, c);
    return this;
  }

  /** Lattice mast. */
  mast(x: number, y: number, z: number, w: number, h: number, c: RGB = C.metal, top: Glow = true) {
    for (const [a, b] of [
      [0, 0],
      [w, 0],
      [0, w],
      [w, w],
    ])
      this.box(x + a, y + b, z, 1, 1, h, c);
    for (let k = 3; k < h; k += 4) this.box(x, y, z + k, w + 1, w + 1, 1, c);
    this.lit(x + (w >> 1), y + (w >> 1), z + h, 1, 1, 1, top);
    return this;
  }

  tent(x: number, y: number, w = 6, d = 6, c: RGB = C.green, e: Glow = true) {
    for (let i = 0; i <= d >> 1; i++) this.box(x, y + i, i, w, Math.max(1, d - 2 * i), 1, c);
    this.lit(x + w - 1, y + (d >> 1) - 1, 0, 1, 2, 2, e);
    return this;
  }

  fence(x: number, y: number, len: number, axis: Axis = 'x', c: RGB = C.wood, h = 2) {
    for (let i = 0; i < len; i++) {
      const px = axis === 'x' ? x + i : x;
      const py = axis === 'x' ? y : y + i;
      this.box(px, py, i % 3 === 0 ? 0 : h - 1, 1, 1, i % 3 === 0 ? h + 1 : 1, c);
    }
    return this;
  }

  lamp(x: number, y: number, h = 5, e: Glow = true, z = 0) {
    this.box(x, y, z, 1, 1, h, C.dark);
    return this.lit(x, y, z + h, 1, 1, 1, e);
  }

  fire(x: number, y: number, z = 0, e: Glow = L.fire) {
    this.box(x - 1, y, z, 3, 1, 1, C.bark).box(x, y - 1, z, 1, 3, 1, C.bark);
    return this.lit(x, y, z + 1, 1, 1, 3, e)
      .lit(x + 1, y, z + 1, 1, 1, 1, e)
      .lit(x, y + 1, z + 1, 1, 1, 2, e);
  }

  crate(x: number, y: number, z = 0, s = 3, c: RGB = C.plank) {
    this.box(x, y, z, s, s, s, c);
    this.box(x, y + s - 1, z, 1, 1, s, C.wood)
      .box(x + s - 1, y + s - 1, z, 1, 1, s, C.wood)
      .box(x + s - 1, y, z, 1, 1, s, C.wood);
    return this;
  }

  barrel(x: number, y: number, z = 0, c: RGB = C.red, h = 4) {
    this.cyl(x, y, z, 1, h, c);
    return this.cyl(x, y, z + (h >> 1), 1, 1, C.dark);
  }

  /** Flag on a pole. */
  flag(x: number, y: number, h = 9, c: RGB = C.red, e: Glow = true, z = 0) {
    this.box(x, y, z, 1, 1, h, C.light);
    return this.box(x + 1, y, z + h - 3, 4, 1, 3, c, e);
  }

  /** Upright doorway that is filled with light. */
  portal(x: number, y: number, z: number, w: number, h: number, frame: RGB, e: Glow = true, axis: Axis = 'x') {
    if (axis === 'x')
      this.box(x, y, z, w, 2, h, frame)
        .clear(x + 1, y + 1, z + 1, w - 2, 1, h - 2)
        .lit(x + 1, y, z + 1, w - 2, 1, h - 2, e);
    else
      this.box(x, y, z, 2, w, h, frame)
        .clear(x + 1, y + 1, z + 1, 1, w - 2, h - 2)
        .lit(x, y + 1, z + 1, 1, w - 2, h - 2, e);
    return this;
  }

  // ---- things ------------------------------------------------------------------------------

  /** Car, long side towards the lower left, front towards the lower right. */
  car(x: number, y: number, c: RGB = C.red, len = 10, z = 0) {
    this.box(x, y, z + 1, len, 5, 2, c);
    this.box(x + 2, y + 1, z + 3, len - 5, 3, 2, C.dark).box(x + 3, y + 1, z + 5, len - 7, 3, 1, c);
    for (const i of [1, len - 3]) this.box(x + i, y + 4, z, 2, 1, 2, C.black).box(x + i, y, z, 2, 1, 2, C.black);
    this.lit(x + len - 1, y, z + 2, 1, 1, 1, L.white).lit(x + len - 1, y + 4, z + 2, 1, 1, 1, L.white);
    return this.lit(x, y + 4, z + 2, 1, 1, 1);
  }

  truck(x: number, y: number, cab: RGB = C.blue, load: RGB = C.metal, len = 18) {
    this.box(x, y, 2, len - 6, 6, 7, load).box(x, y + 1, 1, len, 4, 1, C.dark);
    this.box(x + len - 5, y, 1, 5, 6, 7, cab)
      .box(x + len - 1, y + 1, 5, 1, 4, 2, C.dark)
      .box(x + len - 4, y + 5, 5, 2, 1, 2, C.dark);
    for (const i of [1, 4, len - 4]) this.box(x + i, y + 5, 0, 2, 1, 2, C.black);
    return this.lit(x + len - 1, y, 2, 1, 1, 1, L.white).lit(x + len - 1, y + 5, 2, 1, 1, 1, L.white);
  }

  tank(x: number, y: number, c: RGB = C.green) {
    this.box(x, y, 0, 13, 8, 2, C.dark)
      .box(x, y + 1, 2, 13, 6, 2, c)
      .box(x + 3, y + 2, 4, 6, 4, 3, c);
    this.box(x + 9, y + 3, 5, 8, 1, 1, C.metal);
    return this.lit(x + 12, y + 1, 2).lit(x + 12, y + 6, 2);
  }

  plane(x: number, y: number, z: number, c: RGB = C.metal, len = 16) {
    this.box(x, y, z, len, 3, 2, c)
      .box(x + len, y + 1, z, 2, 1, 1, c)
      .box(x + 6, y - 7, z, 4, 17, 1, c);
    this.box(x, y - 2, z + 1, 2, 7, 1, c).box(x, y + 1, z + 2, 3, 1, 3, c);
    this.box(x + len - 5, y, z + 2, 3, 3, 1, C.dark);
    return this.lit(x - 1, y, z, 1, 3, 1).lit(x + 9, y + 9, z);
  }

  heli(x: number, y: number, z: number, c: RGB = C.green) {
    this.box(x + 6, y, z, 7, 4, 4, c)
      .box(x + 11, y, z + 1, 3, 4, 2, C.dark)
      .box(x - 1, y + 1, z + 2, 7, 2, 1, c);
    this.box(x - 1, y + 1, z + 3, 2, 1, 3, c).box(x + 9, y + 1, z + 4, 1, 1, 1, C.dark);
    this.box(x + 2, y + 1, z + 5, 15, 1, 1, C.dark).box(x + 9, y - 6, z + 5, 1, 15, 1, C.dark);
    this.box(x + 6, y + 4, z - 1, 7, 1, 1, C.dark);
    return this.lit(x + 13, y + 1, z, 1, 2, 1, L.white).lit(x - 1, y + 2, z + 5);
  }

  /** Sailing ship on the water, bow towards the lower right. */
  ship(x: number, y: number, c: RGB = C.wood, sail: RGB = C.bone, len = 18) {
    for (let i = 0; i < len; i++) {
      const t = Math.min(i, len - 1 - i);
      const half = t === 0 ? 0 : t < 3 ? 1 : 2;
      this.box(x + i, y - half, -1, 1, half * 2 + 1, t < 3 ? 4 : 3, c);
    }
    this.box(x, y - 2, 2, 5, 5, 3, c)
      .lit(x + 1, y + 2, 3, 1, 1, 1)
      .lit(x + 3, y + 2, 3, 1, 1, 1);
    for (const [i, h] of [
      [7, 15],
      [13, 12],
    ]) {
      this.box(x + i, y, 2, 1, 1, h, C.bark);
      this.box(x + i, y - 4, 5, 1, 9, h - 7, sail);
    }
    return this.lit(x + len, y, 3);
  }

  rocket(x: number, y: number, z: number, h = 16, c: RGB = C.white, stripe: RGB = C.red) {
    this.cyl(x, y, z, 2, h, c)
      .cyl(x, y, z + (h >> 1), 2, 2, stripe)
      .cone(x, y, z + h, 2, 4, stripe);
    for (const [i, j] of [
      [3, 0],
      [-3, 0],
      [0, 3],
      [0, -3],
    ])
      this.box(x + i, y + j, z - 1, 1, 1, 5, stripe);
    return this.lit(x, y + 2, z + h - 3, 1, 1, 2).lit(x + 2, y, z + h - 3, 1, 1, 2);
  }

  /** Little person, 7 high. */
  person(x: number, y: number, c: RGB = C.blue, z = 0, head: RGB = C.skin) {
    this.box(x, y, z, 1, 1, 2, C.dark)
      .box(x + 2, y, z, 1, 1, 2, C.dark)
      .box(x, y, z + 2, 3, 1, 3, c);
    return this.box(x, y, z + 5, 2, 1, 2, head).box(x + 1, y, z + 5, 2, 1, 2, head);
  }

  /** Big blocky figure, about 17 high, facing the lower left. */
  figure(x: number, y: number, body: RGB, head: RGB, legs: RGB = C.dark, eyes: Glow = true, z = 0) {
    this.box(x + 1, y, z, 3, 3, 5, legs)
      .box(x + 5, y, z, 3, 3, 5, legs)
      .box(x + 1, y, z + 5, 7, 3, 6, body);
    this.box(x - 1, y, z + 5, 2, 3, 6, body).box(x + 8, y, z + 5, 2, 3, 6, body);
    this.box(x + 2, y - 1, z + 11, 5, 5, 5, head);
    return this.lit(x + 3, y + 3, z + 13, 1, 1, 1, eyes).lit(x + 5, y + 3, z + 13, 1, 1, 1, eyes);
  }

  robot(x: number, y: number, c: RGB = C.metal, z = 0, e: Glow = true) {
    this.box(x + 1, y + 1, z, 3, 4, 3, C.dark).box(x + 6, y + 1, z, 3, 4, 3, C.dark);
    this.box(x, y, z + 3, 10, 6, 7, c)
      .box(x - 1, y + 2, z + 5, 1, 2, 4, C.dark)
      .box(x + 10, y + 2, z + 5, 1, 2, 4, C.dark);
    this.box(x + 1, y, z + 11, 8, 6, 6, c).box(x + 4, y + 2, z + 10, 2, 2, 1, C.dark);
    this.box(x + 2, y + 5, z + 13, 6, 1, 3, C.black)
      .lit(x + 3, y + 5, z + 14, 1, 1, 1, e)
      .lit(x + 6, y + 5, z + 14, 1, 1, 1, e);
    this.lit(x + 9, y + 2, z + 14, 1, 2, 1, e);
    return this.box(x + 4, y + 2, z + 17, 1, 1, 2, C.dark).lit(x + 4, y + 2, z + 19, 1, 1, 1, e);
  }

  /** Server rack with rows of LEDs. */
  rack(x: number, y: number, h = 14, c: RGB = C.slate, w = 6, d = 6, e: Glow = true) {
    this.box(x, y, 0, w, d, h, c);
    for (let k = 1; k < h - 1; k += 2) {
      this.box(x + 1, y + d - 1, k, w - 2, 1, 1, C.black).box(x + w - 1, y + 1, k, 1, d - 2, 1, C.black);
      this.lit(x + 1 + Math.floor(this.rnd(k, x) * (w - 2)), y + d - 1, k, 1, 1, 1, e);
      if (this.rnd(k, y + 3) > 0.35) this.lit(x + w - 1, y + 1 + Math.floor(this.rnd(k, 9) * (d - 2)), k, 1, 1, 1, e);
    }
    return this;
  }

  /** Database drum with glowing seams. */
  drum(x: number, y: number, z: number, r: number, layers: number, c: RGB = C.metal, e: Glow = true, step = 5) {
    for (let i = 0; i < layers; i++) {
      this.cyl(x, y, z + i * step, r, step - 1, c);
      if (i < layers - 1) this.cyl(x, y, z + i * step + step - 1, r - 1, 1, C.dark, e);
    }
    return this;
  }

  /** Screen on a foot, facing the lower left. */
  screen(x: number, y: number, z: number, rows: string[], palette: Palette, c: RGB = C.dark) {
    const w = rows[0].length + 2;
    const h = rows.length + 2;
    this.box(x + (w >> 1) - 2, y - 3, z, 4, 4, 1, c).box(x + (w >> 1) - 1, y - 1, z + 1, 2, 1, 2, c);
    this.box(x, y - 1, z + 3, w, 2, h, c);
    return this.art(x + 1, y, z + 4, rows, { '.': C.black, ...palette });
  }

  gear(x: number, y: number, z: number, r: number, c: RGB = C.metal, depth = 2, hub: Glow = true) {
    this.ring(x, y, z, r, r - 1, c, false, depth);
    for (let a = 0; a < 8; a++) {
      const i = Math.round(Math.cos((a * Math.PI) / 4) * (r + 1));
      const k = Math.round(Math.sin((a * Math.PI) / 4) * (r + 1));
      this.box(x + i, y, z + k, 1, depth, 1, c);
    }
    return this.box(x, y, z, 1, depth, 1, c, hub);
  }

  speaker(x: number, y: number, h = 12, c: RGB = C.dark, e: Glow = true) {
    this.box(x, y, 0, 7, 6, h, c);
    this.ring(x + 3, y + 6, 3, 2, 1, C.metal, e).ring(x + 3, y + 6, h - 3, 1, 1, C.metal, e);
    return this;
  }

  /** Eighth note. */
  note(x: number, y: number, z: number, e: Glow = true) {
    return this.lit(x, y, z, 2, 1, 2, e)
      .lit(x + 2, y, z, 1, 1, 7, e)
      .lit(x + 3, y, z + 5, 2, 1, 2, e);
  }

  book(x: number, y: number, z: number, c: RGB = C.purple, w = 8, d = 10) {
    this.box(x, y, z, w, d, 1, c).box(x + 1, y, z + 1, w - 1, d - 1, 2, C.bone);
    return this.box(x, y, z + 3, w, d, 1, c).box(x, y, z, 1, d, 4, c);
  }

  skull(x: number, y: number, z: number, e: Glow = true, c: RGB = C.bone) {
    this.box(x, y, z + 3, 9, 8, 6, c)
      .box(x + 1, y + 1, z + 9, 7, 6, 1, c)
      .box(x + 2, y + 1, z, 6, 7, 3, c);
    this.lit(x + 1, y + 7, z + 5, 2, 1, 2, e)
      .lit(x + 6, y + 7, z + 5, 2, 1, 2, e)
      .lit(x + 8, y + 2, z + 5, 1, 2, 2, e);
    this.box(x + 4, y + 7, z + 3, 1, 1, 2, C.black);
    for (const i of [3, 5]) this.box(x + i, y + 8 - 1, z, 1, 1, 2, C.dark);
    return this;
  }

  /** Four-legged animal, head towards the lower right. */
  beast(x: number, y: number, z: number, c: RGB, len = 9, h = 4, e: Glow = true) {
    this.box(x, y, z + h, len, 4, 4, c);
    for (const i of [0, len - 2]) for (const j of [0, 3]) this.box(x + i, y + j, z, 2, 1, h, c);
    this.box(x + len, y, z + h + 2, 4, 4, 4, c).box(x + len + 4, y + 1, z + h + 2, 2, 2, 2, c);
    this.lit(x + len + 2, y + 3, z + h + 4, 1, 1, 1, e);
    return this.box(x - 2, y + 1, z + h + 3, 2, 1, 1, c);
  }
}
