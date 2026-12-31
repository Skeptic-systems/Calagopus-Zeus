import { C, type Kit, L } from '../kit.ts';
import { type Scene, scene } from '../types.ts';

const tnt = (k: Kit, x: number, y: number, z: number, s = 6) => {
  k.box(x, y, z, s, s, s, C.red).box(x, y, z + (s >> 1) - 1, s, s, 2, C.white);
  k.box(x + (s >> 1), y + (s >> 1), z + s, 1, 1, 1, C.black).lit(
    x + (s >> 1),
    y + (s >> 1),
    z + s + 1,
    1,
    1,
    1,
    L.warm,
  );
};

const anvil = (k: Kit, x: number, y: number, z: number) => {
  k.box(x + 2, y, z, 8, 7, 2, C.slate).box(x + 4, y + 1, z + 2, 4, 5, 3, C.stone);
  k.box(x, y, z + 5, 13, 7, 4, C.metal).box(x + 13, y + 2, z + 6, 2, 3, 3, C.metal);
};

const quarry = (k: Kit) => {
  k.clear(4, 4, -4, 12, 12, 4).box(4, 4, -5, 12, 12, 1, C.slate);
  for (const [x, y] of [
    [3, 3],
    [16, 3],
    [3, 16],
    [16, 16],
  ])
    k.box(x, y, 0, 1, 1, 9, C.yellow);
  k.box(3, 3, 9, 14, 1, 1, C.yellow)
    .box(3, 16, 9, 14, 1, 1, C.yellow)
    .box(3, 3, 9, 1, 14, 1, C.yellow)
    .box(16, 3, 9, 1, 14, 1, C.yellow);
  k.box(9, 3, 9, 1, 14, 1, C.yellow).box(9, 9, -4, 1, 1, 13, C.steel).lit(8, 8, -4, 3, 3, 1);
};

const pack = (k: Kit, digits: string[]) => {
  k.crate(4, 4, 0, 12, C.plank).box(3, 3, 12, 14, 14, 2, C.wood);
  k.art(4, 16, 3, digits, { '#': [C.stone, true] });
  k.art(16, 5, 4, ['#.#.#.#', '.#.#.#.', '#.#.#.#', '.#.#.#.', '#.#.#.#'], { '#': C.green, '.': C.wood }, 1, 'y');
  k.lit(8, 8, 14, 4, 4, 1);
};

export const minecraft: Scene[] = [
  scene(
    'minecraft',
    'Minecraft',
    '#5FD36B',
    'glow',
    ['Vanilla Minecraft', 'Minecraft Java', 'Minecraft: Java Edition'],
    (k) => {
      k.land('grass').pool(19, 18, 3, [40, 80, 110]);
      k.house(5, 9, 0, 9, 8, 6, [70, 60, 58], [56, 50, 58]).box(8, 16, 0, 2, 1, 4, C.bark);
      k.lit(5, 16, 2, 2, 1, 2).lit(11, 16, 2, 2, 1, 2).lit(13, 11, 2, 1, 3, 2);
      k.tree(19, 6, 5, 3).tree(5, 21, 3, 2).lamp(15, 18, 1);
    },
  ),
  scene('paper', 'Paper', '#DCE6F5', 'glow', ['Paper', 'PaperMC'], (k) => {
    k.land('stone');
    for (let i = 0; i < 6; i++) k.box(3 + (i % 2), 5 - (i % 3), i * 2, 12, 14, 1, i % 2 ? C.white : C.light);
    k.box(4, 6, 1, 10, 11, 10, [120, 122, 134]).lit(6, 18, 5, 6, 1, 1).lit(6, 18, 8, 8, 1, 1);
    for (let i = 0; i < 9; i++) k.box(17 + (i >> 1), 12 - i + 6, 12 + (i >> 2), 1, 1 + i, 1, C.white);
    k.box(15, 13, 12, 9, 1, 2, C.light).lit(23, 13, 13, 2, 1, 1);
  }),
  scene('spigot', 'Spigot', '#F0A23A', 'glow', ['Spigot', 'CraftBukkit', 'Bukkit'], (k) => {
    k.land('stone').box(3, 9, 0, 4, 6, 15, C.slate);
    k.box(7, 10, 9, 10, 4, 4, C.yellow).box(14, 10, 5, 4, 4, 4, C.yellow).box(10, 11, 13, 2, 2, 3, C.steel);
    k.box(7, 11, 16, 8, 2, 1, C.red).box(10, 8, 16, 2, 8, 1, C.red);
    k.lit(15, 11, 0, 2, 2, 5, L.cyan).pool(16, 12, 5, C.water, L.cyan);
    k.lit(6, 14, 4, 1, 1, 2).lit(4, 14, 11, 1, 1, 2);
  }),
  scene('bungeecord', 'BungeeCord', '#F2C04B', 'glow', ['Bungeecord', 'BungeeCord'], (k) => {
    k.land('grass').clear(9, 0, -9, 8, 26, 9);
    k.tower(4, 9, 0, 3, 13).tower(21, 9, 0, 3, 13);
    for (let i = 0; i < 12; i++) k.lit(8 + i, 9, 11 - Math.round(4 * Math.sin((i / 11) * Math.PI)));
    k.line(12, 10, 7, 13, 10, -3, C.bone).person(12, 10, C.orange, -9);
    k.flag(4, 20, 7).flag(20, 20, 7, C.yellow);
  }),
  scene('waterfall', 'Waterfall', '#4CA8FF', 'fog', ['Waterfall'], (k) => {
    k.land('grass').box(3, 3, 0, 20, 9, 12, C.stone).box(3, 3, 12, 20, 8, 1, C.grass);
    k.box(3, 12, 0, 6, 3, 6, C.stone).box(18, 12, 0, 5, 3, 8, C.stone);
    k.lit(10, 12, 0, 7, 1, 13).lit(10, 6, 12, 7, 6, 1).pool(13, 18, 5, C.water, true);
    k.tree(5, 6, 4, 2, C.leaf, false, 13).tree(20, 6, 3, 2, C.leaf, false, 13).rock(6, 20, 1).rock(20, 20, 2);
  }),
  scene('travertine', 'Travertine', '#F0C79A', 'fog', ['Travertine'], (k) => {
    k.land('sand');
    for (let i = 0; i < 5; i++) {
      const r = 11 - i * 2;
      k.cyl(12, 12, i * 3, r, 3, [128, 112, 96]).cyl(12, 12, i * 3 + 2, r - 1, 1, C.water, L.cyan);
      k.lit(12 + ((i * 3) % 5) - 2, 12 + r, i * 3, 2, 1, 2, L.cyan);
    }
    k.lit(12, 12, 14, 1, 1, 3);
  }),
  scene('velocity', 'Velocity', '#3DB8FF', 'speed', ['Velocity'], (k) => {
    k.land('asphalt').road('x', 10, 7, C.dark, true);
    k.box(2, 11, 2, 15, 5, 4, C.steel).box(17, 12, 2, 4, 3, 3, C.steel).box(21, 13, 2, 2, 1, 2, C.steel);
    k.box(5, 12, 6, 9, 3, 2, C.dark).lit(3, 15, 4, 16, 1, 1).lit(1, 12, 3, 1, 3, 2).lit(22, 13, 3);
    k.box(4, 13, 0, 1, 1, 2, C.dark).box(16, 13, 0, 1, 1, 2, C.dark);
    for (const x of [3, 13, 23])
      k.box(x, 6, 0, 1, 1, 12, C.metal)
        .box(x, 6, 12, 1, 12, 1, C.metal)
        .box(x, 18, 0, 1, 1, 13, C.metal)
        .lit(x, 11, 12, 1, 3, 1);
  }),
  scene('velocity-ctd', 'Velocity-CTD', '#4CFFE0', 'speed', ['Velocity-CTD'], (k) => {
    k.land('asphalt');
    for (const [y, x] of [
      [4, 3],
      [11, 8],
      [18, 5],
    ]) {
      k.road('x', y, 4, C.dark, true);
      k.box(x, y, 1, 11, 4, 3, C.steel)
        .box(x + 11, y + 1, 1, 3, 2, 2, C.steel)
        .lit(x + 1, y + 3, 2, 11, 1, 1)
        .lit(x - 1, y + 1, 2, 1, 2, 1);
    }
    k.box(1, 1, 0, 3, 23, 14, C.slate).lit(4, 6, 4, 1, 2, 7).lit(4, 13, 4, 1, 2, 7).lit(4, 20, 4, 1, 2, 7);
  }),
  scene('purpur', 'Purpur', '#C58CFF', 'nebula', ['Purpur'], (k) => {
    k.land('alien').box(8, 8, 0, 9, 9, 8, [104, 78, 118]).box(6, 6, 8, 13, 13, 2, [124, 96, 138]);
    k.box(9, 9, 10, 7, 7, 7, [104, 78, 118]).box(7, 7, 17, 11, 11, 2, [124, 96, 138]);
    k.lit(10, 16, 2, 2, 1, 4)
      .lit(14, 16, 2, 1, 1, 4)
      .lit(16, 11, 3, 1, 3, 3)
      .lit(11, 15, 12, 3, 1, 3)
      .lit(15, 11, 12, 1, 3, 3);
    for (const [x, y] of [
      [6, 6],
      [18, 6],
      [6, 18],
      [18, 18],
    ])
      k.lamp(x, y, 2, true, 10);
    k.box(3, 20, 0, 1, 1, 6, C.purple).line(3, 20, 4, 6, 20, 7, C.purple).lit(3, 20, 6).lit(6, 20, 8);
  }),
  scene(
    'purpur-geyser',
    'Purpur with Geyser',
    '#D58CFF',
    'fog',
    ['Purpur-Geyser-Floodgate', 'Geyser', 'Floodgate'],
    (k) => {
      k.land('alien').box(3, 3, 0, 7, 7, 11, [104, 78, 118]).box(2, 2, 11, 9, 9, 2, [124, 96, 138]);
      k.lit(5, 9, 3, 3, 1, 4).lit(9, 5, 5, 1, 3, 3);
      k.hill(17, 16, 6, 5, C.stone).lit(16, 15, 4, 3, 3, 12, L.cyan);
      k.ball(17, 16, 17, 4, C.ice, L.cyan, 2)
        .lit(12, 16, 13, 1, 1, 3, L.cyan)
        .lit(21, 17, 12, 1, 1, 4, L.cyan)
        .pool(17, 21, 3, C.water, L.cyan);
    },
  ),
  scene('folia', 'Folia', '#6EDB6A', 'rays', ['Folia'], (k) => {
    k.land('grass')
      .cyl(12, 12, 0, 2, 12, C.bark)
      .line(12, 12, 6, 4, 14, 12, C.bark)
      .line(12, 12, 6, 20, 13, 12, C.bark);
    for (const [x, y, z, r] of [
      [12, 11, 16, 6],
      [4, 14, 12, 4],
      [20, 13, 12, 4],
      [12, 19, 11, 3],
    ])
      k.ball(x, y, z, r, C.leaf, false, r * 0.6);
    for (let i = 0; i < 16; i++) k.lit(4 + ((i * 7) % 18), 16 + (i % 5), 9 + ((i * 5) % 8));
    k.line(12, 12, 0, 5, 17, 0, C.bark).line(12, 12, 0, 19, 17, 0, C.bark);
  }),
  scene('leaf', 'Leaf', '#9BE04E', 'glow', ['Leaf'], (k) => {
    k.land('grass').art(
      5,
      14,
      0,
      [
        '...........###.',
        '.......######..',
        '.....#######*..',
        '....######*##..',
        '...######*###..',
        '..######*####..',
        '..#####*####...',
        '..####*#####...',
        '..###*#####....',
        '...#*#####.....',
        '...*####.......',
        '..*............',
        '.*.............',
        '*..............',
      ],
      { '#': [84, 128, 60], '*': [C.stone, true] },
      2,
    );
    k.tree(20, 5, 3, 2).lit(18, 20, 0, 3, 2, 1);
  }),
  scene('canvas', 'Canvas', '#FF7AC2', 'glow', ['CanvasMC', 'Canvas'], (k) => {
    k.land('planks')
      .line(5, 15, 0, 9, 10, 18, C.wood)
      .line(19, 15, 0, 15, 10, 18, C.wood)
      .line(12, 5, 0, 12, 10, 18, C.wood);
    k.box(4, 13, 4, 16, 1, 1, C.wood).art(
      4,
      14,
      5,
      [
        'wwwwwwwwwwwwwwww',
        'wbbbbbbbbbbbbbbw',
        'wbbbbyyybbbbbbbw',
        'wbbbyyyyybbppbbw',
        'wbbbbyyybbppppbw',
        'wbbgbbbbbppppppw',
        'wbgggbbbppppppgw',
        'wggggggggggggggw',
        'wggggggggggggggw',
        'wwwwwwwwwwwwwwww',
      ],
      { w: C.white, b: C.blue, y: [C.yellow, true], p: C.purple, g: C.green },
    );
    k.cyl(20, 21, 0, 2, 1, C.plank).lit(19, 21, 1, 1, 1, 1, L.cyan).lit(21, 21, 1, 1, 1, 1, L.warm).lit(20, 20, 1);
  }),
  scene(
    'forge',
    'Forge',
    '#FF8F3C',
    'embers',
    ['Forge Enhanced', 'Forge Minecraft', 'Minecraft Forge', 'Forge'],
    (k) => {
      k.land('ash');
      anvil(k, 5, 8, 0);
      k.lit(8, 9, 9, 6, 2, 1).box(12, 10, 12, 5, 5, 4, C.steel).line(16, 12, 14, 23, 12, 18, C.wood);
      k.box(2, 2, 0, 7, 5, 9, C.brick)
        .lit(4, 6, 1, 3, 1, 4)
        .box(4, 3, 9, 3, 3, 7, C.brick)
        .lit(18, 20, 0, 2, 2, 1)
        .lit(9, 20, 0);
    },
  ),
  scene('neoforge', 'NeoForge', '#F58A3A', 'embers', ['NeoForge'], (k) => {
    k.land('ash');
    k.box(6, 6, 3, 13, 10, 9, C.orange).box(9, 16, 3, 7, 4, 4, C.white).lit(12, 20, 5, 1, 1, 2, L.white);
    k.box(6, 8, 12, 3, 3, 4, C.orange)
      .box(16, 8, 12, 3, 3, 4, C.orange)
      .box(7, 10, 12, 1, 1, 3, C.black)
      .box(17, 10, 12, 1, 1, 3, C.black);
    k.lit(8, 15, 8, 2, 1, 2).lit(15, 15, 8, 2, 1, 2).lit(18, 11, 8, 1, 2, 2);
    k.box(4, 5, 0, 17, 13, 3, C.slate).lit(6, 18, 1, 3, 1, 1).lit(16, 18, 1, 3, 1, 1);
  }),
  scene('fabric', 'Fabric', '#E8D3A4', 'glow', ['Fabric'], (k) => {
    k.land('planks').box(4, 5, 0, 2, 2, 15, C.wood).box(19, 5, 0, 2, 2, 15, C.wood).box(4, 5, 14, 17, 2, 2, C.wood);
    for (let i = 0; i < 13; i++)
      for (let z = 2; z < 14; z++) k.put(6 + i, 6, z, (i + z) % 4 < 2 ? C.sand : C.bone, (i + z) % 8 === 0);
    for (let y = 7; y < 18; y++)
      k.box(6, y, Math.max(0, 6 - (y - 7)), 13, 1, 1, y % 4 < 2 ? C.sand : C.bone, y % 4 === 3);
    k.cyl(5, 21, 0, 1, 5, C.red).cyl(9, 22, 0, 1, 4, C.blue).cyl(20, 21, 0, 2, 4, C.sand);
  }),
  scene('quilt', 'Quilt', '#C77DFF', 'glow', ['Quilt'], (k) => {
    k.land('planks').box(3, 4, 0, 19, 17, 3, C.wood);
    const patches = [C.purple, C.pink, C.blue, C.teal, C.yellow, C.red];
    for (let x = 0; x < 19; x++)
      for (let y = 0; y < 17; y++) {
        const p = patches[((x >> 2) * 2 + (y >> 2) * 5) % 6];
        const seam = x % 4 === 3 || y % 4 === 3;
        k.put(
          3 + x,
          4 + y,
          3 + Math.round(Math.sin(x / 3) + Math.cos(y / 3) * 0.7),
          seam ? C.stone : p,
          seam && (x + y) % 2 === 0,
        );
      }
    k.box(3, 2, 0, 19, 2, 11, C.wood).ball(7, 6, 6, 3, C.white, false, 2).ball(17, 6, 6, 3, C.white, false, 2);
  }),
  scene('sponge', 'Sponge', '#F7D64B', 'deep', ['Sponge (SpongeVanilla)', 'SpongeVanilla', 'Sponge'], (k) => {
    k.land('sand').box(6, 6, 0, 14, 14, 13, C.yellow);
    for (let i = 0; i < 26; i++) {
      const a = 7 + ((i * 5) % 12);
      const b = 1 + ((i * 7) % 11);
      if (i % 3 === 0) k.lit(a, 19, b, 1, 1, 1);
      else if (i % 3 === 1) k.lit(19, a, b, 1, 1, 1);
      else k.put(a, 7 + b, 12, C.wood);
    }
    for (const [x, y, h] of [
      [3, 20, 7],
      [22, 6, 9],
      [22, 21, 5],
    ])
      for (let z = 0; z < h; z++) k.put(x + (z % 4 < 2 ? 0 : 1), y, z, C.teal);
  }),
  scene('sponge-forge', 'SpongeForge', '#FFC24B', 'embers', ['SpongeForge'], (k) => {
    k.land('ash');
    anvil(k, 5, 8, 0);
    k.box(7, 8, 9, 8, 7, 7, C.yellow);
    for (let i = 0; i < 9; i++)
      k.lit(8 + ((i * 3) % 6), 14, 9 + ((i * 5) % 7)).lit(14, 9 + ((i * 2) % 5), 9 + ((i * 3) % 7));
    k.lit(19, 19, 0, 2, 2, 1, L.fire)
      .lit(7, 20, 0, 1, 1, 1, L.fire)
      .box(2, 2, 0, 4, 4, 12, C.brick)
      .lit(3, 5, 2, 2, 1, 3, L.fire);
  }),
  scene('arclight', 'Arclight', '#7FB2FF', 'storm', ['Arclight'], (k) => {
    k.land('concrete')
      .cyl(5, 12, 0, 2, 13, C.metal)
      .ball(5, 12, 15, 3, C.steel)
      .cyl(20, 12, 0, 2, 13, C.metal)
      .ball(20, 12, 15, 3, C.steel);
    for (const z of [3, 6, 9]) k.cyl(5, 12, z, 3, 1, C.orange).cyl(20, 12, z, 3, 1, C.orange);
    for (let i = 0; i < 9; i++) k.lit(9 + i, 12 + ((i * 3) % 4), 15 + ((i * 5) % 5) - 2, 1, 1, 2);
    k.box(9, 18, 0, 8, 4, 3, C.slate).lit(10, 21, 1, 2, 1, 1).lit(14, 21, 1, 2, 1, 1);
  }),
  scene('magma', 'Magma', '#FF5A2A', 'smoke', ['Magma', 'Magma Neo', 'Magma Maintained'], (k) => {
    k.land('lava').hill(12, 11, 11, 14, [56, 42, 44]);
    k.cyl(12, 11, 11, 2, 3, C.stone, true)
      .lit(12, 14, 8, 2, 2, 3)
      .lit(13, 16, 5, 2, 2, 3)
      .lit(14, 18, 2, 2, 3, 3)
      .lit(14, 20, 0, 3, 4, 1);
    k.lit(16, 11, 8, 2, 1, 2).lit(18, 11, 4, 2, 2, 3).lit(20, 10, 0, 4, 2, 1).lit(3, 20, -1, 3, 2, 1);
  }),
  scene('mohist', 'Mohist', '#9AA4FF', 'fog', ['MohistMC', 'Mohist'], (k) => {
    k.land('stone').box(3, 6, 0, 13, 13, 1, C.bone);
    k.floor(5, 8, 1, ['..#######', '......#..', '.#######.', '.#..#..#.', '.#######.', '....#....', '#########'], {
      '#': [C.black, true],
    });
    k.cyl(20, 7, 0, 3, 4, C.slate)
      .cyl(20, 7, 4, 2, 1, C.black, true)
      .line(20, 7, 5, 14, 11, 19, C.wood)
      .cone(20, 7, 4, 1, 5, C.bone);
    k.box(18, 17, 0, 5, 3, 5, C.red).lit(18, 19, 2, 5, 1, 1);
  }),
  scene('youer', 'Youer', '#6F8BFF', 'halo', ['Youer'], (k) => {
    k.land('stone');
    k.box(4, 7, 2, 9, 12, 12, C.blue).box(13, 7, 2, 9, 12, 12, C.orange).lit(12, 7, 2, 2, 12, 12);
    k.lit(6, 18, 5, 2, 1, 6)
      .lit(9, 18, 5, 2, 1, 3)
      .lit(21, 9, 5, 1, 2, 6, L.fire)
      .lit(21, 14, 5, 1, 2, 3, L.fire)
      .box(3, 6, 0, 20, 14, 2, C.slate);
  }),
  scene('krypton', 'Krypton', '#6BFF7E', 'rays', ['Krypton'], (k) => {
    k.land('night');
    for (const [x, y, h, w] of [
      [10, 10, 19, 4],
      [15, 8, 13, 3],
      [6, 13, 11, 3],
      [13, 16, 9, 3],
      [19, 14, 6, 2],
      [4, 7, 7, 2],
    ]) {
      k.lit(x, y, 0, w, w, h - w);
      for (let i = 0; i < w; i++) k.lit(x, y, h - w + i, w - i, w - i, 1);
      k.box(x, y + w - 1, 0, 1, 1, h - w, [40, 84, 56]).box(x + w - 1, y, 0, 1, 1, h - w, [40, 84, 56]);
    }
    k.rock(21, 20, 2).rock(5, 21, 2);
  }),
  scene('limbo', 'Limbo', '#A3A3D6', 'fog', ['Limbo', 'LOOHP Limbo'], (k) => {
    k.land('night', { n: 13 });
    k.box(17, 3, 5, 6, 6, 2, C.stone)
      .box(18, 4, 4, 4, 4, 1, C.dark)
      .box(4, 18, 8, 5, 5, 2, C.stone)
      .box(18, 17, 1, 4, 4, 2, C.stone);
    k.portal(3, 5, 0, 7, 11, C.slate).lit(20, 5, 7, 1, 1, 4).dead(6, 20, 5).lit(19, 19, 3);
    for (let i = 0; i < 5; i++) k.box(13 + (i % 2), 11 + i * 2, 1 + i, 2, 1, 1, C.stone);
  }),
  scene('nanolimbo', 'NanoLimbo', '#C2C2EE', 'glow', ['NanoLimbo'], (k) => {
    k.box(9, 9, 0, 8, 8, 1, C.grass)
      .box(9, 9, -3, 8, 8, 3, C.dirt)
      .box(11, 11, -5, 4, 4, 2, C.dirt)
      .box(12, 12, -6, 2, 2, 1, C.dirt);
    k.person(12, 13, C.blue, 1).lamp(10, 10, 4, true, 1).box(15, 10, 1, 1, 1, 1, C.red);
  }),
  scene('vanillacord', 'VanillaCord', '#F5E3AE', 'glow', ['VanillaCord'], (k) => {
    k.land('grass');
    for (let a = 0; a < 40; a++) {
      const t = (a / 40) * Math.PI * 2;
      k.box(12 + Math.cos(t) * 9, 12 + Math.sin(t) * 9, 0, 2, 2, 2, a % 4 < 2 ? C.bone : C.plank);
    }
    k.box(12, 12, 0, 1, 1, 9, C.green).line(12, 12, 4, 16, 12, 6, C.green);
    for (const [i, z] of [
      [-4, 0],
      [4, 0],
      [0, 4],
      [-3, 3],
      [3, 3],
    ])
      k.ball(12 + i, 13, 12 + z, 2, C.bone);
    k.ball(12, 14, 12, 1, C.yellow, true).lit(4, 21, 0, 2, 1, 1).lit(21, 8, 0, 1, 2, 1);
  }),
  scene('viaaas', 'VIAaaS', '#59D0C0', 'fog', ['VIAaaS', 'ViaProxy', 'ViaVersion'], (k) => {
    k.land('grass').clear(0, 5, -9, 26, 14, 9);
    k.box(0, 9, 8, 26, 6, 2, C.stone);
    for (const x of [1, 9, 17, 24]) k.box(x, 10, -8, 2, 4, 16, C.stone);
    for (const x of [3, 11, 19]) k.box(x, 10, 6, 2, 4, 2, C.stone).box(x + 4, 10, 6, 2, 4, 2, C.stone);
    for (let i = 0; i < 26; i += 3) k.lit(i, 14, 10);
    k.box(5, 10, 10, 6, 4, 4, C.teal).lit(6, 13, 12, 4, 1, 1).box(13, 10, 10, 6, 4, 4, C.teal).lit(14, 13, 12, 4, 1, 1);
  }),
  scene('glowstone', 'Glowstone', '#FFC85A', 'glow', ['Glowstone'], (k) => {
    k.land('lava').box(2, 2, 0, 4, 4, 17, C.brick).box(2, 2, 17, 17, 13, 3, C.brick);
    for (const [x, y, z, r] of [
      [11, 8, 14, 4],
      [15, 11, 13, 3],
      [8, 11, 12, 2],
      [12, 12, 9, 2],
    ])
      k.ball(x, y, z, r, C.stone, true);
    k.crystal(18, 19, 3).crystal(7, 20, 2).pool(17, 7, 3, C.red, L.fire);
  }),
  scene('cuberite', 'Cuberite', '#6FA8FF', 'grid', ['Cuberite', 'MCServer'], (k) => {
    k.land('stone');
    const colors = [C.blue, C.teal, C.steel, C.purple];
    for (let x = 0; x < 3; x++)
      for (let y = 0; y < 3; y++)
        for (let z = 0; z < 3; z++) {
          if (x + y + z === 6) continue;
          k.box(5 + x * 6, 5 + y * 6, z * 6, 5, 5, 5, colors[(x + y * 2 + z * 3) % 4]);
        }
    k.lit(10, 10, 0, 1, 12, 17).lit(16, 5, 0, 1, 11, 17).box(10, 5, 5, 12, 12, 1, C.stone, true);
  }),
  scene('classicube', 'ClassiCube', '#8FD14F', 'glow', ['ClassiCube(MGC)', 'ClassiCube', 'MCGalaxy'], (k) => {
    k.box(1, 1, -1, 24, 24, 1, C.grass).box(1, 1, -4, 24, 24, 3, C.dirt).box(1, 1, -7, 24, 24, 3, C.stone);
    const wool = [C.red, C.orange, C.yellow, C.green, C.teal, C.blue, C.purple, C.pink];
    wool.forEach((c, i) => k.box(3 + i * 2, 4, 0, 2, 3, 3 + i * 2, c, i === 7));
    k.tree(6, 16, 4, 2)
      .box(14, 13, 0, 7, 7, 4, C.stone)
      .box(16, 19, 0, 2, 1, 3, C.black)
      .lit(15, 19, 2)
      .lit(19, 19, 2)
      .lit(20, 15, 2, 1, 2, 1);
  }),
  scene(
    'bedrock',
    'Minecraft Bedrock',
    '#7FC8B8',
    'glow',
    ['Vanilla Bedrock', 'Vanilla Bedrock ARM64', 'Minecraft Bedrock', 'Bedrock Dedicated Server'],
    (k) => {
      k.box(2, 2, 8, 22, 22, 2, C.grass).box(2, 2, 5, 22, 22, 3, C.dirt).box(2, 2, -4, 22, 22, 9, C.stone);
      for (let i = 0; i < 90; i++)
        k.put(2 + ((i * 7) % 22), 23, -7 + (i % 5), C.dark).put(23, 2 + ((i * 5) % 22), -7 + ((i * 3) % 5), C.slate);
      k.box(2, 2, -7, 22, 22, 3, C.black);
      for (const [a, z] of [
        [5, 1],
        [6, 1],
        [6, 2],
        [15, -2],
        [16, -2],
        [11, 3],
      ])
        k.lit(a, 23, z).lit(23, a + 2, z, 1, 1, 1, L.cyan);
      k.tree(7, 8, 3, 2, C.leaf, false, 10).house(13, 10, 10, 7, 6, 3);
    },
  ),
  scene(
    'liteloader',
    'LiteLoaderBDS',
    '#4FC3F7',
    'glow',
    ['Liteloader Bedrock Dedicated Server', 'LiteLoaderBDS'],
    (k) => {
      k.land('stone').box(3, 5, 0, 12, 12, 4, C.black).box(3, 5, 4, 12, 12, 3, C.stone);
      k.box(19, 4, 0, 3, 3, 19, C.yellow).box(6, 5, 19, 16, 1, 2, C.yellow).box(9, 5, 13, 1, 1, 6, C.dark);
      k.box(6, 7, 9, 7, 7, 4, C.blue)
        .lit(7, 13, 10, 5, 1, 1)
        .lit(12, 8, 10, 1, 5, 1)
        .lit(5, 16, 5, 3, 1, 1)
        .lit(10, 16, 2, 3, 1, 1)
        .crate(18, 18, 0, 4);
    },
  ),
  scene('levilamina', 'LeviLamina', '#B58CFF', 'halo', ['LeviLamina'], (k) => {
    k.land('stone');
    const layers = [C.purple, C.steel, C.blue, C.steel, C.pink];
    layers.forEach((c, i) => {
      k.box(5, 5, i * 4, 16, 16, 2, c);
      if (i < 4) k.lit(8, 8, i * 4 + 2, 10, 10, 2);
    });
  }),
  scene('nukkit', 'Nukkit', '#FF5E4D', 'smoke', ['Nukkit', 'Cloudburst Nukkit', 'NukkitX'], (k) => {
    k.land('sand');
    tnt(k, 4, 5, 0, 8);
    tnt(k, 13, 7, 0, 8);
    tnt(k, 8, 6, 8, 8);
    for (let i = 0; i < 8; i++) k.box(9 + i, 21, 0, 1, 1, 1, C.black);
    k.lit(17, 21, 0, 2, 2, 2, L.warm).lit(12, 16, 3, 1, 1, 1).lit(20, 11, 3);
  }),
  scene('powernukkitx', 'PowerNukkitX', '#FFA63D', 'storm', ['PowerNukkitX', 'PowerNukkit'], (k) => {
    k.land('concrete');
    tnt(k, 8, 8, 2, 10);
    k.box(6, 6, 0, 14, 14, 2, C.slate);
    k.art(10, 19, 4, ['...##', '..##.', '.####', '..##.', '.##..', '.#...'], { '#': [C.yellow, true] });
    for (const [x, y] of [
      [4, 4],
      [21, 4],
      [4, 21],
    ])
      k.cyl(x, y, 0, 1, 9, C.metal).lit(x, y, 9, 1, 1, 3);
  }),
  scene('pocketmine', 'PocketMine-MP', '#7BC96F', 'glow', ['PocketmineMP', 'PocketMine-MP'], (k) => {
    k.land('stone').box(3, 8, 0, 20, 4, 14, C.black).box(4, 11, 1, 18, 1, 12, C.blue);
    k.box(4, 11, 1, 18, 1, 3, C.dirt)
      .box(4, 11, 4, 18, 1, 1, C.grass, true)
      .box(7, 11, 5, 1, 1, 3, C.bark)
      .box(5, 11, 8, 5, 1, 3, C.leaf);
    k.box(14, 11, 5, 5, 1, 4, C.plank).box(13, 11, 9, 7, 1, 1, C.brick).lit(16, 11, 6).lit(19, 11, 11, 2, 1, 1, L.warm);
    k.art(14, 20, 0, ['.####.', '#...##', '...#.#', '..#..#', '.#....', '#.....'], { '#': C.steel });
  }),
  scene('gomint', 'GoMint', '#5CFFC0', 'glow', ['GoMint'], (k) => {
    k.land('stone').cone(12, 12, 9, 7, 1, C.brick);
    for (let z = 0; z < 8; z++) k.cyl(12, 12, z, 4 + z / 3, 1, C.brick);
    k.cyl(12, 12, 8, 5, 1, C.dirt);
    for (const [x, y, h] of [
      [12, 12, 10],
      [9, 14, 6],
      [15, 10, 7],
      [15, 15, 5],
    ]) {
      k.box(x, y, 8, 1, 1, h, C.green);
      for (let z = 2; z < h; z += 3)
        k.box(x - 2, y, 8 + z, 5, 1, 1, C.teal)
          .box(x, y - 2, 8 + z, 1, 5, 1, C.teal)
          .lit(x + 2, y + 1, 9 + z)
          .lit(x - 2, y + 1, 9 + z);
      k.cyl(x, y, 8 + h, 1, 1, C.teal, true);
    }
  }),
  scene('waterdog', 'WaterdogPE', '#5AB4FF', 'deep', ['Waterdog PE', 'WaterdogPE', 'Waterdog'], (k) => {
    k.sea().box(3, 5, -1, 17, 10, 1, C.sand);
    k.beast(5, 8, 0, C.plank, 9, 4)
      .box(14, 8, 10, 1, 1, 3, C.wood)
      .box(14, 11, 10, 1, 1, 3, C.wood)
      .box(14, 8, 5, 1, 4, 1, C.blue, true);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 8 - r * 2; i++) k.lit(8 + r + i, 18 + r * 2, -1);
  }),
  scene('curseforge', 'CurseForge', '#F16436', 'embers', ['CurseForge Generic', 'CurseForge'], (k) => {
    k.land('ash').box(5, 6, 0, 15, 12, 3, C.slate).box(8, 8, 3, 9, 8, 4, C.stone).box(4, 5, 7, 18, 13, 3, C.metal);
    k.cyl(12, 11, 10, 4, 2, C.stone, true)
      .lit(10, 10, 12, 5, 4, 3)
      .lit(11, 11, 15, 3, 2, 3)
      .lit(12, 11, 18, 1, 1, 3)
      .lit(9, 13, 12, 1, 1, 4)
      .lit(16, 10, 12, 1, 1, 3);
    k.crate(2, 20, 0, 3).crate(20, 20, 0, 3);
  }),
  scene('modrinth', 'Modrinth', '#1BD96A', 'rings', ['Modrinth Generic', 'Modrinth'], (k) => {
    k.land('stone').box(8, 10, 0, 10, 5, 2, C.slate);
    k.ring(12, 11, 11, 9, 2, C.green, true, 2).ring(12, 11, 11, 5, 1, C.green, true, 2);
    k.line(12, 12, 11, 20, 12, 13, C.green, true)
      .line(12, 12, 11, 6, 12, 17, C.green, true)
      .line(12, 12, 11, 10, 12, 3, C.green, true);
  }),
  scene('ftb', 'Feed The Beast', '#E8554D', 'glow', ['FTB Server', 'Feed The Beast', 'FTB'], (k) => {
    k.land('grass')
      .box(5, 5, 0, 15, 12, 6, C.purple)
      .box(5, 5, 6, 15, 6, 6, C.black)
      .box(5, 5, 12, 15, 12, 5, C.purple);
    for (let i = 0; i < 15; i += 2) k.box(5 + i, 16, 6, 1, 1, 2, C.white).box(5 + i, 16, 10, 1, 1, 2, C.white);
    for (let i = 0; i < 12; i += 2) k.box(19, 5 + i, 6, 1, 1, 2, C.white).box(19, 5 + i, 10, 1, 1, 2, C.white);
    k.lit(7, 16, 13, 3, 1, 2)
      .lit(14, 16, 13, 3, 1, 2)
      .lit(19, 9, 13, 1, 3, 2)
      .box(6, 6, 17, 2, 2, 3, C.bone)
      .box(17, 6, 17, 2, 2, 3, C.bone);
    k.crate(8, 20, 0, 3).crate(14, 20, 0, 3, C.yellow);
  }),
  scene('tekkit', 'Tekkit', '#FFD23C', 'smoke', ['Tekkit', 'Tekkit Main'], (k) => {
    k.land('field');
    quarry(k);
    k.box(19, 5, 0, 5, 5, 6, C.orange)
      .lit(20, 9, 2, 3, 1, 2)
      .box(19, 13, 0, 4, 4, 4, C.slate)
      .lit(20, 16, 1, 2, 1, 1)
      .crate(8, 21, 0, 3);
  }),
  scene('tekkit-2', 'Tekkit 2', '#4CE0FF', 'nebula', ['Tekkit 2'], (k) => {
    k.land('grass').rocket(7, 8, 3, 13).box(3, 4, 0, 9, 9, 2, C.slate).mast(12, 4, 0, 3, 17, C.red);
    for (const [x, y] of [
      [16, 5],
      [16, 12],
      [8, 18],
      [16, 19],
    ])
      k.box(x + 2, y + 2, 0, 1, 1, 3, C.dark)
        .box(x, y, 3, 6, 5, 1, C.blue)
        .lit(x + 1, y + 1, 3, 1, 3, 1)
        .lit(x + 4, y + 1, 3, 1, 3, 1);
  }),
  scene('tekkit-classic', 'Tekkit Classic', '#FF4A4A', 'rays', ['Tekkit Classic'], (k) => {
    k.land('stone').box(5, 5, 0, 16, 16, 2, C.slate).box(7, 7, 2, 12, 12, 2, C.dark);
    k.box(9, 9, 4, 8, 8, 8, C.black)
      .lit(10, 16, 5, 6, 1, 1)
      .lit(10, 16, 10, 6, 1, 1)
      .lit(16, 10, 5, 1, 6, 1)
      .lit(16, 10, 10, 1, 6, 1)
      .lit(11, 11, 15, 4, 4, 4);
    for (const [x, y] of [
      [5, 5],
      [20, 5],
      [5, 20],
      [20, 20],
    ])
      k.box(x, y, 2, 1, 1, 6, C.red).lit(x, y, 8, 1, 1, 2);
  }),
  scene('tekkit-legends', 'Tekkit Legends', '#8CFF5A', 'smoke', ['Tekkit Legends'], (k) => {
    k.land('concrete');
    for (let z = 0; z < 15; z++) k.tube(7, 8, z, 5 - Math.round(Math.sin((z / 14) * Math.PI) * 1.6), 1, C.light);
    k.cyl(7, 8, 12, 3, 1, C.white, true)
      .dome(18, 11, 0, 6, C.steel, true)
      .box(8, 18, 0, 10, 5, 5, C.slate)
      .lit(9, 22, 2, 2, 1, 2)
      .lit(13, 22, 2, 2, 1, 2);
  }),
  scene('tekkit-smp', 'Tekkit SMP', '#FFB03C', 'glow', ['Tekkit SMP'], (k) => {
    k.land('grass').house(3, 4, 0, 8, 7, 5, C.brick).house(15, 4, 0, 7, 7, 4, C.stone);
    for (let i = 0; i < 20; i++) k.box(3 + i, 15, 1, 1, 2, 1, i % 3 ? C.metal : C.stone, i % 3 === 0);
    k.box(12, 13, 0, 3, 6, 6, C.metal)
      .lit(12, 18, 3, 3, 1, 1)
      .box(6, 11, 1, 1, 4, 1, C.metal)
      .box(18, 11, 1, 1, 4, 1, C.metal)
      .crate(4, 19, 0, 3)
      .crate(18, 19, 0, 4);
  }),
  scene('hexxit', 'Hexxit', '#D9A83E', 'moon', ['Hexxit', 'Hexxit II'], (k) => {
    k.land('grass')
      .box(3, 3, 0, 10, 10, 13, C.stone)
      .wall(2, 2, 13, 12, 12, 1, C.stone)
      .lit(6, 12, 7, 1, 1, 3)
      .lit(12, 6, 7, 1, 1, 3)
      .box(6, 12, 0, 4, 1, 5, C.black);
    k.box(15, 15, 0, 8, 5, 3, C.wood).box(15, 15, 3, 8, 5, 2, C.plank).lit(15, 19, 3, 8, 1, 1).lit(18, 19, 2, 2, 1, 2);
    k.art(5, 21, 0, ['..#..', '..#..', '..#..', '..#..', '..#..', '..#..', '#####', '..w..', '..w..'], {
      '#': C.steel,
      w: C.wood,
    });
  }),
  scene('b-team', 'Attack of the B-Team', '#7CFF5A', 'toxic', ['Attack of the B-Team'], (k) => {
    k.land('concrete').box(2, 4, 0, 10, 4, 5, C.steel);
    for (let z = 0; z < 7; z++) k.cyl(6, 6, 5 + z, 3 - z * 0.35, 1, C.ice, z < 4);
    k.box(6, 6, 12, 1, 1, 3, C.ice)
      .cyl(20, 6, 0, 3, 11, C.steel)
      .cyl(20, 6, 3, 3, 6, C.teal, true)
      .cyl(20, 6, 11, 3, 1, C.metal);
    k.box(9, 14, 4, 7, 6, 6, C.white)
      .box(16, 15, 7, 4, 4, 5, C.white)
      .box(20, 16, 8, 2, 2, 1, C.orange)
      .box(17, 16, 12, 2, 2, 1, C.red)
      .lit(18, 18, 10)
      .box(10, 16, 0, 1, 1, 4, C.orange)
      .box(14, 16, 0, 1, 1, 4, C.orange)
      .box(10, 19, 5, 5, 2, 4, C.white);
  }),
  scene('blightfall', 'Blightfall', '#A64DFF', 'toxic', ['Blightfall'], (k) => {
    k.land('alien').hill(8, 8, 7, 7, C.purple).crystal(8, 8, 9, true, 6).crystal(17, 6, 7).crystal(5, 17, 6);
    k.dead(18, 15, 9, C.purple)
      .dead(12, 19, 6, C.purple)
      .pool(19, 20, 3, C.purple, true)
      .box(13, 12, 0, 3, 3, 4, C.steel)
      .lit(14, 14, 2, 1, 1, 1, L.cyan);
  }),
  scene(
    'gregtech',
    'GregTech: New Horizons',
    '#FFB347',
    'smoke',
    ['GregTech:New Horizons', 'GTNH', 'GT New Horizons'],
    (k) => {
      k.land('steel')
        .box(4, 4, 0, 9, 9, 3, C.metal)
        .box(5, 5, 3, 7, 7, 7, C.orange, true)
        .box(4, 4, 10, 9, 9, 3, C.metal);
      for (const z of [4, 6, 8]) k.box(4, 4, z, 9, 9, 1, C.brick);
      k.cyl(18, 7, 0, 3, 15, C.brick).cyl(18, 7, 15, 2, 1, C.black, L.fire).box(13, 7, 5, 3, 2, 2, C.steel);
      k.box(5, 17, 0, 6, 5, 6, C.steel)
        .lit(6, 21, 3, 4, 1, 2, L.cyan)
        .box(14, 16, 0, 8, 6, 4, C.slate)
        .lit(15, 21, 1, 2, 1, 2)
        .lit(19, 21, 1, 2, 1, 2)
        .lit(21, 18, 1, 1, 2, 2);
    },
  ),
  scene('pack-1-12-2', 'The 1.12.2 Pack', '#64B5FF', 'glow', ['The 1.12.2 Pack'], (k) => {
    k.land('grass');
    pack(k, ['.#..#.##', '##.##..#', '.#..#.#.', '.#..#.##']);
    k.tree(21, 6, 4, 2).lit(4, 21, 0, 12, 1, 1);
  }),
  scene('pack-1-7-10', 'The 1.7.10 Pack', '#FF8AC4', 'glow', ['The 1.7.10 Pack'], (k) => {
    k.land('sand');
    pack(k, ['.#..###', '##...#.', '.#..#..', '.#.#...', '.#.#...']);
    k.palm(21, 7, 8).lit(4, 21, 0, 12, 1, 1);
  }),
  scene('puck', 'Puck', '#8FE3FF', 'snow', ['Puck'], (k) => {
    k.land('ice').cyl(11, 11, 0, 7, 4, C.black).cyl(11, 11, 4, 6, 1, C.dark).tube(11, 11, 4, 4, 1, C.stone, true);
    k.line(23, 4, 14, 17, 18, 0, C.plank)
      .box(10, 18, 0, 8, 2, 2, C.plank)
      .lit(3, 20, -1, 8, 1, 1)
      .lit(22, 12, -1, 1, 8, 1);
  }),
];
