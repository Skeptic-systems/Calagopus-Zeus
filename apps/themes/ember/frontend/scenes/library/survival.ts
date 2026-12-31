import { C, type Kit, L } from '../kit.ts';
import { fbm, noise, type RGB } from '../math.ts';
import { type Scene, scene } from '../types.ts';

const longhouse = (k: Kit, x: number, y: number, z = 0) => {
  k.box(x, y, z, 13, 8, 4, C.wood);
  for (let i = 0; i < 6; i++) k.box(x - 1, y - 1 + i, z + 4 + i, 15, Math.max(1, 10 - 2 * i), 1, C.slate);
  k.lit(x + 13, y + 3, z, 1, 2, 3);
  for (let i = 0; i < 4; i++) k.lit(x + 1 + i * 3, y + 8, z + 1, 1, 1, 2);
  k.box(x - 2, y + 3, z + 10, 1, 2, 3, C.wood).box(x + 14, y + 3, z + 10, 1, 2, 3, C.wood);
};

const drakkar = (k: Kit, x: number, y: number, sail: RGB = C.bone) => {
  for (let i = 0; i < 12; i++) {
    const w = i === 0 || i === 11 ? 1 : 3;
    k.box(x + i, y + (3 - w) / 2, -1, 1, w, i < 2 || i > 9 ? 4 : 1, C.wood);
  }
  k.box(x + 6, y + 1, 0, 1, 1, 8, C.wood).box(x + 6, y - 1, 4, 1, 5, 4, sail);
};

const obelisk = (k: Kit, x: number, y: number, h: number, w = 3) => {
  k.box(x - 1, y - 1, 0, w + 2, w + 2, 2, C.slate);
  for (let z = 0; z < h; z++) {
    const s = z < h * 0.4 ? w : z < h * 0.8 ? w - 1 : w - 2;
    k.box(x, y, 2 + z, s, s, 1, C.dark, z % 5 === 4);
  }
  k.lit(x, y, h + 2);
};

const ruin = (k: Kit, x: number, y: number, w: number, d: number, h: number, c: RGB = C.stone) => {
  for (let i = 0; i < w; i++)
    for (let j = 0; j < d; j++)
      if (i === 0 || j === 0 || i === w - 1 || j === d - 1)
        k.box(x + i, y + j, 0, 1, 1, Math.max(1, Math.round(h * (0.35 + noise(i * 0.5 + x, j * 0.5 + y, 6)))), c);
};

const dino = (k: Kit, x: number, y: number, c: RGB = C.green) => {
  k.box(x + 3, y + 1, 0, 2, 2, 6, c)
    .box(x + 3, y + 5, 0, 2, 2, 6, c)
    .box(x + 2, y + 1, 6, 8, 6, 6, c);
  k.box(x - 3, y + 2, 8, 5, 4, 3, c)
    .box(x - 7, y + 3, 9, 4, 2, 2, c)
    .box(x + 8, y + 2, 11, 3, 4, 5, c);
  k.box(x + 9, y + 1, 15, 8, 6, 3, c)
    .box(x + 9, y + 1, 12, 7, 5, 2, c)
    .box(x + 11, y + 2, 14, 5, 4, 1, C.black);
  for (let i = 0; i < 6; i += 2) k.put(x + 11 + i, y + 6, 14, C.white);
  k.lit(x + 12, y + 6, 17, 1, 1, 1)
    .box(x + 10, y + 7, 8, 2, 1, 1, c)
    .box(x + 10, y + 1, 8, 2, 1, 1, c);
};

const zombies = (k: Kit, spots: [number, number][], c: RGB = C.green) => {
  for (const [x, y] of spots)
    k.person(x, y, C.dark, 0, c)
      .box(x, y + 1, 4, 1, 2, 1, c)
      .box(x + 2, y + 1, 4, 1, 2, 1, c);
};

const rustDome = (k: Kit) => {
  k.dome(9, 10, 0, 8, C.rust, true).box(9, 17, 0, 3, 2, 4, C.dark).lit(9, 18, 0, 3, 1, 3);
};

const temple = (k: Kit, x: number, y: number, w = 14, d = 10, c: RGB = C.light) => {
  k.box(x, y, 0, w, d, 2, c);
  for (let i = 0; i < w; i += 3) k.box(x + i, y + d - 1, 2, 1, 1, 7, c);
  for (let j = 0; j < d; j += 3) k.box(x + w - 1, y + j, 2, 1, 1, 7, c);
  k.box(x + 2, y + 2, 2, w - 4, d - 4, 7, C.stone)
    .lit(x + (w >> 1) - 1, y + d - 3, 2, 2, 1, 5)
    .box(x, y, 9, w, d, 1, c);
  for (let i = 0; i <= d >> 1; i++) k.box(x, y + i, 10 + i, w, Math.max(1, d - 2 * i), 1, c);
};

export const survival: Scene[] = [
  scene('ark', 'ARK: Survival Evolved', '#2FD6B4', 'beam', ['Ark: Survival Evolved', 'ARK'], (k) => {
    k.land('jungle');
    obelisk(k, 12, 12, 20);
    k.tree(5, 6, 6, 3, C.pine)
      .tree(20, 5, 7, 3, C.pine)
      .tree(6, 19, 5, 3, C.pine)
      .tree(20, 19, 3, 2, C.pine)
      .box(15, 20, 0, 3, 2, 2, C.slate);
  }),
  scene('ark-ascended', 'ARK: Survival Ascended', '#4CF0FF', 'beam', ['ARK: Survival Ascended'], (k) => {
    k.land('jungle');
    dino(k, 9, 13, C.teal);
    obelisk(k, 5, 4, 19);
    k.palm(19, 5, 8).palm(3, 17, 6);
  }),
  scene('7-days', '7 Days to Die', '#FF3B3B', 'moon', ['7 Days To Die'], (k) => {
    k.land('ash').road('x', 18, 5, C.dark, L.warm);
    k.block(4, 4, 0, 8, 8, 12, C.brick).clear(9, 9, 7, 3, 3, 5).box(15, 5, 0, 7, 7, 5, C.wood);
    k.art(15, 12, 1, ['#####', '...##', '..##.', '.##..', '.##..'], { '#': [C.red, true] });
    zombies(k, [
      [6, 15],
      [13, 17],
      [20, 15],
    ]);
  }),
  scene('abiotic-factor', 'Abiotic Factor', '#7DFFB0', 'rings', ['Abiotic Factor'], (k) => {
    k.land('concrete').box(3, 3, 0, 20, 2, 10, C.steel).box(3, 3, 0, 2, 20, 10, C.steel);
    k.portal(8, 5, 0, 9, 10, C.metal)
      .cyl(18, 9, 0, 1, 7, C.steel)
      .box(6, 14, 0, 3, 6, 3, C.metal)
      .lit(6, 19, 1, 3, 1, 1)
      .lit(7, 15, 3, 1, 3, 1);
    k.person(14, 18, C.white).box(20, 15, 0, 3, 5, 4, C.orange).lit(5, 9, 5, 1, 4, 2, L.cyan);
  }),
  scene('aloft', 'Aloft', '#8FD8FF', 'fog', ['Aloft'], (k) => {
    k.land('grass', { n: 19 }).house(5, 4, 0, 7, 6, 4).box(9, 9, 0, 1, 1, 17, C.wood);
    k.box(9, 3, 9, 1, 13, 8, C.bone).tree(3, 14, 3, 2).box(19, 7, -2, 6, 1, 1, C.wood).box(22, 3, -2, 1, 9, 5, C.bone);
    k.lit(14, 14, 0, 1, 1, 2)
      .box(16, 18, 6, 5, 5, 1, C.grass)
      .box(17, 19, 4, 3, 3, 2, C.dirt)
      .tree(18, 20, 2, 1, C.leaf, false, 7);
  }),
  scene('aska', 'ASKA', '#7FC4FF', 'aurora', ['Aska'], (k) => {
    k.land('snow');
    k.box(4, 5, 0, 11, 7, 3, C.wood);
    for (let i = 0; i < 5; i++) k.box(3, 4 + i, 3 + i, 13, Math.max(1, 9 - 2 * i), 1, C.pine);
    k.lit(14, 7, 0, 1, 2, 2)
      .box(19, 4, 0, 2, 2, 13, C.wood)
      .box(17, 5, 9, 6, 1, 2, C.wood)
      .lit(18, 6, 11, 4, 1, 1)
      .fire(18, 17)
      .person(14, 18, C.red)
      .person(21, 14, C.blue)
      .pine(4, 19, 9);
  }),
  scene('citadel', 'Citadel: Forged with Fire', '#FF7A3D', 'embers', ['Citadel: Forged with Fire'], (k) => {
    k.land('stone')
      .tower(6, 6, 0, 3, 15, C.stone, C.red)
      .tower(19, 6, 0, 3, 12, C.stone, C.red)
      .tower(6, 19, 0, 3, 10, C.stone, C.red);
    k.box(8, 8, 0, 11, 9, 9, C.slate)
      .lit(11, 16, 0, 4, 1, 5)
      .lit(18, 11, 3, 1, 3, 3)
      .fire(18, 20)
      .cyl(12, 12, 9, 2, 5, C.stone, true);
  }),
  scene('conan', 'Conan Exiles', '#F2A03D', 'sun', ['Conan Exiles'], (k) => {
    k.land('desert');
    for (let i = 0; i < 5; i++) k.box(4 + i * 2, 3 + i * 2, i * 3, 17 - i * 4, 15 - i * 3, 3, C.sand);
    k.box(11, 12, 15, 3, 2, 4, C.sand).lit(12, 14, 0, 2, 4, 6);
    k.line(4, 22, 0, 4, 20, 9, C.wood)
      .line(4, 21, 6, 8, 21, 6, C.wood)
      .person(20, 20, C.brick)
      .lamp(9, 20, 3)
      .lamp(17, 20, 3);
  }),
  scene('conan-enhanced', 'Conan Exiles Enhanced', '#FF6A3D', 'storm', ['Conan Exiles Enhanced'], (k) => {
    k.land('desert').cyl(12, 11, 0, 7, 3, C.brick).skull(8, 8, 3, true, C.bone);
    k.box(3, 4, 0, 2, 2, 13, C.brick).lit(3, 4, 13, 2, 2, 2).box(20, 4, 0, 2, 2, 13, C.brick).lit(20, 4, 13, 2, 2, 2);
    k.art(5, 22, 0, ['.#.', '.#.', '.#.', '.#.', '.#.', '###', '.w.'], { '#': C.steel, w: C.wood }).lit(
      12,
      19,
      0,
      4,
      2,
      1,
    );
  }),
  scene('core-keeper', 'Core Keeper', '#F7B733', 'rays', ['Core Keeper'], (k) => {
    k.land('night');
    for (let i = 0; i < 26; i++)
      for (let j = 0; j < 26; j++) {
        const e = Math.max(Math.abs(i - 12.5), Math.abs(j - 12.5));
        if (e > 9 && e < 11.8 && (i < 8 || j < 8))
          k.box(i, j, 0, 1, 1, 3 + Math.round(noise(i * 0.5, j * 0.5, 8) * 9), [52, 46, 62]);
      }
    k.box(8, 8, 0, 10, 10, 1, C.slate).box(9, 9, 1, 8, 8, 1, [56, 52, 66]);
    for (let z = 0; z < 13; z++) {
      const r = z < 5 ? 1 + z * 0.6 : 4 - (z - 5) * 0.5;
      for (let i = -4; i <= 4; i++)
        for (let j = -4; j <= 4; j++) if (Math.abs(i) + Math.abs(j) <= r) k.lit(13 + i, 13 + j, 3 + z);
    }
    k.box(4, 20, 0, 2, 2, 2, C.slate).crystal(20, 19, 2).lit(6, 17, 0);
  }),
  scene('craftopia', 'Craftopia', '#7CE0A0', 'glow', ['Craftopia'], (k) => {
    k.land('grass').house(3, 4, 0, 7, 6, 4, C.plank, C.red).box(12, 5, 0, 5, 5, 3, C.metal).lit(13, 9, 1, 3, 1, 1);
    for (let i = 0; i < 18; i++) k.box(4 + i, 14, 1, 1, 2, 1, C.slate, i % 4 === 0);
    k.beast(4, 18, 0, C.white, 5, 2)
      .tree(21, 5, 5, 3, C.pink)
      .ring(20, 20, 4, 3, 1, C.steel, true)
      .crate(9, 13, 2, 2)
      .crate(15, 13, 2, 2);
  }),
  scene('cryofall', 'CryoFall', '#7FE8FF', 'snow', ['CryoFall'], (k) => {
    k.land('ice')
      .line(5, 4, 12, 13, 12, 3, C.steel)
      .box(4, 6, 2, 13, 7, 6, C.steel)
      .box(17, 7, 3, 3, 5, 4, C.dark)
      .lit(17, 11, 5, 3, 1, 1);
    k.box(3, 5, 7, 3, 9, 2, C.orange)
      .lit(6, 12, 4, 8, 1, 1)
      .lit(3, 8, 3, 1, 3, 3)
      .box(8, 18, 0, 5, 4, 3, C.teal)
      .lit(9, 21, 1, 3, 1, 1)
      .pine(21, 18, 8, C.snow);
  }),
  scene('dont-starve', "Don't Starve Together", '#F0D9A0', 'moon', ["Don't Starve Together", "Don't Starve"], (k) => {
    k.land('ash').fire(12, 14).lit(11, 13, 1, 3, 3, 1, L.fire);
    k.dead(5, 6, 13, C.black).dead(20, 5, 11, C.black).dead(4, 17, 7, C.black).tent(14, 4, 5, 6, C.wood, false);
    k.person(17, 15, C.dark, 0, C.bone)
      .box(17, 15, 7, 3, 1, 2, C.black)
      .box(7, 18, 0, 3, 3, 2, C.stone)
      .line(9, 20, 2, 9, 20, 6, C.wood)
      .lit(6, 6, 4, 1, 1, 1, L.white)
      .lit(5, 7, 4, 1, 1, 1, L.white);
  }),
  scene('dead-matter', 'Dead Matter', '#C9D36A', 'fog', ['Dead Matter'], (k) => {
    k.land('mud').road('y', 14, 6, C.dark, L.warm).house(3, 5, 0, 8, 8, 6, C.steel, C.dark, L.warm);
    k.car(13, 6, C.rust, 9).pine(22, 4, 10).pine(4, 19, 8);
    zombies(k, [
      [9, 17],
      [16, 19],
    ]);
  }),
  scene('dayz', 'DayZ', '#B7C48A', 'fog', ['DayZ'], (k) => {
    k.land('field').block(4, 4, 0, 7, 9, 13, C.stone, true, 0.15).heli(9, 17, 1, C.green);
    k.clear(19, 0, 0, 1, 26, 12).pine(18, 5, 11).pine(22, 8, 9).pine(14, 8, 8).person(6, 20, C.green).lit(6, 21, 4);
  }),
  scene('eco', 'Eco', '#6BE07A', 'glow', ['Eco', 'ECO'], (k) => {
    k.land('grass').pool(18, 18, 4).house(3, 4, 0, 7, 6, 4, C.plank, C.leaf);
    k.box(15, 6, 0, 1, 1, 15, C.white)
      .line(15, 7, 14, 21, 7, 11, C.white)
      .line(15, 7, 14, 10, 7, 11, C.white)
      .line(15, 7, 14, 15, 7, 20, C.white)
      .lit(15, 7, 14);
    k.box(5, 15, 0, 6, 1, 1, C.dirt).tree(21, 9, 4, 2);
    for (let i = 0; i < 3; i++)
      k.box(4, 14 + i * 3, 0, 7, 1, 1, C.wood).box(4, 14 + i * 3, 1, 7, 1, 1, C.green, i === 1);
  }),
  scene('enshrouded', 'Enshrouded', '#A98BFF', 'fog', ['Enshrouded'], (k) => {
    k.land('night');
    for (let z = 0; z < 19; z++)
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 8; j++) {
          const e = (i - 3.5) ** 2 + (j - 3.5) ** 2;
          if (e < 15 && e > 6 && z < 12 + noise(i * 0.6, j * 0.6, 4) * 10) k.put(5 + i, 6 + j, z, [62, 58, 78]);
        }
    k.lit(8, 13, 3, 2, 1, 4).lit(12, 9, 8, 1, 2, 3).lit(8, 13, 10, 1, 1, 3);
    k.box(16, 8, 0, 2, 2, 8, [58, 54, 72]).box(16, 14, 0, 2, 2, 8, [58, 54, 72]).box(16, 8, 8, 2, 8, 2, [62, 58, 78]);
    k.box(20, 20, 0, 3, 3, 1, C.slate).lit(21, 21, 1, 1, 1, 2).box(8, 20, 0, 2, 2, 3, [58, 54, 72]);
  }),
  scene('frozen-flame', 'Frozen Flame', '#5FB8FF', 'embers', ['Frozen Flame'], (k) => {
    k.land('ice').cyl(12, 12, 0, 6, 2, C.stone).cyl(12, 12, 2, 4, 2, C.slate);
    for (let z = 0; z < 14; z++)
      k.cyl(
        12 + Math.sin(z / 2),
        12,
        4 + z,
        Math.max(0, 3.4 - Math.abs(z - 3) * 0.32),
        1,
        C.ice,
        z % 5 === 4 ? L.white : true,
      );
    for (const [x, y] of [
      [4, 6],
      [20, 5],
      [5, 20],
      [20, 19],
    ])
      k.box(x, y, 0, 2, 2, 5, C.snow).box(x, y, 5, 1, 1, 3, C.snow);
  }),
  scene('humanitz', 'HumanitZ', '#FF6B5E', 'rain', ['HumanitZ'], (k) => {
    k.land('asphalt')
      .wall(3, 3, 0, 19, 2, 4, C.metal)
      .wall(3, 5, 0, 2, 15, 4, C.metal)
      .box(9, 7, 0, 9, 7, 5, C.orange)
      .lit(10, 13, 2, 3, 1, 2, L.warm)
      .lit(15, 13, 2, 2, 1, 2, L.warm)
      .box(8, 6, 5, 11, 9, 1, C.dark);
    k.mast(18, 5, 0, 3, 13, C.wood).lit(17, 8, 13, 5, 1, 1);
    zombies(k, [
      [7, 20],
      [14, 19],
      [20, 18],
    ]);
  }),
  scene('hurtworld', 'Hurtworld', '#FFB65C', 'sun', ['Hurtworld'], (k) => {
    k.land('desert')
      .hill(6, 7, 6, 11, C.dirt)
      .car(9, 13, C.orange, 11, 1)
      .box(12, 13, 5, 1, 1, 4, C.dark)
      .lit(12, 13, 9);
    k.cyl(12, 13, 0, 1, 1, C.black)
      .tent(15, 3, 7, 6, C.brick)
      .box(4, 19, 0, 1, 1, 5, C.green)
      .box(3, 19, 3, 3, 1, 1, C.green);
  }),
  scene('hytale', 'Hytale', '#4FB6FF', 'glow', ['Hytale'], (k) => {
    k.land('grass')
      .cyl(9, 9, 0, 3, 13, C.wood)
      .ball(9, 9, 17, 6, C.leaf, false, 4)
      .box(8, 12, 0, 3, 1, 5, C.black)
      .lit(9, 12, 1, 1, 1, 3, L.warm)
      .lit(12, 8, 7, 1, 2, 2, L.warm);
    k.box(16, 6, 0, 2, 2, 11, C.stone)
      .box(21, 6, 0, 2, 2, 11, C.stone)
      .box(16, 6, 11, 7, 2, 2, C.stone)
      .lit(18, 6, 0, 3, 1, 11);
    k.pool(18, 18, 3, C.water, true)
      .mushroom(5, 19, 3, 2, C.orange, L.warm)
      .box(12, 19, 0, 2, 2, 2, C.leaf)
      .lit(12, 21, 1)
      .lit(13, 21, 1);
  }),
  scene('icarus', 'Icarus', '#FF9A4C', 'storm', ['Icarus-Dedicated', 'Icarus'], (k) => {
    k.land('mud').cyl(9, 9, 3, 4, 7, C.white).cone(9, 9, 10, 4, 5, C.orange).lit(8, 13, 6, 3, 1, 2, L.cyan);
    for (const [x, y] of [
      [4, 9],
      [14, 9],
      [9, 14],
      [9, 4],
    ])
      k.line(9, 9, 5, x, y, 0, C.metal);
    k.lit(8, 8, 1, 3, 3, 2)
      .pine(20, 5, 12)
      .pine(21, 11, 9)
      .pine(4, 20, 8)
      .box(16, 17, 0, 5, 4, 4, C.wood)
      .lit(18, 20, 1, 1, 1, 2);
  }),
  scene('longvinter', 'Longvinter', '#9FD3FF', 'snow', ['Longvinter'], (k) => {
    k.sea([40, 74, 104]).box(3, 3, -1, 16, 14, 1, C.snow).house(5, 5, 0, 8, 6, 4, C.red, C.white, L.warm);
    k.box(12, 17, -1, 2, 7, 1, C.plank)
      .person(12, 21, C.yellow)
      .line(13, 22, 4, 18, 23, 7, C.wood)
      .line(18, 23, 7, 18, 23, 0, C.light)
      .pine(16, 6, 9, [90, 116, 120])
      .box(4, 14, 0, 2, 2, 1, C.stone)
      .lit(18, 23, -1);
  }),
  scene('moria', 'Return to Moria', '#5FA8FF', 'fog', ['The Lord of the Rings: Return to Moria'], (k) => {
    k.land('stone').box(3, 3, 0, 20, 6, 20, C.slate);
    k.clear(8, 8, 0, 9, 1, 14).box(8, 7, 0, 9, 1, 14, C.dark);
    k.art(
      8,
      8,
      0,
      [
        '..#####..',
        '.#.....#.',
        '#..#.#..#',
        '#...#...#',
        '#..###..#',
        '#.#.#.#.#',
        '#...#...#',
        '#..#.#..#',
        '#.#...#.#',
        '#...#...#',
        '#...#...#',
        '#...#...#',
        '#...#...#',
      ],
      { '#': [C.steel, true] },
    );
    k.box(4, 9, 0, 2, 2, 17, C.stone)
      .box(19, 9, 0, 2, 2, 17, C.stone)
      .pool(12, 19, 4, [24, 36, 58])
      .person(18, 16, C.brick)
      .lamp(5, 17, 4, L.warm);
  }),
  scene('medieval-engineers', 'Medieval Engineers', '#D9B06A', 'glow', ['Medieval Engineers'], (k) => {
    k.land('field').wall(3, 3, 0, 9, 3, 9, C.stone).tower(5, 13, 0, 3, 11, C.stone);
    k.box(12, 12, 1, 10, 6, 2, C.wood)
      .line(14, 14, 3, 17, 14, 11, C.wood)
      .line(20, 14, 3, 17, 14, 11, C.wood)
      .line(10, 14, 16, 22, 14, 7, C.plank)
      .box(21, 13, 3, 3, 3, 4, C.stone);
    k.lit(10, 14, 15, 2, 1, 2).cyl(13, 18, 1, 1, 1, C.dark).cyl(20, 18, 1, 1, 1, C.dark);
  }),
  scene('myth-of-empires', 'Myth of Empires', '#FF5A4C', 'halo', ['Myth of Empires'], (k) => {
    k.land('field').box(4, 5, 0, 16, 11, 5, C.stone).box(8, 15, 0, 5, 1, 5, C.black, true);
    for (const [z, s] of [
      [5, 0],
      [11, 3],
    ]) {
      k.box(5 + s, 6 + s, z, 14 - s * 2, 9 - s * 2, 4, C.red)
        .box(3 + s, 4 + s, z + 4, 18 - s * 2, 13 - s * 2, 1, C.dark)
        .box(4 + s, 5 + s, z + 5, 16 - s * 2, 11 - s * 2, 1, C.slate);
      k.lit(7 + s, 14 - s, z + 1, 10 - s * 2, 1, 2);
    }
    k.flag(3, 21, 8, C.red).flag(18, 21, 8, C.red);
  }),
  scene('necesse', 'Necesse', '#8BD35F', 'glow', ['Necesse'], (k) => {
    k.land('grass')
      .house(4, 4, 0, 6, 6, 3, C.plank, C.brick)
      .house(15, 4, 0, 6, 6, 3, C.plank, C.blue)
      .box(4, 13, 0, 7, 7, 1, C.dirt);
    for (let i = 0; i < 4; i++) k.box(5 + i * 2, 13, 1, 1, 7, 1, C.green, i % 2 === 0);
    k.clear(16, 14, -5, 6, 6, 5)
      .box(16, 14, -6, 6, 6, 1, C.black)
      .box(15, 13, 0, 8, 1, 2, C.stone)
      .box(15, 13, 0, 1, 8, 2, C.stone)
      .lit(17, 15, -5, 4, 4, 1)
      .person(12, 11, C.blue);
  }),
  scene('night-of-the-dead', 'Night of the Dead', '#A8E05F', 'moon', ['Night Of The Dead'], (k) => {
    k.land('night').wall(3, 9, 0, 13, 2, 6, C.wood).tower(5, 5, 0, 2, 11, C.wood);
    for (let i = 0; i < 6; i++) k.line(4 + i * 2, 12, 0, 4 + i * 2, 15, 3, C.bone);
    k.box(18, 7, 0, 1, 1, 8, C.dark).lit(17, 8, 8, 3, 1, 2);
    zombies(k, [
      [5, 19],
      [11, 20],
      [17, 17],
      [20, 12],
    ]);
  }),
  scene('nightingale', 'Nightingale', '#8FE8D0', 'moon', ['Nightingale'], (k) => {
    k.land('grass').ring(10, 8, 9, 9, 2, C.stone, false, 3).cyl(10, 9, 0, 1, 1, C.stone);
    for (let i = -6; i <= 6; i++) for (let z = -6; z <= 6; z++) if (i * i + z * z < 46) k.lit(10 + i, 9, 9 + z);
    k.box(3, 8, 0, 15, 4, 2, C.slate)
      .lamp(20, 14, 7, L.warm)
      .person(16, 18, C.purple)
      .box(15, 18, 7, 5, 1, 1, C.black)
      .tree(4, 19, 4, 3, C.teal);
  }),
  scene('no-one-survived', 'No One Survived', '#E05A5A', 'fog', ['No One Survived'], (k) => {
    k.land('ash');
    ruin(k, 3, 3, 11, 11, 13, C.brick);
    k.block(16, 4, 0, 6, 6, 16, C.slate, true, 0.12).clear(16, 8, 12, 4, 2, 4).car(12, 16, C.dark, 9).skull(3, 17, 0);
  }),
  scene('palworld', 'Palworld', '#4CC9FF', 'halo', ['Palworld', 'Palworld Proton'], (k) => {
    k.land('grass').box(12, 11, 0, 3, 3, 11, C.bark).box(11, 12, 0, 5, 1, 2, C.bark).box(13, 10, 0, 1, 5, 3, C.bark);
    for (let i = -8; i <= 8; i++)
      for (let j = -8; j <= 8; j++)
        for (let z = -3; z <= 5; z++)
          if ((i * i + j * j) / 58 + (z * z) / 22 <= 1 + noise(i * 1.7 + 20, j * 1.7 + z + 20, 4) * 0.15)
            k.put(13 + i, 12 + j, 14 + z, [54, 86, 96], noise(i * 3.1 + 40, j * 3.3 + z * 2.7 + 40, 9) > 0.74);
    k.house(3, 18, 0, 5, 4, 3).ball(20, 20, 2, 2, C.white).box(18, 18, 2, 5, 5, 1, C.blue).lit(20, 22, 2);
  }),
  scene('path-of-titans', 'Path of Titans', '#E8B45A', 'sun', ['Path Of Titans'], (k) => {
    k.land('field').box(6, 9, 6, 11, 6, 6, C.brick);
    for (const [x, y] of [
      [7, 9],
      [14, 9],
      [7, 13],
      [14, 13],
    ])
      k.box(x, y, 0, 2, 2, 6, C.brick);
    for (let i = 0; i < 9; i++) k.box(17 + (i >> 1), 11, 9 + i, 2, 2, 2, C.brick);
    k.box(21, 10, 17, 4, 3, 3, C.brick)
      .lit(23, 12, 18)
      .box(2, 11, 8, 4, 2, 2, C.brick)
      .box(-1, 11, 6, 3, 2, 2, C.brick)
      .pool(12, 21, 3)
      .palm(4, 4, 8)
      .palm(21, 4, 7);
  }),
  scene('pixark', 'PixARK', '#9BE85A', 'beam', ['PixARK'], (k) => {
    k.box(1, 1, -1, 24, 24, 1, C.grass).box(1, 1, -4, 24, 24, 3, C.dirt).box(4, 4, 0, 5, 5, 4, C.grass);
    dino(k, 9, 12, C.orange);
    k.box(18, 4, 0, 3, 3, 3, C.slate)
      .lit(18, 4, 3, 3, 3, 12)
      .box(4, 18, 0, 1, 1, 3, C.bark)
      .box(3, 17, 3, 3, 3, 3, C.leaf);
  }),
  scene('plains-of-pain', 'Plains of Pain', '#E0A25A', 'fog', ['Plains of Pain'], (k) => {
    k.land('desert')
      .box(5, 7, 1, 13, 6, 6, C.rust)
      .box(6, 6, 7, 11, 8, 1, C.metal)
      .cyl(7, 13, 0, 1, 2, C.black)
      .cyl(15, 13, 0, 1, 2, C.black)
      .lit(8, 12, 3, 2, 1, 2)
      .lit(12, 12, 3, 2, 1, 2)
      .lit(17, 9, 3, 1, 2, 2);
    k.box(20, 4, 0, 1, 1, 14, C.wood)
      .box(18, 4, 11, 5, 1, 1, C.wood)
      .skull(3, 17, 0, false)
      .dead(20, 19, 7)
      .box(8, 8, 8, 1, 1, 5, C.dark);
  }),
  scene('portal-knights', 'Portal Knights', '#6FA0FF', 'rings', ['Portal Knights'], (k) => {
    k.land('grass', { n: 19 }).box(4, 4, 0, 11, 4, 1, C.stone).portal(5, 5, 1, 9, 13, C.blue);
    k.figure(6, 12, C.steel, C.metal, C.dark, L.white, -1)
      .box(20, 16, 3, 5, 5, 1, C.sand)
      .box(21, 17, 1, 3, 3, 2, C.dirt)
      .box(20, 4, 7, 5, 5, 1, C.snow)
      .box(21, 5, 5, 3, 3, 2, C.stone)
      .lit(22, 18, 4, 1, 1, 2)
      .lit(22, 6, 8, 1, 1, 2);
  }),
  scene('project-zomboid', 'Project Zomboid', '#FF5A5A', 'rain', ['Project Zomboid'], (k) => {
    k.land('grass').road('x', 17, 6, C.dark, L.warm);
    k.box(3, 3, 0, 14, 11, 1, C.plank)
      .box(3, 3, 0, 14, 1, 6, C.bone)
      .box(3, 3, 0, 1, 11, 6, C.bone)
      .box(9, 4, 0, 1, 6, 5, C.bone)
      .box(4, 13, 0, 9, 1, 2, C.bone);
    k.box(4, 4, 1, 4, 2, 2, C.white)
      .box(11, 5, 1, 4, 3, 1, C.red)
      .lit(6, 9, 1, 1, 1, 3, L.warm)
      .person(12, 10, C.blue, 1);
    zombies(k, [
      [5, 16],
      [10, 18],
      [16, 15],
      [20, 9],
    ]);
  }),
  scene('renown', 'Renown', '#D6C08A', 'glow', ['Renown'], (k) => {
    k.land('field')
      .wall(4, 4, 0, 16, 2, 8, C.stone)
      .wall(4, 4, 0, 2, 16, 8, C.stone)
      .tower(5, 5, 0, 3, 13)
      .tower(20, 5, 0, 3, 11)
      .tower(5, 20, 0, 3, 11);
    k.box(10, 9, 0, 7, 6, 9, C.stone)
      .wall(9, 8, 9, 9, 8, 1, C.stone)
      .lit(12, 14, 3, 1, 1, 3)
      .lit(16, 11, 3, 1, 1, 3)
      .flag(13, 11, 8, C.red, true, 9)
      .tent(13, 18, 6, 5, C.red);
  }),
  scene('rising-world-java', 'Rising World (Java)', '#8BC46A', 'glow', ['Rising World Java Legacy'], (k) => {
    k.land('field')
      .hill(8, 7, 7, 8, C.grass)
      .box(15, 5, 0, 7, 9, 5, C.plank)
      .box(14, 4, 5, 9, 11, 1, C.wood)
      .lit(16, 13, 1, 2, 1, 2)
      .lit(19, 13, 1, 2, 1, 2);
    k.fence(4, 19, 15).tree(6, 6, 4, 2, C.leaf, false, 7).box(4, 15, 0, 6, 3, 1, C.dirt);
  }),
  scene('rising-world', 'Rising World', '#FFC46A', 'sun', ['Rising World Unity', 'Rising World'], (k) => {
    k.land('field').hill(6, 6, 7, 13, C.stone, C.snow).pool(8, 19, 4).house(14, 8, 0, 8, 7, 5, C.white, C.brick);
    k.box(19, 9, 5, 2, 2, 8, C.brick)
      .box(13, 19, 0, 8, 4, 1, C.dirt)
      .lit(14, 20, 1, 1, 1, 1)
      .lit(17, 20, 1, 1, 1, 1)
      .lit(20, 20, 1)
      .tree(12, 4, 5, 2);
  }),
  scene('romestead', 'Romestead', '#FFB35A', 'embers', ['Romestead'], (k) => {
    k.land('field');
    temple(k, 4, 4, 15, 10, C.bone);
    k.cyl(5, 19, 0, 1, 5, C.bone).lit(5, 19, 5, 1, 1, 2).cyl(19, 19, 0, 1, 5, C.bone).lit(19, 19, 5, 1, 1, 2);
    zombies(k, [[11, 18]]);
  }),
  scene('dragonwilds', 'RuneScape: Dragonwilds', '#FF7043', 'embers', ['RuneScape: Dragonwilds'], (k) => {
    k.land('ash')
      .hill(8, 8, 7, 6, C.stone)
      .box(6, 8, 7, 10, 4, 5, C.red)
      .box(1, 9, 7, 5, 2, 3, C.red)
      .box(-2, 9, 6, 3, 2, 2, C.red);
    for (let i = 0; i < 8; i++)
      k.box(8 + i, 1 + (i >> 1), 12 + (i >> 1), 1, 7 - (i >> 1), 1, C.brick).box(
        8 + i,
        12,
        12 + (i >> 1),
        1,
        8 - (i >> 1),
        1,
        C.brick,
      );
    k.box(15, 9, 11, 3, 2, 6, C.red)
      .box(16, 8, 16, 6, 4, 3, C.red)
      .lit(18, 11, 18, 1, 1, 1, L.warm)
      .box(16, 8, 19, 1, 1, 2, C.bone)
      .box(16, 11, 19, 1, 1, 2, C.bone);
    k.lit(22, 9, 14, 2, 2, 2, L.fire).lit(22, 9, 8, 1, 2, 6, L.fire).lit(21, 9, 0, 3, 3, 3, L.fire);
  }),
  scene('rust', 'Rust', '#E0643A', 'rings', ['Rust', 'Rust - DepotDownloader'], (k) => {
    k.land('desert');
    rustDome(k);
    k.mast(19, 17, 0, 3, 19, C.rust).box(4, 21, 0, 2, 3, 2, C.rust);
  }),
  scene('rust-autowipe', 'Rust (Autowipe)', '#FF8A4C', 'rings', ['Rust Autowipe'], (k) => {
    k.land('desert');
    rustDome(k);
    k.box(17, 19, 2, 8, 1, 10, C.white)
      .box(17, 19, 10, 8, 1, 2, C.red)
      .box(18, 19, 0, 1, 1, 2, C.dark)
      .box(23, 19, 0, 1, 1, 2, C.dark);
    k.art(18, 20, 3, ['.####.', '#....#', '#..###', '#...#.', '.##...'], { '#': [C.stone, L.red] });
  }),
  scene('rust-staging', 'Rust (Staging)', '#FFC04C', 'rings', ['Rust Staging'], (k) => {
    k.land('desert');
    rustDome(k);
    for (const x of [15, 19, 23]) k.box(x, 16, 0, 1, 1, 13, C.yellow).box(x, 21, 0, 1, 1, 13, C.yellow);
    for (const z of [4, 8, 12]) k.box(15, 16, z, 9, 6, 1, C.plank).lit(15, 21, z + 1, 9, 1, 1, z === 12);
  }),
  scene('scum', 'SCUM', '#D8604C', 'rain', ['SCUM'], (k) => {
    k.land('mud').box(3, 3, 0, 20, 1, 9, C.stone).box(3, 3, 0, 1, 20, 9, C.stone);
    for (let i = 0; i < 20; i += 2) k.put(3 + i, 3, 9, C.steel).put(3, 3 + i, 9, C.steel);
    k.mast(5, 5, 0, 4, 12, C.metal, false)
      .box(4, 4, 12, 7, 7, 4, C.slate)
      .lit(5, 10, 13, 5, 1, 2)
      .lit(10, 5, 13, 1, 5, 2)
      .box(14, 7, 0, 7, 7, 4, C.metal)
      .lit(16, 13, 1, 2, 1, 2)
      .person(14, 18, C.orange)
      .pine(20, 19, 8);
  }),
  scene('smalland', 'Smalland', '#A6E05A', 'glow', ['Smalland: Survive the Wilds'], (k) => {
    k.land('grass')
      .mushroom(7, 7, 11, 6, C.red)
      .lit(7, 12, 12, 2, 1, 1)
      .lit(11, 8, 12, 1, 2, 1)
      .box(5, 5, 0, 5, 5, 6, C.bone)
      .lit(7, 9, 1, 2, 1, 3);
    k.mushroom(19, 6, 6, 3, C.orange)
      .ball(17, 17, 3, 3, C.black, false, 2)
      .ball(17, 17, 4, 3, C.red, false, 1)
      .lit(17, 20, 2);
    for (const [x, y, h] of [
      [3, 18, 13],
      [6, 21, 9],
      [22, 12, 12],
      [23, 18, 8],
    ])
      k.line(x, y, 0, x + 2, y, h, C.leaf);
    k.person(11, 18, C.teal);
  }),
  scene('solace-crafting', 'Solace Crafting', '#7FC8FF', 'beam', ['Solace Crafting'], (k) => {
    k.land('field')
      .house(3, 4, 0, 7, 6, 4)
      .house(16, 3, 0, 6, 6, 4, C.stone)
      .cyl(12, 13, 0, 4, 1, C.stone)
      .cyl(12, 13, 1, 2, 1, C.slate)
      .lit(12, 13, 2, 1, 1, 9);
    k.tower(5, 19, 0, 2, 7).fence(16, 16, 7).tree(20, 20, 4, 2);
  }),
  scene('sons-of-the-forest', 'Sons of the Forest', '#8FB8D8', 'snow', ['Sons Of The Forest'], (k) => {
    k.land('snow').heli(6, 13, 0, C.steel).pine(5, 5, 14).pine(12, 4, 11).pine(20, 6, 13).clear(22, 13, 2, 3, 1, 1);
    k.clear(18, 18, -3, 4, 4, 3)
      .box(18, 18, -4, 4, 4, 1, C.black)
      .tube(19, 19, 0, 2, 1, C.steel)
      .lit(19, 19, -3)
      .person(5, 21, C.red);
  }),
  scene('soulmask', 'Soulmask', '#FFB04C', 'rays', ['Soulmask'], (k) => {
    k.land('jungle').box(3, 4, 0, 18, 9, 3, C.stone).box(5, 5, 3, 14, 7, 2, C.stone);
    k.art(
      6,
      13,
      4,
      [
        'r.r.g.r.r',
        'rr#####rr',
        '#########',
        '##ee#ee##',
        '##ee#ee##',
        '####g####',
        '.#######.',
        '.#wwwww#.',
        '..#####..',
      ],
      { '#': C.wood, r: C.red, g: C.yellow, w: C.bone, e: [C.stone, true] },
      3,
    );
    k.lamp(5, 18, 3).lamp(17, 18, 3).palm(22, 8, 9).tree(4, 21, 3, 2, C.pine);
  }),
  scene('star-rupture', 'StarRupture', '#FF6A4C', 'sun', ['StarRupture Wine', 'StarRupture'], (k) => {
    k.land('alien')
      .dome(8, 8, 0, 6, C.steel, L.cyan)
      .box(13, 7, 0, 4, 4, 3, C.steel)
      .cyl(20, 7, 0, 2, 13, C.metal)
      .lit(20, 9, 9, 1, 1, 3);
    k.crystal(5, 19, 7).crystal(17, 18, 9).crystal(10, 21, 4).lit(20, 21, 0, 2, 2, 2);
  }),
  scene('subnautica', 'Subnautica', '#3FD0FF', 'deep', ['Subnautica'], (k) => {
    k.land('sand')
      .cyl(8, 8, 2, 5, 5, C.white)
      .cyl(8, 8, 7, 4, 1, C.steel)
      .box(7, 13, 4, 3, 1, 2, C.dark, true)
      .box(13, 7, 3, 9, 3, 3, C.white)
      .lit(14, 9, 4, 7, 1, 1)
      .cyl(5, 11, 0, 0, 2, C.metal)
      .cyl(11, 11, 0, 0, 2, C.metal);
    k.ball(17, 17, 7, 3, C.yellow).lit(17, 20, 7, 2, 1, 2, L.white).box(13, 16, 6, 2, 3, 3, C.orange);
    for (const [x, y, h] of [
      [4, 19, 12],
      [7, 21, 9],
      [22, 13, 14],
      [23, 18, 8],
    ])
      for (let z = 0; z < h; z++) k.put(x + (z % 6 < 3 ? 0 : 1), y, z, C.teal, z % 4 === 3);
  }),
  scene('sunkenland', 'Sunkenland', '#4CD0E0', 'sun', ['Sunkenland'], (k) => {
    k.sea([30, 72, 92])
      .block(4, 4, -1, 6, 6, 15, C.stone, true, 0.2)
      .block(16, 3, -1, 6, 6, 9, C.slate, true, 0.2)
      .box(16, 6, 8, 6, 3, 1, C.leaf);
    k.box(8, 13, 0, 10, 8, 1, C.plank)
      .house(9, 14, 1, 5, 4, 3, C.rust)
      .lamp(16, 19, 3, L.warm, 1)
      .cyl(9, 21, -1, 1, 1, C.blue)
      .cyl(16, 21, -1, 1, 1, C.blue)
      .line(10, 8, 7, 12, 13, 2, C.bone);
  }),
  scene('swords-magic', "Swords 'n Magic and Stuff", '#FF9ADB', 'rays', ["Swords 'n Magic and Stuff"], (k) => {
    k.land('grass').box(9, 9, 0, 7, 7, 3, C.stone).box(10, 10, 3, 5, 5, 2, C.slate);
    k.art(
      9,
      13,
      5,
      ['...#...', '...#...', '..###..', '..###..', '..###..', '..###..', 'yyyyyyy', '...w...'].toReversed(),
      { '#': C.steel, y: C.yellow, w: [C.pink, true] },
      2,
    );
    k.lit(12, 12, 5, 1, 1, 13).crystal(4, 6, 4).crystal(20, 18, 4).crate(4, 18, 0, 4, C.pink).tree(20, 5, 4, 3, C.pink);
  }),
  scene('the-forest', 'The Forest', '#7FBF6A', 'fog', ['The Forest'], (k) => {
    k.land('grass').box(4, 9, 0, 15, 5, 5, C.white).box(4, 9, 3, 15, 5, 1, C.blue).clear(4, 10, 1, 2, 3, 3);
    for (let i = 0; i < 6; i++) k.lit(7 + i * 2, 13, 2);
    k.box(10, 14, 1, 4, 8, 1, C.light)
      .box(16, 9, 5, 3, 1, 5, C.white)
      .pine(5, 4, 14)
      .pine(12, 4, 12)
      .pine(21, 5, 13)
      .pine(4, 20, 9)
      .fire(19, 19);
  }),
  scene('the-front', 'The Front', '#E8903C', 'smoke', ['The Front'], (k) => {
    k.land('desert')
      .wall(3, 6, 0, 14, 3, 7, C.metal)
      .box(5, 7, 7, 4, 4, 3, C.dark)
      .box(7, 11, 8, 1, 5, 1, C.steel)
      .lit(6, 10, 8);
    k.box(18, 4, 0, 5, 5, 12, C.stone).lit(18, 8, 9, 5, 1, 1).lit(22, 4, 9, 1, 5, 1);
    k.tank(5, 16, C.sand);
  }),
  scene('the-isle', 'The Isle', '#6FD08A', 'moon', ['The Isle'], (k) => {
    k.land('jungle');
    dino(k, 8, 10, C.green);
    k.tree(4, 5, 8, 4, C.pine).tree(20, 4, 7, 3, C.pine).box(4, 19, 0, 6, 2, 1, C.leaf).box(18, 20, 0, 4, 2, 2, C.leaf);
  }),
  scene('unturned', 'Unturned', '#8BE05A', 'glow', ['Unturned'], (k) => {
    k.land('grass').figure(4, 14, C.green, [96, 142, 82], C.wood).house(12, 4, 0, 9, 7, 5, C.white, C.brick);
    k.box(17, 17, 0, 1, 1, 4, C.bark)
      .box(15, 15, 4, 5, 5, 4, C.leaf)
      .box(5, 5, 0, 1, 1, 5, C.bark)
      .box(3, 3, 5, 5, 5, 4, C.leaf);
  }),
  scene('v-rising', 'V Rising', '#E0304C', 'moon', ['V Rising'], (k) => {
    k.land('night')
      .tower(6, 6, 0, 3, 14, C.slate, C.black)
      .tower(19, 6, 0, 2, 11, C.slate, C.black)
      .tower(6, 19, 0, 2, 11, C.slate, C.black);
    k.box(8, 8, 0, 10, 10, 9, C.dark)
      .box(9, 9, 9, 8, 8, 2, C.slate)
      .box(11, 11, 11, 4, 4, 4, C.dark)
      .lit(11, 17, 0, 3, 1, 5)
      .lit(9, 17, 5, 1, 1, 2)
      .lit(15, 17, 5, 1, 1, 2)
      .lit(17, 11, 2, 1, 3, 4)
      .pool(20, 20, 2, C.red, true)
      .dead(16, 21, 6);
  }),
  scene('v-rising-modded', 'V Rising (BepInEx)', '#FF5C8A', 'moon', ['V Rising BepInEx'], (k) => {
    k.land('night')
      .box(5, 7, 0, 15, 8, 2, C.slate)
      .box(6, 8, 2, 13, 6, 4, C.dark)
      .box(6, 8, 6, 13, 3, 1, C.wood)
      .line(7, 11, 7, 18, 11, 12, C.wood)
      .box(6, 11, 7, 13, 1, 5, C.wood);
    k.lit(7, 9, 5, 11, 4, 1).tower(4, 4, 0, 2, 12, C.slate, C.black).gear(20, 17, 5, 3).lamp(6, 19, 4).lamp(13, 20, 4);
  }),
  scene('valheim', 'Valheim', '#6D97FF', 'aurora', ['Valheim'], (k) => {
    k.sea();
    for (let x = 2; x < 21; x++)
      for (let y = 2; y < 17; y++) if (((x - 11) / 9.4) ** 4 + ((y - 9) / 7.4) ** 4 < 1) k.put(x, y, -1, [54, 62, 66]);
    longhouse(k, 5, 5);
    drakkar(k, 9, 20);
  }),
  scene('valheim-modded', 'Valheim (BepInEx)', '#5AD0FF', 'aurora', ['Valheim  BepINex', 'Valheim BepInEx'], (k) => {
    k.land('grass');
    longhouse(k, 4, 4);
    k.gear(8, 18, 5, 4, C.steel).gear(17, 19, 4, 3, C.metal).box(20, 13, 0, 2, 2, 9, C.stone).lit(20, 14, 4, 2, 1, 4);
  }),
  scene('valheim-plus', 'Valheim Plus', '#7FE0A0', 'aurora', ['Valheim Plus Mod'], (k) => {
    k.land('grass')
      .cyl(12, 9, 0, 3, 11, C.bark)
      .ball(12, 9, 16, 7, C.pine, false, 4)
      .line(12, 9, 6, 5, 14, 9, C.bark)
      .line(12, 9, 6, 20, 9, 10, C.bark);
    k.box(4, 14, 0, 4, 4, 5, C.stone)
      .lit(18, 18, 2, 2, 2, 8)
      .lit(15, 18, 5, 8, 2, 2)
      .lit(10, 13, 13)
      .lit(15, 12, 14)
      .lit(8, 13, 15);
  }),
  scene('vein', 'VEIN', '#D05A4C', 'fog', ['VEIN'], (k) => {
    k.land('field')
      .road('x', 16, 6, C.dark, L.warm)
      .box(3, 4, 0, 12, 8, 6, C.light)
      .box(2, 3, 6, 14, 10, 1, C.red)
      .lit(5, 11, 1, 4, 1, 3)
      .box(10, 11, 0, 3, 1, 4, C.black);
    k.box(18, 7, 0, 1, 1, 9, C.metal)
      .box(23, 7, 0, 1, 1, 9, C.metal)
      .box(16, 5, 9, 9, 6, 1, C.white)
      .box(20, 8, 0, 2, 2, 4, C.red)
      .lit(20, 9, 2, 2, 1, 1)
      .car(5, 16, C.blue, 9);
    zombies(k, [[18, 20]]);
  }),
  scene('veloren', 'Veloren', '#6FE0C0', 'glow', ['Veloren'], (k) => {
    k.land('field').hill(7, 6, 7, 14, C.stone, C.snow).pool(18, 8, 4).house(13, 14, 0, 7, 6, 4, C.plank, C.orange);
    k.box(4, 16, 0, 1, 1, 16, C.wood)
      .box(4, 14, 12, 1, 5, 1, C.wood)
      .cone(4, 16, 16, 2, 3, C.orange)
      .line(16, 5, 9, 22, 5, 13, C.red)
      .line(16, 5, 9, 10, 5, 13, C.red)
      .lit(16, 5, 9, 1, 2, 1)
      .tree(21, 20, 3, 2, C.orange);
  }),
  scene('vintage-story', 'Vintage Story', '#E0B86A', 'smoke', ['Vintage Story'], (k) => {
    k.land('field').cyl(8, 8, 0, 4, 11, C.stone).cone(8, 8, 11, 5, 5, C.wood).box(8, 13, 9, 1, 1, 1, C.wood, true);
    k.line(8, 13, 9, 14, 13, 14, C.bone)
      .line(8, 13, 9, 2, 13, 4, C.bone)
      .line(8, 13, 9, 3, 13, 14, C.bone)
      .line(8, 13, 9, 13, 13, 4, C.bone);
    k.cyl(18, 9, 0, 3, 3, C.brick)
      .cone(18, 9, 3, 3, 5, C.brick)
      .lit(18, 12, 0, 1, 1, 2, L.fire)
      .cyl(15, 19, 0, 1, 3, C.brick)
      .cyl(19, 19, 0, 1, 4, C.brick)
      .box(4, 18, 0, 6, 4, 1, C.dirt)
      .lit(5, 19, 1, 1, 2, 1)
      .lit(8, 19, 1, 1, 2, 1);
  }),
  scene('voyagers-of-nera', 'Voyagers of Nera', '#4CE0C8', 'deep', ['Voyagers of Nera'], (k) => {
    k.sea([26, 78, 96]).ship(4, 17, C.plank, C.teal, 16);
    k.box(4, 3, -1, 13, 8, 2, C.stone)
      .cyl(6, 6, 1, 1, 9, C.light)
      .cyl(11, 6, 1, 1, 6, C.light)
      .cyl(15, 6, 1, 1, 9, C.light)
      .lit(8, 9, 1, 2, 1, 4)
      .lit(20, 6, -1, 3, 3, 2)
      .lit(21, 7, 1, 1, 1, 7);
  }),
  scene('windrose', 'Windrose', '#F0C060', 'moon', ['Windrose'], (k) => {
    k.sea().ship(3, 15, C.wood, C.black, 20);
    k.art(12, 20, 7, ['.www.', 'wkwkw', '.www.'], { w: C.white, k: C.black })
      .box(3, 3, -1, 9, 7, 2, C.sand)
      .palm(6, 6, 9)
      .crate(9, 7, 1, 2, C.yellow)
      .lit(9, 8, 3, 2, 1, 1)
      .lamp(3, 9, 3, true, 1);
  }),
  scene('wurm', 'Wurm Unlimited', '#B8C85A', 'glow', ['Wurm Unlimited'], (k) => {
    k.land('field')
      .house(3, 3, 0, 8, 6, 4, C.wood, C.sand)
      .fence(3, 13, 12)
      .fence(14, 4, 10, 'y')
      .beast(4, 15, 0, C.wood, 6, 3);
    for (let i = 0; i < 4; i++)
      k.box(17, 4 + i * 3, 0, 6, 2, 1, C.dirt).box(17, 4 + i * 3, 1, 6, 1, 2, C.yellow, i === 1);
    k.clear(17, 17, -4, 6, 6, 4).box(17, 17, -5, 6, 6, 1, C.black).lit(18, 18, -4, 2, 1, 1).person(14, 19, C.brick);
  }),
  scene('minetest', 'Minetest', '#8FE07A', 'glow', ['Minetest', 'Luanti'], (k) => {
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 8; y++) {
        const h = Math.floor(fbm(x / 3 + 4, y / 3 + 2, 3) * 7) - 1;
        k.box(1 + x * 3, 1 + y * 3, -5, 3, 3, 5 + Math.max(0, h) * 2, C.dirt).box(
          1 + x * 3,
          1 + y * 3,
          Math.max(0, h) * 2 - 1,
          3,
          3,
          1,
          h <= 1 ? C.sand : C.grass,
        );
      }
    k.box(5, 5, 6, 1, 1, 5, C.bark)
      .box(3, 3, 11, 5, 5, 4, C.leaf)
      .box(17, 16, 4, 1, 1, 4, C.wood)
      .lit(16, 15, 8, 3, 3, 3, L.warm)
      .lit(13, 24, 0, 2, 1, 2);
  }),
  scene('colony-survival', 'Colony Survival', '#E8C85A', 'glow', ['Colony Survival'], (k) => {
    k.box(1, 1, -1, 24, 24, 1, C.grass)
      .box(1, 1, -4, 24, 24, 3, C.dirt)
      .wall(3, 3, 0, 20, 1, 5, C.plank)
      .wall(3, 3, 0, 1, 20, 5, C.plank)
      .box(8, 7, 0, 7, 7, 6, C.stone)
      .box(7, 6, 6, 9, 9, 1, C.brick)
      .lit(9, 13, 2, 1, 1, 2)
      .lit(12, 13, 2, 1, 1, 2);
    k.box(17, 7, 0, 5, 7, 1, C.yellow, true).flag(11, 10, 9, C.yellow, true, 7);
    for (const x of [7, 11, 15]) k.person(x, 18, C.blue).line(x + 3, 18, 1, x + 3, 18, 7, C.wood);
  }),
  scene('witcher', 'Witcher Online', '#E0E4EC', 'moon', ['Witcher Online'], (k) => {
    k.land('swamp').art(
      4,
      14,
      2,
      [
        '#..........#',
        '##........##',
        '.##########.',
        '.##e####e##.',
        '.##ee##ee##.',
        '..########..',
        '...######...',
        '...#w##w#...',
        '....####....',
        '.....##.....',
      ],
      { '#': C.steel, w: C.white, e: [C.red, L.red] },
      3,
    );
    k.box(6, 12, 0, 8, 3, 2, C.stone)
      .line(20, 6, 0, 17, 6, 15, C.steel)
      .line(22, 9, 0, 19, 9, 15, C.light)
      .box(18, 6, 11, 3, 1, 1, C.yellow)
      .dead(4, 5, 11)
      .pool(18, 19, 3, C.teal)
      .lit(9, 21, 0, 1, 1, 2);
  }),
  scene('hogwarp', 'HogWarp', '#FFD05A', 'moon', ['Hogwarp'], (k) => {
    k.land('grass')
      .hill(10, 10, 10, 4, C.stone)
      .tower(6, 6, 3, 2, 14, C.stone, C.slate)
      .tower(13, 5, 3, 3, 10, C.stone, C.slate)
      .tower(6, 14, 3, 2, 9, C.stone, C.slate)
      .box(8, 8, 3, 9, 8, 6, C.stone);
    for (let i = 0; i < 5; i++) k.box(7, 7 + i, 9 + i, 11, Math.max(1, 10 - i * 2), 1, C.slate);
    k.lit(9, 15, 5, 1, 1, 3)
      .lit(12, 15, 5, 1, 1, 3)
      .lit(15, 15, 5, 1, 1, 3)
      .lit(16, 11, 5, 1, 2, 3)
      .pool(20, 20, 3)
      .lit(20, 19, 0, 2, 1, 1);
  }),
  scene(
    'neverwinter',
    'Neverwinter Nights',
    '#6FA8FF',
    'fog',
    ['Neverwinter Nights: Enhanced Edition', 'Neverwinter Nights'],
    (k) => {
      k.land('stone').box(3, 3, 0, 20, 2, 9, C.slate).box(3, 3, 0, 2, 20, 9, C.slate).portal(9, 5, 0, 8, 10, C.stone);
      k.ball(14, 15, 5, 0, C.stone);
      const eye = C.steel;
      k.art(
        9,
        17,
        1,
        ['....###....', '..##...##..', '.#..eee..#.', '#..eekee..#', '.#..eee..#.', '..##...##..', '....###....'],
        { '#': eye, e: [C.blue, true], k: C.black },
      );
      k.lamp(6, 9, 4, L.warm).lamp(20, 9, 4, L.warm).crate(19, 17, 0, 3);
    },
  ),
];
