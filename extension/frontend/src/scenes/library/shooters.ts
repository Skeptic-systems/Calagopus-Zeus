import { C, type Kit, L } from '../kit.ts';
import { type RGB } from '../math.ts';
import { type Scene, scene } from '../types.ts';

/** Sandbag wall. */
const bags = (k: Kit, x: number, y: number, len: number, axis: 'x' | 'y' = 'x', h = 3) => {
  for (let z = 0; z < h; z++)
    for (let i = 0; i < len; i++)
      k.put(axis === 'x' ? x + i : x, axis === 'x' ? y : y + i, z, (i + z) % 2 ? C.sand : C.bone);
};

/** Desert archway with walls, the classic bomb map. */
const dustGate = (k: Kit, wall: RGB = C.sand) => {
  k.box(3, 5, 0, 19, 4, 11, wall)
    .box(3, 5, 11, 19, 4, 1, C.wood)
    .clear(9, 5, 0, 6, 4, 7)
    .box(3, 9, 0, 3, 11, 8, wall)
    .box(3, 9, 8, 3, 11, 1, C.wood);
};

const bomb = (k: Kit, x: number, y: number, z = 0) => {
  k.box(x, y, z, 7, 5, 3, C.dark)
    .box(x, y, z + 3, 2, 5, 1, C.yellow)
    .box(x + 5, y, z + 3, 2, 5, 1, C.yellow)
    .lit(x + 2, y + 1, z + 3, 3, 2, 1, L.red)
    .lit(x + 3, y + 4, z + 1);
};

const crowbar = (k: Kit, x: number, y: number, z: number, c: RGB = C.red) =>
  k.art(
    x,
    y,
    z,
    [
      '.###..',
      '##.##.',
      '#...#.',
      '....#.',
      '....#.',
      '....#.',
      '....#.',
      '....#.',
      '....#.',
      '....#.',
      '...##.',
      '...#..',
    ],
    { '#': c },
    2,
  );

/** The lambda in a ring. */
const lambda = (k: Kit, x: number, y: number, z: number, c: RGB = C.orange) =>
  k.art(
    x,
    y,
    z,
    [
      '...#####...',
      '..#.....#..',
      '.#.##....#.',
      '#...##....#',
      '#....#....#',
      '#...###...#',
      '#...#.#...#',
      '.#.##.##.#.',
      '..#.....#..',
      '...#####...',
    ],
    { '#': [c, true] },
    2,
  );

const barracks = (k: Kit, x: number, y: number, c: RGB = C.green) => {
  k.box(x, y, 0, 11, 7, 3, c);
  for (let i = 0; i < 4; i++) k.box(x, y + i, 3 + i, 11, 7 - i * 2, 1, C.dark);
  k.lit(x + 2, y + 6, 1, 2, 1, 1)
    .lit(x + 7, y + 6, 1, 2, 1, 1)
    .box(x + 10, y + 2, 0, 1, 3, 3, C.black);
};

const soldiers = (k: Kit, spots: [number, number][], c: RGB = C.green, helmet: RGB = C.dark) => {
  for (const [x, y] of spots)
    k.person(x, y, c)
      .box(x, y, 7, 3, 1, 1, helmet)
      .box(x + 1, y + 1, 3, 4, 1, 1, C.black);
};

const arena = (k: Kit, c: RGB) => {
  k.box(2, 2, 0, 22, 22, 1, C.slate).cyl(12, 12, 1, 6, 2, C.stone).cyl(12, 12, 3, 4, 1, c, true);
  for (const [x, y] of [
    [3, 3],
    [20, 3],
    [3, 20],
  ])
    k.box(x, y, 1, 3, 3, 11, C.stone).box(x, y, 12, 3, 3, 1, c, true);
};

export const shooters: Scene[] = [
  scene(
    'counter-strike-2',
    'Counter-Strike 2',
    '#F2A93B',
    'smoke',
    ['Counter-Strike 2', 'CS2', 'Counter-Strike: Global Offensive', 'CSGO'],
    (k) => {
      k.land('desert');
      dustGate(k);
      bomb(k, 13, 15);
      k.crate(18, 10, 0, 4).crate(18, 10, 4, 3).lit(8, 9, 8, 1, 1, 1).lit(16, 9, 8);
    },
  ),
  scene('counter-strike-source', 'Counter-Strike: Source', '#FFC46A', 'sun', ['Counter-Strike: Source'], (k) => {
    k.land('desert');
    dustGate(k, C.bone);
    k.crate(9, 14, 0, 5).crate(14, 14, 0, 5).crate(11, 14, 5, 5).lit(8, 9, 7).lit(16, 9, 7).barrel(20, 20);
  }),
  scene(
    'counter-strike-1-6',
    'Counter-Strike 1.6',
    '#D9C04C',
    'glow',
    ['Counter Strike 1.6 - Vanilla', 'Counter-Strike 1.6', 'Counter-Strike'],
    (k) => {
      k.land('sand').box(3, 4, 0, 19, 3, 9, C.brick).box(3, 4, 9, 19, 3, 1, C.stone).box(8, 7, 0, 9, 1, 6, C.metal);
      for (let i = 0; i < 4; i++) k.box(8, 7, 1 + i * 2, 9, 1, 1, C.steel);
      k.lit(12, 7, 7, 1, 1, 1).crate(4, 12, 0, 5).crate(5, 12, 5, 4).crate(18, 11, 0, 4);
      bomb(k, 12, 18);
    },
  ),
  scene(
    'counter-strike-1-6-rehlds',
    'Counter-Strike 1.6 (ReHLDS)',
    '#7FD0FF',
    'grid',
    ['Counter Strike 1.6 - ReHLDS'],
    (k) => {
      k.land('sand').rack(4, 4, 13).crate(13, 5, 0, 5).crate(18, 5, 0, 4).crate(14, 5, 5, 4);
      bomb(k, 9, 16);
      k.gear(19, 18, 4, 3);
    },
  ),
  scene('cs2d', 'CS2D', '#9ED65A', 'glow', ['CS2D'], (k) => {
    k.box(2, 2, -1, 22, 22, 1, C.sand)
      .box(2, 2, -3, 22, 22, 2, C.dirt)
      .box(2, 2, 0, 22, 2, 2, C.brick)
      .box(2, 2, 0, 2, 22, 2, C.brick)
      .box(9, 9, 0, 7, 2, 2, C.brick)
      .box(14, 9, 0, 2, 9, 2, C.brick);
    k.cyl(7, 17, 0, 2, 1, C.green)
      .cyl(7, 17, 1, 1, 1, C.skin)
      .box(8, 15, 1, 5, 1, 1, C.black)
      .lit(13, 15, 1, 1, 1, 1, L.fire)
      .cyl(19, 7, 0, 2, 1, C.blue)
      .cyl(19, 7, 1, 1, 1, C.dark)
      .crate(18, 19, 0, 3)
      .lit(5, 6, 0, 3, 3, 1);
  }),
  scene('garrys-mod', "Garry's Mod", '#4C9BFF', 'glow', ['Garrys Mod', "Garry's Mod"], (k) => {
    k.land('concrete').box(5, 6, 0, 14, 11, 12, C.blue).box(5, 6, 12, 14, 11, 1, C.steel);
    k.art(8, 17, 2, ['.######.', '##....##', '##......', '##..####', '##....##', '##....##', '.######.', '.....##.'], {
      '#': [C.white, L.white],
    });
    k.cyl(21, 18, 0, 1, 5, C.red)
      .ball(21, 18, 6, 1, C.white)
      .box(4, 20, 0, 5, 3, 3, C.white)
      .line(9, 21, 2, 15, 21, 5, C.metal)
      .lit(15, 21, 5, 1, 1, 1);
  }),
  scene('modiverse', 'Modiverse', '#C98CFF', 'grid', ['Modiverse'], (k) => {
    k.land('concrete')
      .box(4, 4, 0, 6, 6, 6, C.purple)
      .box(12, 5, 0, 5, 5, 5, C.teal)
      .box(6, 6, 6, 5, 5, 5, C.pink)
      .cone(20, 8, 0, 3, 7, C.orange)
      .ball(19, 18, 3, 3, C.yellow)
      .ring(8, 18, 4, 4, 1, C.steel, true, 2)
      .lit(13, 14, 0, 3, 3, 1);
  }),
  scene(
    'half-life-2',
    'Half-Life 2: Deathmatch',
    '#FF9A3C',
    'glow',
    ['Half-Life 2: Deathmatch', 'Half-Life 2'],
    (k) => {
      k.land('concrete').box(4, 4, 0, 5, 5, 22, C.dark).lit(8, 6, 4, 1, 1, 16, L.cyan).lit(6, 8, 8, 1, 1, 12, L.cyan);
      lambda(k, 9, 15, 3);
      k.box(9, 14, 0, 11, 3, 3, C.slate).barrel(20, 6, 0, C.red).barrel(18, 8, 0, C.red).crate(4, 18, 0, 3);
    },
  ),
  scene('black-mesa', 'Black Mesa', '#FF7A3C', 'sun', ['Black Mesa'], (k) => {
    k.land('desert').box(4, 3, 0, 18, 10, 9, C.rust).box(5, 4, 9, 16, 8, 3, C.brick).box(6, 5, 12, 13, 6, 1, C.rust);
    k.box(8, 13, 0, 10, 2, 8, C.steel).box(9, 14, 0, 8, 1, 6, C.dark).lit(9, 14, 6, 8, 1, 1);
    for (let i = 0; i < 4; i++) k.put(9 + i * 2, 14, 1, C.yellow);
    k.road('y', 12, 3, C.dark, true).box(20, 17, 0, 2, 2, 6, C.metal).lit(20, 17, 6, 2, 2, 1, L.green);
  }),
  scene('sourcecoop', 'SourceCoop', '#FFB04C', 'rings', ['SourceCoop'], (k) => {
    k.land('concrete');
    lambda(k, 7, 6, 4);
    k.box(7, 4, 0, 11, 3, 4, C.slate);
    k.figure(3, 14, C.orange, C.skin, C.orange).figure(14, 15, C.blue, C.dark, C.dark, L.cyan);
  }),
  scene('sven-coop', 'Sven Co-op', '#6FE05A', 'toxic', ['Sven Co-op'], (k) => {
    k.land('concrete').box(3, 4, 0, 8, 2, 13, C.metal).lit(4, 5, 2, 6, 1, 9);
    k.ball(16, 9, 4, 4, C.orange)
      .lit(16, 13, 5, 2, 1, 2)
      .lit(20, 9, 5, 1, 2, 2)
      .box(13, 9, 0, 1, 1, 3, C.orange)
      .box(19, 12, 0, 1, 1, 3, C.orange)
      .ball(16, 9, 9, 1, C.red);
    crowbar(k, 6, 19, 0);
    k.person(13, 18, C.orange);
  }),
  scene(
    'hlds',
    'Half-Life Engine',
    '#FFAA3C',
    'glow',
    ['Custom HLDS Engine Game', 'Half-Life Deathmatch', 'Half-Life'],
    (k) => {
      k.land('concrete').rack(4, 4, 15, C.slate, 7, 6);
      lambda(k, 12, 12, 2);
      k.box(12, 11, 0, 11, 3, 2, C.slate).crate(6, 17, 0, 4);
    },
  ),
  scene('rehlds', 'Half-Life Engine (ReHLDS)', '#5AD8FF', 'glow', ['Custom ReHLDS Engine Game'], (k) => {
    k.land('concrete').rack(4, 4, 15, C.slate, 7, 6);
    lambda(k, 12, 12, 2, C.teal);
    k.box(12, 11, 0, 11, 3, 2, C.slate).gear(7, 19, 4, 3, C.steel);
  }),
  scene(
    'source-engine',
    'Source Engine',
    '#FF8C3C',
    'glow',
    ['Custom Source Engine Game', 'Custom Source Engine'],
    (k) => {
      k.land('concrete')
        .cyl(12, 11, 0, 8, 2, C.slate)
        .ring(12, 10, 10, 8, 2, C.steel, false, 3)
        .cyl(12, 13, 5, 1, 1, C.red);
      k.art(
        7,
        13,
        5,
        [
          '...######..',
          '..##...##..',
          '..##.......',
          '...####....',
          '......###..',
          '.......##..',
          '..##...##..',
          '...#####...',
        ],
        { '#': [C.orange, true] },
        2,
      );
      k.lamp(3, 19, 5).lamp(20, 19, 5);
    },
  ),
  scene('team-fortress-2', 'Team Fortress 2', '#FF6A4C', 'glow', ['Team Fortress 2', 'TF2'], (k) => {
    k.land('desert')
      .house(3, 3, 0, 8, 7, 6, C.red, C.brick, L.warm)
      .house(15, 3, 0, 7, 7, 6, C.blue, C.slate, L.cyan)
      .box(11, 9, 0, 4, 9, 1, C.plank);
    k.line(4, 21, 0, 6, 19, 4, C.metal)
      .line(8, 21, 0, 6, 19, 4, C.metal)
      .box(4, 17, 4, 5, 4, 4, C.red)
      .box(9, 18, 5, 4, 1, 2, C.metal)
      .lit(6, 20, 6)
      .crate(17, 17, 0, 4, C.metal)
      .lit(18, 20, 1, 2, 1, 2, L.green);
  }),
  scene('team-fortress-2-classic', 'Team Fortress 2 Classic', '#5AA8FF', 'glow', ['Team Fortress 2 Classic'], (k) => {
    k.land('desert').cyl(12, 11, 0, 7, 1, C.metal).cyl(12, 11, 1, 5, 1, C.white, true).house(3, 3, 0, 6, 5, 6, C.brick);
    k.figure(3, 15, C.green, C.skin).figure(14, 15, C.yellow, C.skin).mast(20, 4, 0, 2, 14, C.wood);
  }),
  scene('open-fortress', 'Open Fortress', '#C65AFF', 'nebula', ['Open Fortress'], (k) => {
    k.land('concrete');
    arena(k, C.purple);
    k.figure(8, 12, C.purple, C.black, C.dark, L.green, 4);
  }),
  scene('left-4-dead', 'Left 4 Dead', '#5FE07A', 'fog', ['Left 4 Dead'], (k) => {
    k.land('ash')
      .box(4, 4, 0, 16, 9, 9, C.brick)
      .box(3, 3, 9, 18, 11, 1, C.stone)
      .box(9, 12, 0, 6, 1, 8, C.red)
      .box(10, 13, 5, 4, 1, 1, C.metal)
      .lit(10, 12, 6, 4, 1, 1, L.warm);
    k.art(4, 13, 2, ['.#.', '###', '.#.'], { '#': [C.white, true] });
    for (const [x, y] of [
      [4, 18],
      [9, 20],
      [15, 18],
      [20, 16],
    ])
      k.person(x, y, C.dark, 0, C.green);
  }),
  scene('left-4-dead-2', 'Left 4 Dead 2', '#7FFF5A', 'rain', ['Left 4 Dead 2'], (k) => {
    k.land('swamp').house(3, 4, 0, 9, 8, 6, C.plank, C.rust, L.warm).pool(17, 19, 5, C.teal);
    k.art(
      14,
      8,
      0,
      ['..#.#.', '..#.#.', '..#.##', '#.####', '#.####', '######', '.#####', '.#####', '..####', '..####', '..####'],
      { '#': [70, 110, 62] },
      3,
    ).lit(16, 8, 11, 1, 1, 1);
    k.dead(21, 5, 13).person(6, 18, C.yellow).person(11, 19, C.dark, 0, C.green);
  }),
  scene('killing-floor-2', 'Killing Floor 2', '#FF3344', 'storm', ['Killing Floor 2'], (k) => {
    k.land('ash')
      .wall(3, 3, 0, 19, 3, 8, C.stone)
      .box(3, 6, 0, 3, 14, 5, C.stone)
      .lit(8, 5, 4, 3, 1, 2)
      .lit(15, 5, 4, 3, 1, 2);
    k.figure(9, 12, C.brick, C.bone, C.brick, L.fire)
      .box(18, 14, 6, 6, 1, 3, C.metal)
      .box(7, 14, 6, 1, 6, 1, C.steel)
      .pool(15, 21, 3, C.red, true);
  }),
  scene('no-more-room-in-hell', 'No More Room in Hell', '#D05A4C', 'embers', ['nmrih', 'No More Room in Hell'], (k) => {
    k.land('ash').block(3, 3, 0, 8, 8, 14, C.stone, L.fire, 0.35).portal(14, 6, 0, 8, 10, C.brick, L.red);
    for (const [x, y] of [
      [4, 15],
      [9, 18],
      [14, 15],
      [18, 18],
      [6, 21],
    ])
      k.person(x, y, C.dark, 0, C.bone);
  }),
  scene('contagion', 'Contagion', '#9BE03C', 'toxic', ['Contagion'], (k) => {
    k.land('asphalt').tent(4, 4, 9, 8, C.white, L.white).box(15, 5, 0, 7, 5, 5, C.steel).lit(16, 9, 2, 5, 1, 1);
    k.cyl(12, 18, 0, 5, 1, C.yellow)
      .lit(12, 18, 1, 1, 1, 1)
      .lit(9, 16, 1, 2, 2, 1)
      .lit(14, 16, 1, 2, 2, 1)
      .lit(11, 21, 1, 3, 1, 1)
      .barrel(4, 17, 0, C.yellow)
      .barrel(6, 20, 0, C.yellow)
      .person(20, 15, C.yellow, 0, C.white);
  }),
  scene('nazi-zombies-portable', 'Nazi Zombies: Portable', '#6FD8FF', 'fog', ['Nazi Zombies: Portable'], (k) => {
    k.land('ash').box(3, 3, 0, 15, 11, 9, C.stone).box(2, 2, 9, 17, 13, 1, C.dark);
    for (const x of [5, 12]) {
      k.lit(x, 13, 3, 4, 1, 4);
      for (const z of [3, 5]) k.box(x, 14, z, 4, 1, 1, C.plank);
    }
    k.person(6, 18, C.green, 0, C.green)
      .person(14, 17, C.green, 0, C.green)
      .box(20, 14, 0, 4, 4, 9, C.red)
      .lit(20, 17, 4, 4, 1, 3);
  }),
  scene('plutonium-t5', 'Plutonium T5', '#FF9A4C', 'fog', ['Plutonium T5', 'Call of Duty: Black Ops'], (k) => {
    k.land('concrete')
      .box(4, 4, 0, 15, 9, 7, C.brick)
      .box(4, 4, 7, 15, 2, 6, C.brick)
      .lit(8, 5, 9, 6, 1, 3)
      .box(8, 12, 0, 6, 1, 5, C.black);
    k.cyl(20, 17, 0, 3, 1, C.metal)
      .lit(18, 17, 1, 1, 1, 7)
      .lit(22, 17, 1, 1, 1, 7)
      .lit(18, 17, 8, 5, 1, 1)
      .person(5, 18, C.dark, 0, C.green)
      .person(11, 17, C.dark, 0, C.green);
  }),
  scene('plutonium-t6', 'Plutonium T6', '#FF6A2A', 'embers', ['Plutonium T6', 'Call of Duty: Black Ops II'], (k) => {
    k.land('ash').box(3, 7, 1, 18, 7, 8, C.steel).box(3, 13, 5, 18, 1, 3, C.dark);
    for (let i = 0; i < 5; i++) k.lit(4 + i * 3, 13, 5, 2, 1, 2, L.warm);
    k.box(20, 8, 4, 1, 5, 4, C.dark)
      .lit(20, 7, 2, 1, 1, 1, L.white)
      .lit(20, 13, 2, 1, 1, 1, L.white)
      .box(5, 14, 0, 3, 1, 3, C.black)
      .box(15, 14, 0, 3, 1, 3, C.black)
      .pool(6, 20, 3, C.red, true)
      .pool(19, 20, 2, C.red, true)
      .person(12, 19, C.dark, 0, C.green);
  }),
  scene('iw4x', 'IW4x', '#8FD06A', 'storm', ['IW4x', 'Modern Warfare 2'], (k) => {
    k.land('field').heli(5, 9, 9, C.dark).box(4, 17, 0, 8, 5, 4, C.steel).box(4, 17, 4, 8, 5, 1, C.dark);
    bags(k, 14, 18, 8);
    soldiers(k, [
      [15, 15],
      [19, 14],
    ]);
    k.lit(6, 21, 1, 2, 1, 2).lit(12, 11, 4, 1, 1, 3, L.red);
  }),
  scene('arma-3', 'Arma 3', '#B8C85A', 'sun', ['Arma 3'], (k) => {
    k.land('field')
      .box(3, 3, 0, 13, 9, 1, C.dark)
      .floor(7, 5, 0, ['#...#', '#...#', '#####', '#...#', '#...#'], { '#': [C.white, true] });
    k.heli(2, 8, 5, C.green);
    k.tank(9, 16, [92, 92, 62]);
    k.mast(20, 4, 0, 2, 11, C.metal);
  }),
  scene('arma-reforger', 'Arma Reforger', '#D8A85A', 'fog', ['Arma Reforger'], (k) => {
    k.land('field')
      .truck(4, 13, C.green, [84, 90, 62], 17)
      .pine(4, 5, 11)
      .pine(9, 3, 9)
      .tent(14, 3, 8, 7, C.green, L.warm);
    bags(k, 3, 21, 9);
    k.flag(21, 11, 9, C.blue);
  }),
  scene('squad', 'Squad', '#7FA8FF', 'smoke', ['Squad'], (k) => {
    k.land('field').box(4, 4, 0, 9, 7, 4, C.sand).box(5, 5, 4, 7, 5, 2, C.dark).lit(6, 10, 2, 5, 1, 1);
    bags(k, 3, 13, 11);
    bags(k, 13, 3, 10, 'y');
    k.mast(15, 4, 0, 2, 13, C.metal);
    soldiers(k, [
      [5, 17],
      [10, 18],
      [15, 17],
      [19, 14],
    ]);
  }),
  scene('post-scriptum', 'Post Scriptum', '#D0B070', 'smoke', ['Post Scriptum', 'Squad 44'], (k) => {
    k.land('mud').plane(5, 10, 13, C.green, 14).box(3, 4, 0, 8, 6, 5, C.stone).clear(8, 6, 3, 3, 4, 2);
    k.box(13, 17, 0, 1, 1, 4, C.metal)
      .box(12, 17, 4, 9, 2, 2, C.metal)
      .box(14, 15, 0, 1, 6, 5, C.green)
      .cyl(13, 20, 1, 1, 1, C.black);
    bags(k, 4, 20, 8);
    k.lit(21, 17, 4, 1, 2, 2, L.fire);
  }),
  scene('battalion', 'BATTALION: Legacy', '#E0B85A', 'rain', ['BATTALION: Legacy', 'Battalion 1944'], (k) => {
    k.land('mud').house(3, 3, 0, 9, 8, 7, C.stone, C.brick, L.warm).clear(9, 8, 6, 4, 4, 9);
    k.tank(8, 15, C.green).box(20, 4, 0, 1, 1, 9, C.wood).box(18, 4, 7, 5, 1, 1, C.wood);
    for (const x of [15, 18]) k.line(x - 1, 11, 0, x + 1, 11, 3, C.metal).line(x + 1, 11, 0, x - 1, 11, 3, C.metal);
  }),
  scene('day-of-defeat', 'Day of Defeat: Source', '#C8B878', 'fog', ['Day of Defeat: Source', 'Day of Defeat'], (k) => {
    k.land('mud')
      .house(3, 4, 0, 7, 7, 8, C.bone, C.brick, L.warm)
      .house(14, 3, 0, 7, 7, 6, C.stone, C.slate, L.warm)
      .box(10, 6, 0, 4, 3, 3, C.stone);
    bags(k, 6, 15, 9);
    bags(k, 15, 15, 5, 'y');
    k.flag(12, 18, 11, C.red);
    soldiers(k, [[7, 17]]);
  }),
  scene('medal-of-honor', 'Medal of Honor: Allied Assault', '#B8C8D8', 'smoke', ['mohaa', 'Medal of Honor'], (k) => {
    k.sea([44, 62, 78])
      .box(3, 3, -1, 19, 9, 1, C.sand)
      .hill(8, 4, 5, 6, C.sand)
      .box(5, 4, 5, 7, 5, 4, C.stone)
      .lit(6, 8, 7, 5, 1, 1, L.fire);
    for (const x of [14, 18]) k.line(x - 1, 9, 0, x + 1, 9, 3, C.metal).line(x + 1, 9, 0, x - 1, 9, 3, C.metal);
    k.box(6, 16, -1, 12, 6, 3, C.steel).clear(7, 17, 0, 10, 4, 2).box(6, 14, -1, 12, 2, 1, C.steel);
    soldiers(k, [
      [8, 18],
      [13, 18],
    ]);
  }),
  scene('et-legacy', 'ET: Legacy', '#E07A3C', 'smoke', ['ET Legacy', 'Wolfenstein: Enemy Territory'], (k) => {
    k.land('snow')
      .box(3, 4, 0, 10, 7, 7, C.stone)
      .box(2, 3, 7, 12, 9, 1, C.slate)
      .lit(5, 10, 3, 6, 1, 1)
      .box(16, 4, 0, 2, 2, 16, C.metal)
      .line(17, 7, 14, 22, 7, 15, C.steel)
      .ring(17, 6, 15, 3, 1, C.steel, true);
    k.tank(5, 15, C.steel);
  }),
  scene(
    'americas-army',
    "America's Army: Proving Grounds",
    '#8FB05A',
    'glow',
    ["America's Army: Proving Grounds"],
    (k) => {
      k.land('field');
      barracks(k, 3, 3);
      k.wall(16, 4, 0, 6, 1, 7, C.wood).line(18, 5, 6, 18, 8, 0, C.bone);
      for (let i = 0; i < 4; i++) k.box(4 + i * 4, 15, 0, 1, 5, 2, C.wood).box(4 + i * 4, 15, 2, 3, 1, 1, C.wood);
      k.art(19, 19, 0, ['.###.', '#.#.#', '#####', '.###.', '..#..', '..#..'], { '#': C.white })
        .lit(21, 20, 4)
        .flag(13, 12, 12, C.red);
    },
  ),
  scene('ground-branch', 'Ground Branch', '#7FE0A8', 'moon', ['Ground Branch'], (k) => {
    k.land('night')
      .box(4, 4, 0, 12, 9, 6, C.stone)
      .box(3, 3, 6, 14, 11, 1, C.dark)
      .lit(8, 12, 0, 3, 1, 4)
      .box(20, 6, 0, 1, 1, 10, C.metal)
      .lit(19, 7, 10, 3, 1, 1);
    soldiers(
      k,
      [
        [5, 16],
        [10, 17],
        [15, 16],
      ],
      C.dark,
      C.black,
    );
    for (const [x, y] of [
      [5, 16],
      [10, 17],
      [15, 16],
    ])
      k.lit(x, y + 1, 6, 1, 1, 1, L.green).lit(x + 2, y + 1, 6, 1, 1, 1, L.green);
  }),
  scene('harsh-doorstop', 'Operation: Harsh Doorstop', '#D89A4C', 'smoke', ['Operation Harsh Doorstop'], (k) => {
    k.land('desert').box(3, 5, 0, 17, 3, 11, C.sand).clear(8, 6, 0, 5, 2, 8).box(8, 5, 0, 5, 1, 8, C.dark, true);
    k.box(8, 13, 0, 5, 7, 1, C.wood).box(9, 14, 1, 3, 1, 1, C.metal).lit(14, 8, 5, 3, 1, 2, L.warm);
    for (let i = 0; i < 9; i++) k.put(4 + ((i * 5) % 14), 10 + ((i * 3) % 9), 0, C.sand);
    soldiers(k, [[17, 16]]);
  }),
  scene('insurgency-sandstorm', 'Insurgency: Sandstorm', '#E8A04C', 'fog', ['Insurgency: Sandstorm'], (k) => {
    k.land('desert')
      .box(3, 3, 0, 8, 8, 8, C.sand)
      .box(12, 4, 0, 5, 6, 5, C.bone)
      .cyl(20, 6, 0, 2, 13, C.bone)
      .cyl(20, 6, 10, 3, 1, C.bone)
      .ball(20, 6, 14, 2, C.teal)
      .lit(5, 10, 3, 2, 1, 2)
      .lit(13, 9, 2, 2, 1, 2);
    k.car(5, 15, C.white, 11).box(7, 17, 5, 1, 1, 3, C.dark).box(7, 17, 7, 5, 1, 1, C.black);
  }),
  scene('insurgency', 'Insurgency', '#C89A5A', 'smoke', ['Insurgency'], (k) => {
    k.land('desert')
      .box(3, 4, 0, 9, 9, 9, C.sand)
      .clear(9, 10, 5, 3, 3, 4)
      .box(3, 13, 0, 9, 1, 1, C.bone)
      .lit(5, 12, 4, 2, 1, 2);
    bags(k, 13, 12, 9);
    bags(k, 5, 19, 7);
    soldiers(k, [
      [15, 9],
      [14, 18],
    ]);
  }),
  scene('pavlov', 'Pavlov VR', '#6FC8FF', 'grid', ['Pavlov VR'], (k) => {
    k.deck()
      .box(6, 8, 5, 14, 8, 8, C.dark)
      .box(5, 14, 6, 16, 3, 6, C.black)
      .lit(7, 16, 8, 3, 1, 2)
      .lit(16, 16, 8, 3, 1, 2)
      .box(8, 3, 6, 10, 5, 3, C.slate)
      .box(6, 9, 13, 14, 2, 1, C.slate);
    k.ring(5, 20, 4, 2, 1, C.white, true)
      .box(4, 20, 0, 2, 1, 3, C.dark)
      .ring(19, 21, 4, 2, 1, C.white, true)
      .box(18, 21, 0, 2, 1, 3, C.dark);
  }),
  scene('stay-in-tarkov', 'Stay in Tarkov', '#A8B07A', 'fog', ['Stay In Tarkov', 'SPT'], (k) => {
    k.land('ash')
      .block(3, 3, 0, 10, 7, 17, C.stone, true, 0.18)
      .clear(10, 7, 12, 3, 3, 5)
      .box(16, 6, 0, 6, 6, 4, C.rust)
      .lit(16, 11, 1, 6, 1, 1, L.warm);
    k.box(5, 16, 0, 8, 5, 3, C.green).box(5, 16, 3, 8, 5, 1, C.dark).lit(8, 20, 2, 2, 1, 1);
    soldiers(k, [[17, 17]], C.wood);
  }),
  scene('scp-sl', 'SCP: Secret Laboratory', '#FF4C4C', 'rings', ['SCP:SL', 'SCP Secret Laboratory'], (k) => {
    k.land('concrete')
      .box(3, 3, 0, 20, 3, 14, C.steel)
      .box(3, 6, 0, 3, 16, 9, C.steel)
      .box(8, 5, 0, 10, 2, 12, C.metal)
      .lit(12, 6, 0, 1, 1, 12);
    k.cyl(13, 15, 0, 6, 1, C.dark).tube(13, 15, 1, 5, 1, C.white, true).lit(12, 14, 1, 3, 3, 1);
    for (const [x, y] of [
      [13, 10],
      [8, 18],
      [18, 18],
    ])
      k.box(x, y, 1, 2, 2, 2, C.white, true);
  }),
  scene('scp-sl-exiled', 'SCP: Secret Laboratory (EXILED)', '#B86AFF', 'rings', ['SCP:SL - Exiled'], (k) => {
    k.land('concrete')
      .box(4, 4, 0, 14, 3, 15, C.metal)
      .clear(8, 5, 0, 6, 2, 11)
      .box(8, 5, 0, 6, 1, 11, C.black)
      .figure(7, 12, C.bone, C.white, C.bone, L.red);
    k.box(18, 8, 0, 4, 4, 7, C.dark).lit(19, 11, 3, 2, 1, 2).gear(19, 19, 4, 3, C.purple);
  }),
  scene('midnight-ghost-hunt', 'Midnight Ghost Hunt', '#7FD8FF', 'moon', ['Midnight Ghost Hunt'], (k) => {
    k.land('night')
      .box(3, 3, 0, 9, 8, 8, C.purple)
      .cone(7, 7, 8, 6, 6, C.dark)
      .lit(5, 10, 3, 2, 1, 3, L.warm)
      .lit(9, 10, 3, 2, 1, 3, L.warm);
    for (let z = 0; z < 11; z++) k.cyl(17, 13, 3 + z, z > 7 ? 3 - (z - 7) * 0.7 : 3, 1, C.white, true);
    k.box(16, 16, 9, 1, 1, 2, C.black)
      .box(18, 16, 9, 1, 1, 2, C.black)
      .lit(15, 14, 2)
      .lit(17, 15, 1)
      .lit(19, 13, 2)
      .box(6, 18, 0, 4, 3, 5, C.wood)
      .person(20, 21, C.orange);
  }),
  scene('no-love-lost', 'No Love Lost', '#FFB03C', 'glow', ['No Love Lost'], (k) => {
    k.land('alien')
      .mushroom(6, 6, 12, 5, C.orange, true)
      .mushroom(19, 7, 7, 4, C.pink)
      .ball(14, 17, 3, 3, C.yellow, true, 3)
      .box(13, 16, 6, 3, 3, 1, C.metal);
    soldiers(
      k,
      [
        [5, 18],
        [19, 17],
      ],
      C.red,
      C.steel,
    );
    k.pool(9, 13, 2, C.yellow, true);
  }),
  scene('nuclear-option', 'Nuclear Option', '#FF7A3C', 'sun', ['Nuclear Option'], (k) => {
    k.sea()
      .box(1, 9, -1, 24, 8, 4, C.steel)
      .road('x', 12, 2)
      .box(2, 12, 3, 22, 1, 1, C.white)
      .box(8, 6, 0, 7, 4, 9, C.metal)
      .lit(9, 9, 6, 5, 1, 1)
      .box(11, 7, 9, 1, 1, 5, C.dark);
    k.plane(6, 12, 13, C.dark, 12)
      .box(18, 14, 4, 4, 2, 1, C.dark)
      .lit(1, 10, 1, 1, 1, 1)
      .lit(3, 16, 1, 1, 1, 1)
      .lit(14, 16, 1, 1, 1, 1);
  }),
  scene(
    'holdfast',
    'Holdfast: Nations At War',
    '#D8604C',
    'smoke',
    ['Holdfast NaW', 'Holdfast: Nations At War'],
    (k) => {
      k.land('field')
        .box(5, 13, 1, 2, 5, 1, C.wood)
        .cyl(6, 13, 2, 1, 2, C.wood)
        .cyl(6, 18, 2, 1, 2, C.wood)
        .box(6, 15, 3, 9, 2, 2, C.dark)
        .lit(15, 15, 3, 1, 2, 2, L.fire);
      for (const x of [4, 8, 12, 16])
        k.person(x, 6, C.red)
          .box(x, 6, 7, 3, 1, 2, C.black)
          .line(x + 3, 7, 2, x + 3, 7, 9, C.steel);
      k.flag(20, 6, 14, C.blue).ball(17, 20, 0, 1, C.black).ball(19, 21, 0, 1, C.black);
    },
  ),
  scene('mordhau', 'Mordhau', '#D8D0C0', 'storm', ['Mordhau', 'Mordhau Wine'], (k) => {
    k.land('mud')
      .wall(3, 3, 0, 17, 3, 9, C.stone)
      .figure(5, 12, C.steel, C.metal, C.steel, L.white)
      .box(7, 15, 12, 4, 1, 1, C.black);
    k.art(
      16,
      15,
      0,
      [
        '..#..',
        '..#..',
        '..#..',
        '..#..',
        '..#..',
        '..#..',
        '..#..',
        '..#..',
        '..#..',
        '#####',
        '..w..',
        '..w..',
        '..#..',
      ].toReversed(),
      { '#': C.steel, w: C.red },
    )
      .pool(18, 19, 3, C.red)
      .lit(8, 5, 4, 1, 1, 2, L.warm)
      .lit(15, 5, 4, 1, 1, 2, L.warm);
  }),
  scene(
    'bannerlord',
    'Mount & Blade II: Bannerlord',
    '#E0A04C',
    'sun',
    ['Mount & Blade II: Bannerlord', 'Bannerlord'],
    (k) => {
      k.land('field')
        .beast(5, 11, 0, C.wood, 11, 6)
        .figure(6, 11, C.red, C.steel, C.dark, L.white, 9)
        .clear(6, 11, 9, 2, 3, 3);
      k.line(18, 15, 8, 25, 15, 14, C.wood)
        .box(9, 10, 8, 5, 6, 3, C.red)
        .flag(4, 5, 16, C.red)
        .flag(20, 5, 12, C.blue)
        .fence(4, 21, 14);
    },
  ),
  scene('fistful-of-frags', 'Fistful of Frags', '#F0A04C', 'sun', ['Fof', 'Fistful of Frags'], (k) => {
    k.land('desert')
      .box(3, 4, 0, 10, 7, 6, C.plank)
      .box(3, 10, 6, 10, 1, 4, C.wood)
      .box(3, 11, 5, 10, 3, 1, C.wood)
      .box(3, 13, 0, 1, 1, 5, C.wood)
      .box(12, 13, 0, 1, 1, 5, C.wood)
      .lit(5, 10, 1, 2, 1, 3)
      .lit(9, 10, 1, 2, 1, 3)
      .art(5, 11, 7, ['#.#.##', '#.#.#.', '###.##'].slice(0, 2), { '#': [C.white, true] });
    k.box(18, 6, 0, 1, 1, 9, C.green)
      .box(16, 6, 4, 5, 1, 1, C.green)
      .box(16, 6, 4, 1, 1, 3, C.green)
      .box(20, 6, 4, 1, 1, 4, C.green)
      .person(8, 19, C.wood)
      .box(7, 19, 7, 5, 1, 1, C.dark)
      .person(19, 14, C.black)
      .box(18, 14, 7, 5, 1, 1, C.dark)
      .cyl(20, 20, 0, 1, 3, C.wood);
  }),
  scene('quake-live', 'Quake Live', '#FF4C3C', 'embers', ['Quake Live', 'Quake'], (k) => {
    k.land('lava');
    arena(k, C.red);
    k.art(
      7,
      14,
      5,
      [
        '.##.....##.',
        '##.......##',
        '##.......##',
        '##...#...##',
        '.##..#..##.',
        '..#######..',
        '....###....',
        '.....#.....',
        '.....#.....',
      ],
      { '#': [C.rust, true] },
      2,
    );
  }),
  scene('openarena', 'OpenArena', '#5AC8FF', 'embers', ['OpenArena'], (k) => {
    k.land('stone');
    arena(k, C.blue);
    k.ring(12, 13, 11, 6, 2, C.steel, true, 2).box(11, 13, 4, 3, 1, 3, C.steel).pool(20, 20, 2, C.blue, true);
  }),
  scene('xonotic', 'Xonotic', '#4C8CFF', 'nebula', ['Xonotic', 'Nexuiz'], (k) => {
    k.land('steel');
    arena(k, C.blue);
    k.line(7, 13, 5, 17, 13, 15, C.steel, true)
      .line(17, 13, 5, 7, 13, 15, C.steel, true)
      .line(8, 13, 5, 18, 13, 15, C.steel, true)
      .line(16, 13, 5, 6, 13, 15, C.steel, true);
  }),
  scene('zandronum', 'Zandronum', '#FF5A2A', 'embers', ['Zandronum', 'Doom'], (k) => {
    k.land('lava')
      .box(5, 7, 0, 14, 9, 3, C.brick)
      .box(6, 7, 3, 12, 8, 11, C.red)
      .box(4, 9, 11, 3, 3, 6, C.bone)
      .box(17, 9, 11, 3, 3, 6, C.bone)
      .box(3, 10, 16, 2, 2, 3, C.bone)
      .box(19, 10, 16, 2, 2, 3, C.bone);
    k.lit(8, 14, 10, 3, 1, 2)
      .lit(13, 14, 10, 3, 1, 2)
      .lit(9, 14, 5, 6, 1, 2)
      .pool(20, 20, 3, C.red, true)
      .pool(5, 21, 2, C.red, true);
    for (let i = 0; i < 6; i += 2) k.put(9 + i, 15, 6, C.white);
  }),
  scene('urban-terror', 'Urban Terror', '#E0C04C', 'rain', ['Urban Terror'], (k) => {
    k.land('asphalt')
      .block(3, 3, 0, 8, 7, 18, C.brick, true, 0.4)
      .block(14, 3, 0, 8, 7, 12, C.slate, true, 0.4)
      .box(3, 10, 6, 8, 1, 1, C.metal)
      .box(3, 10, 11, 8, 1, 1, C.metal);
    k.car(12, 13, C.yellow, 10);
    soldiers(
      k,
      [
        [4, 16],
        [8, 20],
      ],
      C.dark,
    );
  }),
  scene('assaultcube', 'AssaultCube', '#FFB04C', 'glow', ['AssaultCube'], (k) => {
    k.land('concrete').box(6, 6, 0, 13, 13, 13, C.brick);
    for (const o of [6, 18]) k.box(o, 18, 0, 1, 1, 13, C.metal).box(18, o, 0, 1, 1, 13, C.metal);
    k.art(
      8,
      19,
      2,
      [
        '....#....',
        '..#####..',
        '.#..#..#.',
        '.#..#..#.',
        '#########',
        '.#..#..#.',
        '.#..#..#.',
        '..#####..',
        '....#....',
      ],
      { '#': [C.white, true] },
    ).lit(18, 9, 5, 1, 7, 3);
  }),
  scene('sauerbraten', 'Cube 2: Sauerbraten', '#C8E05A', 'storm', ['Cube 2: Sauerbraten', 'Sauerbraten'], (k) => {
    k.land('stone')
      .box(4, 4, 0, 8, 8, 8, C.stone)
      .box(13, 4, 0, 6, 6, 13, C.brick)
      .box(4, 13, 0, 7, 7, 4, C.dirt)
      .box(12, 11, 0, 9, 9, 2, C.slate)
      .lit(14, 9, 3, 4, 1, 7)
      .lit(6, 11, 3, 4, 1, 3);
    k.ball(16, 16, 5, 3, C.green).lit(15, 19, 6).lit(17, 19, 6).box(6, 6, 8, 4, 4, 1, C.steel, true);
  }),
  scene('banana-shooter', 'Banana Shooter', '#FFE04C', 'sun', ['Banana Shooter'], (k) => {
    k.land('sand');
    for (let i = 0; i < 17; i++) {
      const bend = Math.round(((i - 8) / 8) ** 2 * 7);
      const r = i < 2 || i > 14 ? 1 : 2;
      k.box(5 + i, 11 - r, 3 + bend, 1, r * 2 + 1, r + 2, i < 1 || i > 15 ? C.black : C.yellow);
    }
    k.lit(9, 13, 5, 2, 1, 1, L.white)
      .lit(14, 13, 5, 2, 1, 1, L.white)
      .box(9, 13, 1, 9, 2, 2, C.dark)
      .box(18, 13, 1, 5, 1, 1, C.black)
      .lit(23, 13, 1, 1, 1, 1, L.fire)
      .palm(4, 5, 8)
      .palm(21, 4, 6);
  }),
  scene('r5reloaded', 'R5Reloaded', '#FF5A3C', 'halo', ['R5Reloaded', 'Apex Legends'], (k) => {
    k.land('desert');
    for (let z = 0; z < 15; z++)
      k.box(12 - Math.round((15 - z) * 0.55), 10, z, 3, 3, 1, C.red, z % 5 === 3).box(
        12 + Math.round((15 - z) * 0.55),
        10,
        z,
        3,
        3,
        1,
        C.red,
        z % 5 === 3,
      );
    k.box(8, 10, 5, 11, 3, 2, C.red)
      .box(18, 17, 0, 5, 4, 3, C.steel)
      .lit(19, 20, 1, 3, 1, 1, L.cyan)
      .box(4, 18, 0, 3, 3, 5, C.metal)
      .lit(5, 20, 3, 1, 1, 1);
  }),
  scene('soldat', 'Soldat', '#A8D05A', 'glow', ['Soldat'], (k) => {
    k.box(2, 9, -2, 22, 8, 2, C.grass)
      .box(2, 9, -7, 22, 8, 5, C.dirt)
      .box(4, 9, 0, 5, 8, 4, C.dirt)
      .box(4, 9, 4, 5, 8, 1, C.grass)
      .box(17, 9, 7, 7, 8, 2, C.dirt)
      .box(17, 9, 9, 7, 8, 1, C.grass);
    k.figure(10, 13, C.red, C.skin, C.dark, L.white, -4)
      .lit(12, 15, -2, 2, 1, 2, L.fire)
      .flag(20, 14, 8, C.blue, true, 10)
      .box(5, 14, 5, 2, 2, 2, C.steel)
      .lit(5, 16, 6, 2, 1, 1);
  }),
  scene('soldat-2', 'Soldat 2', '#FF7A5A', 'sun', ['Soldat 2'], (k) => {
    k.box(2, 9, -2, 22, 8, 2, C.sand)
      .box(2, 9, -7, 22, 8, 5, C.rust)
      .box(16, 9, 0, 8, 8, 3, C.rust)
      .box(16, 9, 3, 8, 8, 1, C.sand);
    k.figure(4, 13, C.blue, C.steel, C.dark, L.cyan)
      .lit(6, 15, -2, 2, 1, 2, L.fire)
      .figure(15, 13, C.red, C.steel, C.dark, L.warm, 4)
      .lit(13, 16, 11, 3, 1, 1);
  }),
  scene('risk-of-rain-2', 'Risk of Rain 2', '#6FB8FF', 'rain', ['Risk of Rain 2'], (k) => {
    k.land('alien')
      .cyl(9, 9, 0, 6, 1, C.stone)
      .tube(9, 9, 1, 5, 1, C.red, L.red)
      .line(5, 9, 1, 6, 9, 11, C.dark)
      .line(13, 9, 1, 12, 9, 11, C.dark)
      .ball(9, 9, 13, 3, C.red, L.red);
    k.figure(12, 16, C.yellow, C.yellow, C.dark, L.cyan)
      .box(20, 9, 0, 3, 3, 3, C.steel)
      .lit(20, 11, 1, 3, 1, 1)
      .rock(4, 19, 2, C.purple);
  }),
  scene('barotrauma', 'Barotrauma', '#4CD8B8', 'deep', ['Barotrauma'], (k) => {
    k.land('night', { depth: 5 });
    for (let i = 0; i < 20; i++)
      k.box(
        3 + i,
        12 - Math.min(3, i + 1, 20 - i),
        7 - Math.min(2, i, 19 - i),
        1,
        Math.min(3, i + 1, 20 - i) * 2 + 1,
        Math.min(2, i, 19 - i) * 2 + 2,
        C.rust,
      );
    k.box(10, 10, 11, 5, 4, 3, C.rust)
      .box(12, 11, 14, 1, 1, 3, C.metal)
      .lit(6, 15, 7, 2, 1, 2, L.warm)
      .lit(11, 15, 7, 2, 1, 2, L.warm)
      .lit(16, 15, 7, 2, 1, 2, L.warm)
      .lit(22, 11, 7, 1, 3, 2, L.white)
      .box(1, 9, 5, 2, 7, 1, C.metal);
    k.crystal(5, 21, 4).crystal(19, 19, 3).crystal(22, 4, 5);
  }),
];
