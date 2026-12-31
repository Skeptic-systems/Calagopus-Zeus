import { C, type Kit, L } from '../kit.ts';
import { type RGB } from '../math.ts';
import { type Scene, scene } from '../types.ts';

const track = (k: Kit) => {
  k.road('x', 13, 8, C.dark, L.white);
  for (let i = 0; i < 26; i++)
    for (const y of [12, 21]) if (k.has(i, y, -1)) k.put(i, y, -1, i % 4 < 2 ? C.red : C.white);
};

const racer = (k: Kit, x: number, y: number, c: RGB) => {
  k.box(x, y + 1, 1, 13, 3, 2, c)
    .box(x + 1, y, 1, 4, 5, 2, c)
    .box(x + 4, y + 1, 3, 3, 3, 1, C.black)
    .box(x, y, 4, 2, 5, 1, c)
    .box(x, y + 2, 3, 1, 1, 1, c)
    .box(x + 12, y, 0, 2, 5, 1, c);
  for (const [i, j] of [
    [2, -1],
    [2, 5],
    [10, -1],
    [10, 5],
  ])
    k.box(x + i, y + j, 0, 2, 1, 2, C.black);
  return k.lit(x - 1, y + 2, 2, 1, 1, 1, L.red);
};

const city = (k: Kit, tall = 18) => {
  k.block(3, 3, 0, 6, 6, tall)
    .block(10, 3, 0, 5, 5, tall - 6, C.brick)
    .block(17, 3, 0, 6, 6, tall - 3, C.stone)
    .block(3, 10, 0, 5, 3, tall - 9, C.dark);
};

const belt = (k: Kit, x: number, y: number, len: number, axis: 'x' | 'y' = 'x') => {
  for (let i = 0; i < len; i++) {
    if (axis === 'x') k.box(x + i, y, 0, 1, 2, 1, C.yellow).box(x + i, y, 1, 1, 2, 1, C.dark, i % 4 === 0);
    else k.box(x, y + i, 0, 2, 1, 1, C.yellow).box(x, y + i, 1, 2, 1, 1, C.dark, i % 4 === 0);
  }
};

const assembler = (k: Kit, x: number, y: number, c: RGB = C.metal) => {
  k.box(x, y, 0, 6, 6, 4, c)
    .box(x + 1, y + 1, 4, 4, 4, 1, C.dark)
    .cyl(x + 3, y + 3, 5, 1, 1, C.steel, true)
    .lit(x + 1, y + 5, 2, 4, 1, 1);
};

const furnace = (k: Kit, x: number, y: number) => {
  k.box(x, y, 0, 5, 5, 5, C.stone)
    .box(x + 1, y + 1, 5, 2, 2, 7, C.brick)
    .lit(x + 1, y + 4, 1, 3, 1, 2, L.fire)
    .lit(x + 1, y + 1, 12, 2, 2, 1, L.fire);
};

/** Station made of rounded blocks, floats in space. */
const station = (k: Kit, x: number, y: number, z: number, c: RGB = C.steel) => {
  k.box(x, y, z, 12, 4, 4, c)
    .box(x + 4, y - 5, z, 4, 14, 4, c)
    .box(x + 5, y + 1, z + 4, 2, 2, 5, C.metal)
    .lit(x + 5, y + 1, z + 9, 2, 2, 1);
  k.lit(x + 1, y + 3, z + 1, 2, 1, 1)
    .lit(x + 9, y + 3, z + 1, 2, 1, 1)
    .lit(x + 11, y + 1, z + 1, 1, 2, 1)
    .lit(x + 5, y + 8, z + 1, 2, 1, 1);
};

const solar = (k: Kit, x: number, y: number, z: number, w: number, d: number) => {
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) k.put(x + i, y + j, z, (i + j) % 3 ? C.blue : C.steel);
};

const crewmate = (k: Kit, x: number, y: number, c: RGB, z = 0) => {
  k.box(x + 1, y + 1, z, 3, 5, 3, c)
    .box(x + 6, y + 1, z, 3, 5, 3, c)
    .box(x + 1, y, z + 3, 8, 6, 9, c)
    .box(x + 2, y + 1, z + 12, 6, 4, 1, c);
  k.box(x - 1, y + 1, z + 4, 2, 4, 6, c)
    .lit(x + 4, y + 6, z + 7, 6, 1, 3, L.cyan)
    .lit(x + 9, y + 4, z + 7, 1, 2, 3, L.cyan);
};

const tee = (k: Kit, x: number, y: number, z: number, c: RGB, feet: RGB) => {
  k.ball(x, y, z + 4, 4, c)
    .box(x - 3, y, z, 3, 4, 2, feet)
    .box(x + 2, y, z, 3, 4, 2, feet);
  k.lit(x, y + 4, z + 4, 1, 1, 2, L.white).lit(x + 2, y + 4, z + 4, 1, 1, 2, L.white);
};

const tetrisBase = (k: Kit, roof: RGB) => {
  k.box(4, 4, 0, 8, 8, 5, C.stone).box(5, 5, 5, 6, 6, 3, roof).lit(5, 11, 1, 2, 1, 2).lit(9, 11, 1, 2, 1, 2);
};

const terraria = (k: Kit, top: RGB, dirt: RGB) => {
  k.box(2, 9, -3, 22, 8, 3, dirt).box(2, 9, -1, 22, 8, 1, top).box(2, 9, -9, 22, 8, 6, C.stone);
  k.lit(6, 16, -6, 2, 1, 1, L.warm).lit(15, 16, -7, 1, 1, 2, L.cyan).lit(16, 16, -5, 2, 1, 1, L.warm);
};

export const machines: Scene[] = [
  // ---- on the road -------------------------------------------------------------------------
  scene(
    'american-truck',
    'American Truck Simulator',
    '#FF9A4C',
    'sun',
    ['American Truck Simulator Dedicated Server', 'American Truck Simulator'],
    (k) => {
      k.land('desert').road('x', 14, 8, C.dark, L.warm);
      k.truck(3, 15, C.red, C.steel, 20).box(21, 21, 2, 1, 1, 9, C.steel);
      k.box(5, 3, 0, 5, 5, 8, C.rust)
        .box(6, 4, 8, 3, 3, 3, C.brick)
        .box(13, 4, 0, 4, 4, 5, C.rust)
        .box(20, 7, 0, 1, 1, 7, C.green)
        .box(18, 7, 3, 5, 1, 1, C.green);
    },
  ),
  scene(
    'euro-truck',
    'Euro Truck Simulator 2',
    '#5AA0FF',
    'glow',
    ['Euro Truck Simulator 2 Dedicated server', 'Euro Truck Simulator 2'],
    (k) => {
      k.land('grass').road('x', 14, 8, C.dark, L.white);
      k.truck(3, 15, C.blue, C.white, 20)
        .lit(6, 20, 5, 6, 1, 1)
        .box(7, 5, 0, 1, 1, 11, C.steel)
        .box(16, 5, 0, 1, 1, 11, C.steel)
        .box(7, 5, 11, 10, 1, 4, C.blue)
        .lit(9, 5, 12, 3, 1, 2)
        .lit(13, 5, 12, 2, 1, 1)
        .pine(3, 5, 10)
        .pine(21, 5, 12);
    },
  ),
  scene('assetto-corsa', 'Assetto Corsa', '#FF4C4C', 'speed', ['Assetto Corsa'], (k) => {
    k.land('grass');
    track(k);
    k.car(6, 14, C.red, 13)
      .box(6, 14, 5, 1, 5, 1, C.red)
      .box(3, 4, 0, 18, 4, 4, C.steel)
      .box(3, 4, 4, 18, 2, 3, C.steel)
      .lit(4, 7, 2, 16, 1, 1)
      .flag(22, 9, 9, C.white, L.white);
  }),
  scene('assetto-freeroam', 'Assetto Corsa Freeroam', '#C86AFF', 'moon', ['Assetto Corsa (Freeroam + AI)'], (k) => {
    k.land('asphalt').road('x', 6, 7, C.dark, L.warm).road('x', 15, 7, C.dark, L.warm);
    k.car(10, 7, C.white, 10)
      .car(4, 16, C.purple, 12)
      .lit(5, 21, 0, 9, 1, 1)
      .block(3, 1, 0, 6, 4, 15)
      .block(11, 1, 0, 5, 4, 10)
      .block(18, 1, 0, 5, 4, 13);
  }),
  scene('automobilista', 'Automobilista 2', '#4CE07A', 'speed', ['Automobilista 2'], (k) => {
    k.land('grass');
    track(k);
    racer(k, 6, 15, C.green);
    k.box(5, 8, 0, 1, 1, 12, C.steel).box(20, 8, 0, 1, 1, 12, C.steel).box(5, 8, 12, 16, 1, 3, C.dark);
    for (let i = 0; i < 5; i++) k.lit(7 + i * 3, 8, 13, 1, 1, 1, L.red);
    k.tree(3, 4, 4, 3).tree(12, 4, 4, 3).tree(21, 4, 4, 3);
  }),
  scene('beammp', 'BeamMP', '#FF8A2A', 'speed', ['BeamMP Servers', 'BeamMP', 'BeamNG'], (k) => {
    k.land('field')
      .box(16, 9, 0, 5, 9, 7, C.stone)
      .car(4, 11, C.orange, 11)
      .box(14, 11, 2, 2, 5, 3, C.orange)
      .box(13, 12, 5, 3, 3, 1, C.steel)
      .box(16, 9, 7, 5, 9, 1, C.slate);
    for (const [x, y, z] of [
      [13, 18, 4],
      [15, 19, 1],
      [11, 19, 6],
      [14, 8, 8],
      [12, 8, 5],
    ])
      k.box(x, y, z, 2, 1, 1, C.orange);
    k.lit(15, 13, 6, 1, 1, 4).lit(14, 12, 8, 1, 1, 2).box(4, 20, 0, 6, 1, 2, C.white).box(6, 20, 0, 1, 1, 2, C.red);
  }),
  scene('kissmp', 'KissMP', '#FF7AB0', 'speed', ['KissMP Server', 'KissMP'], (k) => {
    k.land('field')
      .road('x', 11, 7, C.dark, L.white)
      .car(1, 12, C.pink, 11)
      .box(13, 12, 1, 11, 5, 2, C.blue)
      .box(15, 13, 3, 6, 3, 2, C.dark)
      .box(14, 16, 0, 2, 1, 2, C.black)
      .box(21, 16, 0, 2, 1, 2, C.black)
      .lit(13, 12, 2, 1, 1, 1, L.white)
      .lit(13, 16, 2, 1, 1, 1, L.white);
    k.art(9, 13, 10, ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], { '#': [C.pink, true] }, 2);
  }),
  scene('trackmania', 'Trackmania', '#4CD84C', 'speed', ['Trackmania'], (k) => {
    k.land('grass');
    for (let i = 0; i < 24; i++)
      k.box(1 + i, 11, Math.max(0, Math.round((i - 9) * 0.7)), 1, 7, 1, C.steel)
        .box(1 + i, 11, Math.max(0, Math.round((i - 9) * 0.7)) + 1, 1, 1, 1, C.red)
        .box(1 + i, 17, Math.max(0, Math.round((i - 9) * 0.7)) + 1, 1, 1, 1, C.white, i % 3 === 0);
    k.box(14, 13, 1, 1, 3, 3, C.metal).box(21, 13, 0, 1, 3, 8, C.metal);
    racer(k, 1, 12, C.blue);
    k.ring(12, 6, 10, 6, 1, C.green, true, 1);
  }),
  scene('supertuxkart', 'SuperTuxKart', '#5AC8FF', 'speed', ['SuperTuxKart'], (k) => {
    k.land('ice');
    k.box(5, 11, 1, 15, 8, 3, C.blue)
      .box(7, 10, 0, 3, 1, 3, C.black)
      .box(7, 19, 0, 3, 1, 4, C.black)
      .box(15, 19, 0, 3, 1, 4, C.black)
      .lit(20, 12, 2, 1, 2, 1, L.white)
      .lit(20, 16, 2, 1, 2, 1, L.white);
    k.box(8, 12, 4, 7, 6, 8, C.black)
      .box(10, 17, 4, 4, 1, 5, C.white)
      .box(14, 13, 4, 1, 4, 5, C.white)
      .box(8, 12, 12, 7, 6, 5, C.black)
      .box(10, 17, 13, 1, 1, 2, C.white)
      .box(13, 17, 13, 1, 1, 2, C.white)
      .box(11, 18, 12, 3, 2, 1, C.orange)
      .lit(3, 14, 2, 2, 2, 2, L.fire);
  }),
  scene('openrct2', 'OpenRCT2', '#FF5AA0', 'glow', ['OpenRCT2', 'RollerCoaster Tycoon 2'], (k) => {
    k.land('grass');
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const z = Math.round(7 + Math.sin(a * 2) * 5);
      const x = Math.round(12 + Math.cos(a) * 9);
      const y = Math.round(12 + Math.sin(a) * 9);
      if (i % 3 === 0) k.box(x, y, 0, 1, 1, z, C.wood);
      k.box(x, y, z, 2, 2, 1, C.red);
      if (i > 5 && i < 11) k.box(x, y, z + 1, 2, 2, 2, C.yellow, i % 2 === 0);
    }
    k.ring(12, 12, 8, 6, 1, C.steel, true).line(12, 12, 8, 9, 12, 0, C.steel).line(12, 12, 8, 15, 12, 0, C.steel);
  }),
  scene('openttd', 'OpenTTD', '#FFC04C', 'smoke', ['OpenTTD Server', 'OpenTTD'], (k) => {
    k.land('grass');
    for (let i = 0; i < 26; i++)
      if (k.has(i, 14, -1))
        k.box(i, 14, -1, 1, 5, 1, i % 2 ? C.wood : C.dirt)
          .put(i, 15, 0, C.steel)
          .put(i, 17, 0, C.steel);
    k.box(13, 14, 1, 9, 5, 3, C.dark)
      .cyl(20, 16, 4, 1, 3, C.dark)
      .box(13, 14, 4, 4, 5, 4, C.red)
      .lit(14, 18, 5, 2, 1, 2)
      .lit(22, 16, 2, 1, 1, 1, L.white)
      .box(3, 14, 1, 8, 5, 4, C.wood)
      .box(4, 15, 5, 6, 3, 1, C.black);
    k.house(3, 4, 0, 6, 5, 4, C.brick).block(12, 3, 0, 5, 5, 10).tree(21, 6, 4, 2);
  }),

  // ---- open cities -------------------------------------------------------------------------
  scene('fivem', 'FiveM', '#FF8A3C', 'sun', ['FiveM', 'GTA V'], (k) => {
    k.land('asphalt').road('x', 15, 8, C.dark, L.warm);
    city(k, 19);
    k.car(5, 16, C.orange, 13).palm(21, 12, 8);
  }),
  scene('redm', 'RedM', '#E0503C', 'sun', ['RedM', 'Red Dead Redemption 2'], (k) => {
    k.land('desert')
      .box(3, 4, 0, 8, 6, 5, C.plank)
      .box(3, 9, 5, 8, 1, 4, C.wood)
      .lit(5, 9, 1, 2, 1, 3, L.warm)
      .box(3, 10, 4, 8, 3, 1, C.wood)
      .box(14, 4, 0, 7, 6, 4, C.wood)
      .box(14, 9, 4, 7, 1, 3, C.plank)
      .lit(16, 9, 1, 2, 1, 2, L.warm);
    k.beast(6, 15, 0, C.bark, 8, 4, false)
      .person(8, 17, C.red, 7)
      .box(7, 17, 14, 5, 1, 1, C.black)
      .cyl(21, 19, 0, 1, 7, C.wood)
      .box(19, 19, 7, 5, 1, 1, C.wood);
  }),
  scene(
    'gta-connected',
    'Grand Theft Auto Connected',
    '#5AC8D8',
    'rain',
    ['Grand Theft Auto Connected', 'GTA Connected'],
    (k) => {
      k.land('asphalt')
        .block(3, 3, 0, 5, 5, 20, C.stone)
        .box(5, 5, 20, 1, 1, 3, C.metal)
        .block(9, 4, 0, 5, 5, 12, C.brick);
      k.box(16, 3, 0, 1, 1, 14, C.rust)
        .box(22, 3, 0, 1, 1, 14, C.rust)
        .box(14, 3, 6, 11, 2, 1, C.rust)
        .line(16, 3, 14, 22, 3, 14, C.rust)
        .line(8, 4, 8, 16, 3, 14, C.rust);
      k.car(5, 15, C.yellow, 12).lit(9, 17, 6, 2, 1, 1, L.white).box(20, 18, 0, 2, 2, 3, C.red);
    },
  ),
  scene(
    'just-cause-3',
    'Just Cause 3 Multiplayer',
    '#FF5A2A',
    'embers',
    ['Just Cause 3 Multiplayer', 'Just Cause'],
    (k) => {
      k.sea([34, 84, 104])
        .hill(7, 7, 7, 8, C.sand, C.grass)
        .box(5, 5, 7, 4, 4, 5, C.white)
        .box(4, 4, 12, 6, 6, 1, C.brick);
      k.cyl(18, 16, -1, 3, 9, C.red)
        .lit(17, 15, 8, 3, 3, 5, L.fire)
        .lit(18, 16, 13, 1, 1, 3, L.warm)
        .box(12, 14, 14, 6, 4, 1, C.white)
        .box(13, 15, 15, 4, 2, 1, C.red)
        .line(13, 16, 13, 15, 16, 9, C.bone)
        .person(14, 16, C.blue, 3);
    },
  ),
  scene(
    'la-crimes',
    'Los Angeles Crimes',
    '#FF6AC8',
    'sun',
    ['LAC-Online Public Server', 'Los Angeles Crimes'],
    (k) => {
      k.land('sand').road('x', 14, 7, C.dark, L.warm);
      k.palm(4, 9, 13).palm(12, 7, 15).palm(20, 9, 12).block(5, 2, 0, 6, 4, 12).block(14, 2, 0, 6, 4, 9, C.brick);
      k.car(4, 15, C.dark, 11).lit(8, 17, 6, 1, 1, 1, L.red).lit(9, 17, 6, 1, 1, 1, L.blue).person(18, 19, C.pink);
    },
  ),
  scene('mta', 'Multi Theft Auto', '#FFB43C', 'grid', ['Multi Theft Auto', 'MTA San Andreas', 'MTA'], (k) => {
    k.land('asphalt')
      .art(
        4,
        7,
        1,
        [
          '#...#.#####..##..',
          '##.##...#...#..#.',
          '#.#.#...#...#..#.',
          '#...#...#...####.',
          '#...#...#...#..#.',
          '#...#...#...#..#.',
        ],
        { '#': [C.orange, true] },
        2,
      )
      .box(3, 5, 0, 18, 3, 1, C.slate);
    k.car(3, 11, C.blue, 9).car(12, 18, C.red, 10).person(6, 20, C.green);
  }),
  scene('nova-life', 'Nova-Life: Amboise', '#7FB8FF', 'glow', ['Nova-Life: Amboise'], (k) => {
    k.land('grass').box(3, 3, 0, 13, 7, 7, C.bone);
    for (let i = 0; i < 4; i++) k.box(2, 2 + i, 7 + i, 15, 9 - i * 2, 1, C.blue);
    k.tower(4, 10, 0, 2, 9, C.bone, C.blue)
      .tower(16, 10, 0, 2, 9, C.bone, C.blue)
      .lit(8, 9, 0, 3, 1, 4, L.warm)
      .road('x', 17, 6, C.dark, L.white)
      .box(6, 18, 1, 12, 4, 4, C.white)
      .lit(8, 21, 3, 8, 1, 1)
      .box(8, 18, 5, 3, 4, 1, C.blue, true)
      .box(8, 21, 0, 2, 1, 2, C.black)
      .box(15, 21, 0, 2, 1, 2, C.black)
      .tree(21, 6, 4, 3);
  }),
  scene('onset', 'Onset', '#5AE0C0', 'sun', ['Onset'], (k) => {
    k.sea([36, 84, 96])
      .box(2, 2, -1, 17, 17, 1, C.sand)
      .palm(5, 5, 10)
      .palm(16, 4, 8)
      .car(5, 12, C.teal, 11)
      .box(10, 4, 0, 4, 5, 3, C.plank)
      .box(9, 3, 3, 6, 7, 1, C.white)
      .lit(11, 8, 1, 2, 1, 1);
    k.box(20, 20, 0, 3, 3, 1, C.white).box(19, 14, 0, 2, 5, 1, C.plank);
  }),
  scene('openmp', 'open.mp', '#8C8CFF', 'grid', ['OpenMP', 'open.mp', 'open mp'], (k) => {
    k.land('asphalt').ring(12, 9, 11, 9, 2, C.purple, true, 3).box(8, 8, 0, 9, 4, 3, C.slate);
    k.car(6, 15, C.white, 12).box(8, 16, 6, 6, 3, 1, C.purple).palm(3, 7, 9).palm(22, 8, 8);
  }),
  scene('rage-mp', 'RAGE Multiplayer', '#FF3C5A', 'speed', ['Rage.MP', 'RAGE Multiplayer', 'RageMP'], (k) => {
    k.land('asphalt').road('x', 14, 8, C.dark, L.red);
    city(k, 15);
    k.car(2, 16, C.red, 11)
      .box(15, 16, 1, 9, 5, 2, C.black)
      .box(17, 17, 3, 5, 3, 2, C.dark)
      .lit(23, 16, 2, 1, 1, 1, L.white)
      .lit(23, 20, 2, 1, 1, 1, L.white)
      .lit(18, 18, 5, 1, 1, 1, L.red)
      .lit(19, 18, 5, 1, 1, 1, L.blue)
      .lit(1, 17, 1, 1, 3, 2, L.fire);
  }),
  scene('rage-coop', 'RAGECOOP', '#6FD85A', 'glow', ['RageCOOP', 'RAGECOOP-V'], (k) => {
    k.land('grass')
      .house(3, 3, 0, 8, 6, 5, C.green, C.dark, L.warm)
      .house(14, 3, 0, 7, 6, 5, C.bone, C.brick, L.warm)
      .road('x', 13, 8, C.dark, L.white);
    k.box(4, 14, 1, 7, 2, 2, C.black)
      .cyl(5, 14, 0, 1, 2, C.black)
      .cyl(10, 14, 0, 1, 2, C.black)
      .person(6, 15, C.green, 3)
      .box(14, 18, 1, 7, 2, 2, C.black)
      .cyl(15, 18, 0, 1, 2, C.black)
      .cyl(20, 18, 0, 1, 2, C.black)
      .person(16, 19, C.green, 3)
      .lit(11, 14, 2, 1, 1, 1, L.white)
      .lit(21, 18, 2, 1, 1, 1, L.white);
  }),
  scene('samp', 'San Andreas Multiplayer', '#F0A83C', 'sun', ['SA-MP', 'SAMP', 'San Andreas Multiplayer'], (k) => {
    k.land('desert')
      .hill(6, 6, 6, 9, C.rust)
      .art(9, 9, 6, ['.###..##.', '#....#..#', '.##..####', '...#.#..#', '###..#..#'], { '#': [C.orange, true] })
      .box(9, 8, 0, 1, 1, 6, C.wood)
      .box(17, 8, 0, 1, 1, 6, C.wood);
    k.box(7, 15, 1, 13, 5, 2, C.green)
      .box(9, 16, 3, 6, 3, 2, C.dark)
      .box(8, 19, 0, 2, 1, 2, C.white)
      .box(16, 19, 0, 2, 1, 2, C.white)
      .lit(19, 15, 2, 1, 1, 1, L.white)
      .lit(19, 19, 2, 1, 1, 1, L.white)
      .palm(21, 7, 9);
  }),
  scene('tower-unite', 'Tower Unite', '#FF5AE0', 'rays', ['Tower Unite'], (k) => {
    k.land('concrete');
    for (let i = 0; i < 5; i++)
      k.block(7 + i, 7 + i, i * 5, 12 - i * 2, 12 - i * 2, 5, i % 2 ? C.purple : C.slate, i % 2 ? L.pink : L.cyan, 0.8);
    k.lit(12, 12, 25, 1, 1, 2)
      .cyl(4, 20, 0, 2, 1, C.white, true)
      .cyl(20, 4, 0, 2, 1, C.white, L.cyan)
      .palm(3, 11, 6)
      .palm(21, 20, 6);
  }),

  // ---- space and machines ------------------------------------------------------------------
  scene('alchemy-factory', 'Alchemy Factory', '#B45AFF', 'fog', ['Alchemy Factory'], (k) => {
    k.land('planks')
      .cyl(8, 8, 1, 5, 5, C.dark)
      .cyl(8, 8, 5, 4, 1, C.purple, true)
      .fire(4, 12)
      .lit(8, 13, 0, 2, 1, 1, L.fire);
    belt(k, 3, 17, 20);
    for (const [x, e] of [
      [5, L.green],
      [11, L.cyan],
      [17, L.pink],
    ] as const)
      k.cyl(x, 18, 2, 1, 2, C.ice, e).box(x, 18, 4, 1, 1, 2, C.ice);
    k.box(16, 3, 0, 7, 3, 12, C.wood);
    for (const z of [2, 6, 10]) k.lit(17, 5, z, 1, 1, 2, L.green).lit(19, 5, z, 1, 1, 2, L.warm).lit(21, 5, z, 1, 1, 2);
  }),
  scene('archean', 'Archean', '#7FC0FF', 'nebula', ['Archean'], (k) => {
    k.land('moon').rocket(7, 7, 2, 14, C.steel, C.blue).cyl(7, 7, 0, 4, 1, C.dark);
    k.box(13, 13, 2, 9, 6, 3, C.steel)
      .box(15, 14, 5, 4, 4, 2, C.blue, true)
      .cyl(14, 19, 1, 1, 2, C.black)
      .cyl(20, 19, 1, 1, 2, C.black)
      .lit(21, 14, 3, 1, 1, 1, L.white);
    solar(k, 15, 3, 5, 8, 5);
    k.box(18, 5, 0, 1, 1, 5, C.metal);
  }),
  scene('astro-colony', 'Astro Colony', '#FFA04C', 'nebula', ['Astro Colony'], (k) => {
    k.box(2, 2, -1, 22, 22, 1, C.steel).box(4, 4, -3, 18, 18, 2, C.dark).dome(8, 8, 0, 6, C.ice, true).tree(8, 8, 1, 2);
    belt(k, 3, 18, 20);
    k.box(17, 4, 0, 5, 5, 4, C.orange)
      .lit(18, 8, 1, 3, 1, 1)
      .lit(21, 5, 1, 1, 3, 1)
      .cyl(19, 14, 0, 2, 4, C.metal)
      .rock(6, 18, 0)
      .crate(9, 18, 2, 2);
  }),
  scene('astroneer', 'Astroneer', '#FF9AC8', 'nebula', ['Astroneer Dedicated Server', 'Astroneer'], (k) => {
    k.land('alien')
      .cyl(8, 8, 2, 5, 5, C.white)
      .cone(8, 8, 7, 5, 4, C.orange)
      .lit(7, 13, 3, 3, 1, 3, L.cyan)
      .lit(13, 7, 3, 1, 3, 3, L.cyan);
    for (const [x, y] of [
      [4, 8],
      [12, 4],
      [8, 12],
      [12, 12],
    ])
      k.box(x, y, 0, 1, 1, 2, C.metal);
    for (let i = 0; i < 6; i++)
      k.box(14 + i * 1.6, 14 + (i % 2), 0, 1, 1, 3, C.white).lit(14 + i * 1.6, 14 + (i % 2), 3, 1, 1, 1, L.cyan);
    k.box(15, 18, 1, 7, 4, 2, C.white)
      .box(16, 21, 0, 2, 1, 2, C.black)
      .box(20, 21, 0, 2, 1, 2, C.black)
      .lit(21, 19, 3, 1, 2, 1, L.warm)
      .mushroom(20, 6, 7, 3, C.pink, true)
      .crystal(4, 20, 4);
  }),
  scene('avorion', 'Avorion', '#5AD0FF', 'nebula', ['Avorion'], (k) => {
    k.box(4, 10, 4, 17, 6, 4, C.steel)
      .box(8, 7, 5, 9, 12, 2, C.metal)
      .box(6, 11, 8, 6, 4, 2, C.blue)
      .box(21, 11, 5, 3, 4, 2, C.steel)
      .lit(3, 11, 5, 1, 4, 2)
      .lit(8, 18, 5, 3, 1, 1)
      .lit(10, 15, 6, 6, 1, 1)
      .lit(23, 12, 5, 1, 2, 1, L.white);
    k.rock(4, 3, 3).rock(20, 22, 2).rock(5, 21, 2, C.brick).box(18, 4, 9, 4, 3, 2, C.orange).lit(17, 5, 9, 1, 1, 1);
  }),
  scene('carrier-command', 'Carrier Command 2', '#4CE0B0', 'grid', ['Carrier Command 2'], (k) => {
    k.sea([26, 52, 72])
      .box(1, 9, -1, 23, 8, 3, C.dark)
      .box(3, 7, 2, 19, 12, 1, C.slate)
      .box(4, 7, 3, 6, 4, 8, C.steel)
      .lit(5, 10, 8, 4, 1, 1)
      .lit(9, 8, 8, 1, 2, 1)
      .mast(6, 8, 11, 1, 4, C.metal);
    for (let i = 0; i < 5; i++) k.lit(8 + i * 3, 17, 2);
    k.heli(11, 12, 5, C.teal);
  }),
  scene('clusterio', 'Clusterio', '#FFB84C', 'rings', ['Clusterio'], (k) => {
    const pads = [
      [2, 2],
      [15, 2],
      [2, 15],
      [15, 15],
    ];
    for (const [x, y] of pads) {
      k.box(x, y, -2, 9, 9, 2, C.sand).box(x + 1, y + 1, -4, 7, 7, 2, C.dirt);
      assembler(k, x + 1, y + 1, x === y ? C.metal : C.rust);
    }
    k.lit(11, 6, -1, 4, 1, 1)
      .lit(11, 19, -1, 4, 1, 1)
      .lit(6, 11, -1, 1, 4, 1)
      .lit(19, 11, -1, 1, 4, 1)
      .box(12, 12, -1, 2, 2, 10, C.dark)
      .lit(12, 12, 9, 2, 2, 2);
  }),
  scene('cubic-odyssey', 'Cubic Odyssey', '#FF5A5A', 'nebula', ['Cubic Odyssey'], (k) => {
    k.box(6, 6, 0, 14, 14, 14, C.dirt)
      .box(6, 6, 11, 14, 14, 3, C.grass)
      .box(6, 19, 0, 14, 1, 4, C.stone)
      .box(19, 6, 0, 1, 14, 4, C.stone)
      .tree(9, 9, 2, 2, C.leaf, false, 14);
    k.box(14, 13, 14, 4, 4, 3, C.steel)
      .lit(15, 16, 15, 2, 1, 1, L.cyan)
      .lit(8, 19, 6, 2, 1, 2)
      .lit(14, 19, 3, 3, 1, 1)
      .lit(19, 9, 5, 1, 3, 2)
      .box(1, 15, 16, 5, 3, 2, C.blue)
      .lit(0, 16, 16, 1, 1, 1);
  }),
  scene('empyrion', 'Empyrion', '#5AA8FF', 'nebula', ['Empyrion: Galactic Survival', 'Empyrion'], (k) => {
    k.land('mars')
      .box(3, 4, 0, 10, 8, 6, C.steel)
      .box(5, 5, 6, 6, 6, 3, C.metal)
      .lit(4, 11, 2, 3, 1, 2)
      .lit(9, 11, 2, 3, 1, 2)
      .lit(12, 6, 3, 1, 4, 1);
    k.box(12, 15, 3, 10, 5, 3, C.white)
      .box(10, 13, 3, 5, 9, 1, C.blue)
      .box(19, 16, 6, 3, 3, 1, C.blue, true)
      .lit(11, 16, 4, 1, 3, 1)
      .box(13, 15, 0, 1, 1, 3, C.dark)
      .box(20, 19, 0, 1, 1, 3, C.dark)
      .cyl(19, 6, 0, 1, 10, C.metal)
      .lit(19, 6, 10);
  }),
  scene('factorio', 'Factorio', '#FF9F2E', 'smoke', ['Factorio', 'Factorio ARM64'], (k) => {
    k.land('desert');
    furnace(k, 3, 3);
    furnace(k, 9, 3);
    assembler(k, 17, 4);
    belt(k, 3, 10, 20);
    belt(k, 13, 12, 11, 'y');
    assembler(k, 5, 14, C.rust);
    k.crate(18, 16, 0, 4).box(11, 16, 0, 1, 1, 3, C.yellow).box(11, 16, 3, 3, 1, 1, C.yellow);
  }),
  scene('factorio-mods', 'Factorio (Mod Update)', '#5AE08A', 'smoke', ['Factorio-ModUpdate'], (k) => {
    k.land('desert');
    belt(k, 3, 15, 20);
    k.gear(10, 9, 10, 7, C.metal, 3)
      .box(6, 8, 0, 9, 5, 2, C.slate)
      .crate(5, 15, 2, 2)
      .crate(12, 15, 2, 2, C.green)
      .crate(18, 15, 2, 2);
    k.lit(20, 7, 0, 2, 2, 7).lit(18, 7, 5, 6, 2, 1).lit(19, 7, 6, 4, 2, 1);
  }),
  scene('fortresscraft', 'FortressCraft Evolved', '#4CE0FF', 'deep', ['Fortresscraft Evolved'], (k) => {
    k.box(2, 2, -1, 22, 22, 1, C.slate).box(2, 2, 0, 22, 3, 13, C.stone).box(2, 5, 0, 3, 19, 9, C.stone);
    for (const [x, z] of [
      [8, 3],
      [13, 8],
      [18, 4],
      [11, 5],
    ])
      k.lit(x, 4, z, 2, 1, 2);
    k.cyl(12, 13, 0, 4, 4, C.metal)
      .cyl(12, 13, 4, 2, 6, C.steel)
      .cyl(12, 13, 10, 3, 2, C.metal, true)
      .line(12, 13, 9, 20, 10, 6, C.steel);
    belt(k, 8, 20, 14);
  }),
  scene('foundry', 'Foundry', '#FF7A2A', 'smoke', ['Foundry'], (k) => {
    k.box(1, 1, -1, 24, 24, 1, C.grass)
      .box(1, 1, -4, 24, 24, 3, C.dirt)
      .box(3, 3, 0, 9, 9, 9, C.steel)
      .cyl(7, 7, 9, 2, 7, C.metal)
      .lit(4, 11, 2, 7, 1, 3, L.fire)
      .lit(11, 5, 2, 1, 4, 3, L.fire);
    belt(k, 6, 13, 11, 'y');
    belt(k, 14, 6, 10);
    k.box(15, 13, 0, 7, 7, 5, C.orange).lit(16, 19, 2, 5, 1, 1).crate(17, 5, 2, 2, C.metal);
  }),
  scene('ksp-lmp', 'Kerbal Space Program (Luna)', '#8FE05A', 'moon', ['KSP - LMP', 'Luna Multiplayer'], (k) => {
    k.land('moon').box(6, 7, 3, 7, 7, 4, C.yellow).cyl(9, 10, 7, 2, 4, C.white).lit(8, 12, 8, 3, 1, 1, L.cyan);
    for (const [x, y] of [
      [4, 5],
      [15, 5],
      [4, 16],
      [15, 16],
    ])
      k.line(9, 10, 5, x, y, 0, C.metal);
    k.box(18, 16, 0, 3, 2, 4, C.white)
      .box(18, 16, 4, 3, 2, 3, C.green)
      .lit(18, 17, 5, 1, 1, 1, L.white)
      .lit(20, 17, 5, 1, 1, 1, L.white)
      .flag(20, 7, 9, C.blue)
      .clear(5, 20, -1, 3, 3, 1);
  }),
  scene('ksp-dmp', 'Kerbal Space Program (Dark)', '#FFA04C', 'smoke', ['KSP DMP', 'DarkMultiPlayer'], (k) => {
    k.land('grass')
      .box(4, 4, 0, 11, 11, 2, C.stone)
      .cyl(9, 9, 3, 2, 14, C.white)
      .cone(9, 9, 17, 2, 4, C.orange)
      .cyl(5, 9, 3, 1, 9, C.orange)
      .cyl(13, 9, 3, 1, 9, C.orange)
      .lit(8, 8, 2, 3, 3, 1, L.fire)
      .lit(5, 9, 2, 1, 1, 1, L.fire)
      .lit(13, 9, 2, 1, 1, 1, L.fire);
    k.mast(16, 4, 0, 3, 17, C.red)
      .box(5, 19, 0, 8, 4, 4, C.white)
      .lit(6, 22, 2, 6, 1, 1, L.cyan)
      .person(18, 17, C.white, 0, C.green);
  }),
  scene('mindustry', 'Mindustry', '#FFD37F', 'grid', ['Mindustry'], (k) => {
    k.land('ash').box(8, 8, 0, 9, 9, 3, C.metal).box(9, 9, 3, 7, 7, 1, C.yellow).lit(11, 11, 4, 3, 3, 2);
    for (const [x, y] of [
      [3, 4],
      [20, 4],
      [3, 19],
      [19, 19],
    ])
      k.box(x, y, 0, 4, 4, 3, C.slate)
        .box(x + 1, y + 1, 3, 2, 2, 2, C.orange)
        .box(x + 2, y + 2, 4, 4, 1, 1, C.steel)
        .lit(x, y + 3, 1, 1, 1, 1);
    belt(k, 10, 18, 7, 'y');
    belt(k, 18, 11, 7);
  }),
  scene('neosvr', 'NeosVR', '#C88CFF', 'nebula', ['NeosVR'], (k) => {
    k.deck([54, 46, 70])
      .ring(12, 10, 11, 9, 2, C.purple, true, 2)
      .person(11, 14, C.steel)
      .box(10, 14, 5, 5, 2, 2, C.black)
      .lit(5, 18, 7, 3, 3, 3)
      .box(18, 16, 5, 4, 4, 4, C.teal)
      .cone(19, 6, 9, 2, 5, C.pink);
  }),
  scene('resonite', 'Resonite', '#FFD85A', 'rings', ['Resonite'], (k) => {
    k.deck([46, 46, 62]).person(11, 13, C.blue).box(10, 13, 5, 5, 2, 2, C.black);
    for (const [r, c] of [
      [6, L.warm],
      [9, L.pink],
      [12, L.cyan],
    ] as const)
      k.ring(12, 9, 10, r, 1, C.stone, c, 1);
    k.box(17, 17, 2, 4, 4, 4, C.yellow).lit(5, 19, 3, 2, 2, 2, L.cyan);
  }),
  scene('rimworld-together', 'RimWorld Together', '#E0B878', 'glow', ['Rimworld Together'], (k) => {
    k.land('field');
    for (const [x, y] of [
      [3, 3],
      [14, 3],
    ])
      k.box(x, y, 0, 9, 8, 1, C.plank)
        .box(x, y, 0, 9, 1, 4, C.wood)
        .box(x, y, 0, 1, 8, 4, C.wood)
        .box(x + 2, y + 2, 1, 2, 4, 1, C.blue)
        .lit(x + 6, y + 2, 1, 1, 1, 2);
    k.box(12, 6, 0, 2, 2, 1, C.stone).person(6, 13, C.red).person(17, 13, C.blue).box(3, 18, 0, 8, 5, 1, C.dirt);
    for (let i = 0; i < 3; i++) k.box(4, 18 + i * 2, 1, 6, 1, 1, C.green);
    k.box(15, 18, 0, 5, 4, 2, C.steel).lit(16, 21, 1, 3, 1, 1);
  }),
  scene('rimworld-open-world', 'RimWorld: Open World', '#C8D87A', 'halo', ['Rimworld: Open World'], (k) => {
    k.ball(12, 12, 8, 9, C.sand);
    k.lit(17, 17, 12)
      .lit(10, 20, 10, 2, 1, 1)
      .lit(20, 10, 8, 1, 2, 1)
      .lit(14, 20, 4)
      .box(11, 11, 17, 4, 4, 2, C.wood)
      .lit(12, 14, 18);
    for (let i = 0; i < 40; i++) {
      const a = i * 0.7;
      const b = ((i * 37) % 100) / 100;
      k.put(12 + Math.cos(a) * 9 * Math.cos(b), 12 + Math.sin(a) * 9 * Math.cos(b), 8 + 9 * Math.sin(b), C.pine);
    }
  }),
  scene('satisfactory', 'Satisfactory', '#FF8F3C', 'smoke', ['Satisfactory'], (k) => {
    k.land('stone').box(4, 4, 0, 12, 9, 7, C.brick).box(3, 3, 7, 14, 11, 1, C.slate);
    for (const [x, h] of [
      [6, 9],
      [10, 12],
      [14, 7],
    ])
      k.box(x - 1, 6, 8, 2, 2, h, C.stone).lit(x - 1, 6, 8 + h, 2, 2, 1);
    for (let i = 0; i < 5; i++) k.lit(5 + i * 2, 12, 3, 1, 1, 2);
    k.lit(15, 6, 2, 1, 4, 3).box(2, 18, 1, 22, 3, 1, C.slate);
    for (let i = 0; i < 6; i++)
      k.box(3 + i * 4, 18, 0, 1, 3, 1, C.dark).box(3 + i * 4, 19, 2, 2, 1, 1, C.steel, i % 2 === 1);
    k.box(19, 8, 0, 4, 4, 5, C.brick).lit(20, 11, 1, 2, 1, 2);
  }),
  scene('space-engineers', 'Space Engineers', '#5AB0FF', 'nebula', ['Space Engineers'], (k) => {
    station(k, 6, 11, 4);
    solar(k, 2, 4, 6, 6, 4);
    solar(k, 18, 4, 6, 6, 4);
    k.box(8, 5, 6, 10, 1, 1, C.metal)
      .rock(5, 21, 3, C.brick)
      .rock(20, 20, 2)
      .box(17, 17, 9, 5, 3, 2, C.yellow)
      .lit(16, 18, 9);
  }),
  scene(
    'space-engineers-torch',
    'Space Engineers (Torch)',
    '#FF8A3C',
    'nebula',
    ['Space Engineers - Torch Server'],
    (k) => {
      station(k, 6, 11, 3, C.rust);
      k.box(11, 17, 0, 3, 3, 7, C.wood).lit(11, 17, 7, 3, 3, 3, L.fire).lit(12, 18, 10, 1, 1, 3, L.warm);
      solar(k, 17, 3, 5, 6, 5);
      k.rock(4, 4, 3).rock(20, 21, 2);
    },
  ),
  scene('space-station-14', 'Space Station 14', '#5AE0D8', 'nebula', ['Spacestation 14', 'Space Station 14'], (k) => {
    k.box(2, 2, -1, 22, 22, 1, C.steel)
      .box(2, 2, 0, 22, 1, 5, C.metal)
      .box(2, 2, 0, 1, 22, 5, C.metal)
      .box(12, 3, 0, 1, 8, 4, C.metal)
      .box(3, 12, 0, 6, 1, 4, C.metal);
    k.box(5, 5, 0, 4, 2, 2, C.white)
      .lit(5, 6, 1, 3, 1, 1)
      .cyl(18, 7, 0, 2, 4, C.dark)
      .lit(18, 9, 1, 1, 1, 2)
      .person(15, 15, C.yellow)
      .person(7, 17, C.white)
      .box(12, 19, 0, 5, 3, 2, C.wood)
      .lit(20, 16, 0, 2, 5, 1, L.red)
      .box(20, 12, 0, 2, 2, 3, C.red);
  }),
  scene('starbound', 'Starbound', '#7F8CFF', 'nebula', ['Starbound'], (k) => {
    k.box(2, 9, -1, 22, 8, 1, C.teal)
      .box(2, 9, -6, 22, 8, 5, C.purple)
      .tree(5, 12, 7, 3, C.pink)
      .house(10, 10, 0, 6, 5, 4, C.steel, C.blue);
    k.box(8, 11, 15, 12, 4, 3, C.steel)
      .box(18, 12, 16, 3, 2, 2, C.blue, true)
      .lit(7, 12, 16, 1, 2, 1, L.fire)
      .lit(20, 12, 0, 2, 2, 12)
      .lit(6, 16, -4, 2, 1, 1, L.warm)
      .lit(15, 16, -3, 1, 1, 2, L.cyan);
  }),
  scene('starmade', 'StarMade', '#FF5AC8', 'nebula', ['starmade', 'StarMade'], (k) => {
    k.ring(12, 11, 9, 10, 2, C.steel, false, 3)
      .ring(12, 13, 9, 8, 1, C.purple, true)
      .box(7, 13, 7, 14, 4, 3, C.red)
      .box(11, 10, 8, 5, 10, 1, C.metal)
      .box(19, 14, 10, 2, 2, 1, C.ice, true)
      .lit(6, 14, 8, 1, 2, 1)
      .rock(3, 21, 2);
  }),
  scene('stationeers', 'Stationeers', '#FF9A5A', 'nebula', ['Stationeers'], (k) => {
    k.land('mars')
      .box(3, 4, 0, 11, 8, 7, C.steel)
      .box(3, 11, 0, 11, 1, 1, C.orange)
      .box(6, 11, 1, 4, 1, 5, C.dark)
      .lit(7, 11, 2, 2, 1, 3)
      .lit(13, 6, 3, 1, 3, 2);
    k.cyl(18, 6, 0, 2, 8, C.white).cyl(18, 6, 3, 2, 1, C.red).box(14, 6, 1, 3, 1, 1, C.blue);
    solar(k, 4, 17, 4, 6, 5);
    k.box(7, 19, 0, 1, 1, 4, C.metal).person(17, 17, C.orange, 0, C.white);
  }),
  scene('stationeers-modded', 'Stationeers (BepInEx)', '#8CE05A', 'nebula', ['Stationeers (BepInEx)'], (k) => {
    k.land('mars')
      .dome(9, 9, 0, 7, C.ice, true)
      .box(7, 7, 0, 5, 5, 1, C.dirt)
      .tree(9, 9, 2, 2)
      .gear(18, 17, 5, 4, C.steel)
      .cyl(20, 6, 0, 1, 9, C.white)
      .lit(20, 6, 9)
      .box(15, 8, 0, 3, 3, 3, C.metal);
  }),
  scene('stormworks', 'Stormworks', '#FF6A3C', 'storm', ['Stormworks: Build and Rescue', 'Stormworks'], (k) => {
    k.sea([30, 58, 84]);
    for (let i = 0; i < 17; i++)
      k.box(4 + i, 16 - Math.min(2, 16 - i), -1, 1, Math.min(2, 16 - i) * 2 + 1, 4, C.orange);
    k.box(6, 15, 3, 7, 3, 4, C.white)
      .lit(7, 17, 5, 5, 1, 1)
      .lit(12, 15, 5, 1, 3, 1)
      .box(8, 16, 7, 1, 1, 4, C.dark)
      .lit(8, 16, 11);
    k.heli(5, 6, 11, C.red);
    k.line(13, 8, 11, 13, 8, 2, C.bone)
      .ring(13, 9, 1, 1, 1, C.orange, L.fire)
      .box(18, 5, -1, 5, 5, 3, C.stone)
      .cyl(20, 7, 2, 1, 8, C.white)
      .lit(20, 7, 10, 1, 1, 2, L.warm);
  }),
  scene('tachyon', 'Tachyon', '#FFA85A', 'nebula', ['Tachyon', 'Faster Than Light'], (k) => {
    k.box(3, 10, 3, 18, 7, 2, C.bone).box(6, 6, 3, 9, 15, 2, C.sand).box(21, 11, 3, 2, 5, 2, C.orange);
    for (const [x, y, e] of [
      [5, 11, L.cyan],
      [10, 11, L.green],
      [15, 11, L.warm],
      [8, 7, L.red],
      [8, 17, L.cyan],
    ] as const)
      k.box(x, y, 5, 4, 4, 1, C.white).lit(x + 1, y + 1, 5, 2, 2, 1, e);
    k.lit(2, 11, 3, 1, 5, 2, L.fire)
      .lit(5, 6, 3, 1, 2, 1, L.fire)
      .lit(5, 19, 3, 1, 2, 1, L.fire)
      .rock(21, 3, 2)
      .rock(3, 22, 1);
  }),
  scene('terratech', 'TerraTech Worlds', '#5AE0A0', 'sun', ['TerraTech Worlds', 'TerraTech'], (k) => {
    k.land('mars')
      .box(6, 9, 3, 12, 8, 4, C.orange)
      .box(8, 10, 7, 6, 6, 3, C.steel)
      .box(12, 12, 9, 9, 1, 1, C.dark)
      .box(11, 14, 8, 3, 2, 1, C.dark)
      .lit(9, 15, 8, 3, 1, 1)
      .lit(17, 11, 5, 1, 4, 1, L.white);
    for (const x of [6, 11, 16]) k.cyl(x, 17, 1, 1, 3, C.black).box(x, 18, 2, 1, 1, 1, C.steel);
    k.crystal(4, 5, 6).crystal(20, 20, 5).hill(20, 5, 4, 7, C.rust);
  }),

  // ---- arcade and party --------------------------------------------------------------------
  scene('among-us', 'Among Us', '#FF4C4C', 'nebula', ['Among Us - Impostor Server', 'Among Us', 'Impostor'], (k) => {
    k.land('steel')
      .box(2, 2, 0, 20, 1, 9, C.metal)
      .box(2, 2, 0, 1, 20, 9, C.metal)
      .lit(6, 2, 4, 5, 1, 3, L.cyan)
      .lit(2, 8, 4, 1, 5, 3, L.cyan);
    crewmate(k, 9, 9, C.red);
    k.cyl(5, 18, 0, 2, 1, C.dark).lit(5, 18, 1, 1, 1, 1).box(18, 5, 0, 4, 3, 3, C.steel).lit(19, 7, 1, 2, 1, 1);
  }),
  scene('crewlink', 'BetterCrewLink', '#5AE07A', 'rings', ['BetterCrewlink Server', 'CrewLink'], (k) => {
    k.land('steel');
    crewmate(k, 4, 6, C.green);
    crewmate(k, 14, 12, C.blue);
    for (const r of [2, 4, 6]) k.ring(13, 5, 15, r, 1, C.stone, true, 1);
    k.clear(5, 5, 8, 8, 1, 14);
  }),
  scene('brickadia', 'Brickadia', '#FF5A4C', 'glow', ['Brickadia'], (k) => {
    k.box(1, 1, -2, 24, 24, 2, C.grass);
    for (let x = 2; x < 25; x += 3) for (let y = 2; y < 25; y += 3) k.put(x, y, 0, C.grass);
    const brick = (x: number, y: number, z: number, w: number, d: number, c: RGB) => {
      k.box(x, y, z, w, d, 3, c);
      for (let i = 1; i < w; i += 3) for (let j = 1; j < d; j += 3) k.put(x + i, y + j, z + 3, c);
    };
    brick(4, 4, 0, 12, 6, C.red);
    brick(4, 10, 0, 6, 6, C.blue);
    brick(13, 13, 0, 9, 6, C.yellow);
    brick(4, 4, 3, 6, 9, C.white);
    brick(4, 4, 6, 9, 6, C.red);
    k.lit(9, 8, 4, 1, 3, 1).lit(16, 18, 1, 3, 1, 1);
  }),
  scene('brickadia-omegga', 'Brickadia (Omegga)', '#5AC8FF', 'glow', ['Brickadia (Omegga)', 'Omegga'], (k) => {
    k.box(1, 1, -2, 24, 24, 2, C.sand);
    for (let x = 2; x < 25; x += 3) for (let y = 2; y < 25; y += 3) k.put(x, y, 0, C.sand);
    k.art(
      5,
      12,
      1,
      [
        '...########...',
        '..##......##..',
        '.##........##.',
        '.##........##.',
        '.##........##.',
        '..##......##..',
        '...##....##...',
        '.####....####.',
        '.####....####.',
      ],
      { '#': [C.blue, true] },
      3,
    );
    k.box(17, 17, 0, 6, 6, 3, C.red)
      .put(18, 18, 3, C.red)
      .put(21, 18, 3, C.red)
      .put(18, 21, 3, C.red)
      .put(21, 21, 3, C.red);
  }),
  scene('clone-hero', 'Clone Hero', '#B45AFF', 'rays', ['Clone Hero'], (k) => {
    k.box(8, 1, -1, 11, 24, 1, C.black);
    const lanes = [L.green, L.red, L.warm, L.blue, L.fire];
    lanes.forEach((e, i) => {
      k.box(9 + i * 2, 1, 0, 1, 24, 1, C.dark);
      k.lit(9 + i * 2, 22, 0, 1, 2, 1, e);
      for (const y of [(i * 7) % 19, (i * 5 + 9) % 19]) k.lit(9 + i * 2, 1 + y, 1, 2, 2, 1, e);
    });
    k.speaker(0, 2, 13)
      .box(20, 2, 0, 6, 6, 13, C.dark)
      .ring(22, 8, 4, 2, 1, C.metal, true)
      .ring(22, 8, 9, 2, 1, C.metal, true)
      .box(8, 0, 0, 11, 1, 5, C.slate)
      .lit(9, 0, 5, 9, 1, 1);
  }),
  scene('ddnet', 'DDNet', '#FFB84C', 'glow', ['DDNet'], (k) => {
    k.box(2, 8, -3, 22, 10, 3, C.dirt)
      .box(2, 8, -1, 22, 10, 1, C.grass)
      .box(19, 8, 0, 5, 10, 14, C.stone)
      .box(18, 8, 14, 6, 10, 1, C.grass);
    tee(k, 7, 13, 0, C.yellow, C.orange);
    k.line(11, 16, 6, 18, 16, 12, C.steel).lit(18, 16, 12, 1, 1, 2).lit(14, 17, 0, 2, 1, 1, L.cyan);
  }),
  scene('ddracenetwork', 'DDraceNetwork', '#5AA0FF', 'speed', ['DDRaceNetwork', 'DDrace'], (k) => {
    k.box(2, 8, -3, 22, 10, 3, C.slate).box(2, 8, -1, 22, 10, 1, C.steel);
    tee(k, 6, 13, 0, C.blue, C.dark);
    tee(k, 15, 12, 3, C.pink, C.red);
    k.line(9, 16, 5, 13, 15, 7, C.steel);
    for (let z = 0; z < 14; z++)
      k.box(22, 8, z, 1, 10, 1, z % 2 ? C.white : C.black).put(22, 17, z, z % 2 ? C.black : C.white);
    k.lit(21, 8, 14, 3, 10, 1);
  }),
  scene('teeworlds', 'Teeworlds', '#E0884C', 'glow', ['Teeworlds'], (k) => {
    k.box(2, 8, -3, 22, 10, 3, C.dirt).box(2, 8, -1, 22, 10, 1, C.grass).tree(4, 10, 5, 3);
    tee(k, 10, 13, 0, C.orange, C.brick);
    tee(k, 20, 13, 0, C.blue, C.purple);
    k.box(13, 17, 4, 4, 1, 2, C.steel)
      .lit(17, 17, 4, 1, 1, 1, L.fire)
      .box(11, 11, 14, 4, 4, 1, C.grass)
      .lit(12, 12, 15, 2, 2, 2, L.red);
  }),
  scene('iosoccer', 'IOSoccer', '#6FE05A', 'rays', ['Iosoccer server', 'IOSoccer'], (k) => {
    k.box(1, 1, -2, 24, 24, 2, C.grass);
    for (let y = 1; y < 25; y++) for (let x = 1; x < 25; x++) if ((x >> 2) % 2) k.put(x, y, -1, C.leaf);
    k.box(1, 12, -1, 24, 1, 1, C.white)
      .box(6, 3, 0, 1, 1, 8, C.white)
      .box(19, 3, 0, 1, 1, 8, C.white)
      .box(6, 3, 8, 14, 1, 1, C.white);
    for (let i = 7; i < 19; i++) for (let z = 0; z < 8; z++) if ((i + z) % 2) k.put(i, 1, z, C.steel);
    k.ball(12, 17, 3, 3, C.white);
    for (const [x, y, z] of [
      [12, 20, 3],
      [15, 17, 3],
      [12, 17, 6],
      [14, 19, 5],
      [10, 19, 1],
    ])
      k.put(x, y, z, C.black);
    for (const [x, y] of [
      [2, 2],
      [23, 2],
      [2, 23],
    ])
      k.box(x, y, 0, 1, 1, 14, C.metal).lit(x - 1, y, 14, 3, 1, 2);
  }),
  scene('league-sandbox', 'LeagueSandbox', '#C8A84C', 'halo', ['LeagueSandbox', 'League of Legends'], (k) => {
    k.land('grass')
      .road('y', 11, 5, C.sand)
      .cyl(6, 7, 0, 3, 3, C.stone)
      .cyl(6, 7, 3, 2, 8, C.bone)
      .lit(5, 6, 11, 3, 3, 4, L.cyan)
      .cyl(20, 18, 0, 3, 2, C.stone)
      .cyl(20, 18, 2, 1, 5, C.bone)
      .lit(20, 18, 7, 1, 1, 3, L.red);
    for (const y of [9, 13, 17]) k.box(12, y, 0, 3, 2, 4, C.blue).lit(13, y + 1, 3, 1, 1, 1);
    k.tree(20, 6, 4, 3, C.pine).tree(4, 20, 4, 3, C.pine).tree(18, 9, 3, 2, C.pine);
  }),
  scene('openra-dune', 'OpenRA: Dune 2000', '#F0A04C', 'sun', ['OpenRA - Dune2000'], (k) => {
    k.land('desert')
      .hill(6, 5, 5, 3, C.sand)
      .box(13, 4, 0, 8, 7, 5, C.bone)
      .cyl(16, 7, 5, 2, 4, C.metal)
      .lit(14, 10, 2, 6, 1, 1);
    for (let i = 0; i < 9; i++) k.cyl(5 + i * 0.7, 18 - i * 0.2, i, 3 - i * 0.1, 1, C.brick);
    k.cyl(12, 16, 9, 3, 2, C.brick)
      .cyl(12, 16, 11, 2, 1, C.red, true)
      .box(17, 17, 0, 6, 4, 3, C.steel)
      .lit(22, 18, 1, 1, 2, 1);
  }),
  scene('openra-red-alert', 'OpenRA: Red Alert', '#FF3C3C', 'storm', ['OpenRA - Red Alert'], (k) => {
    k.land('snow');
    tetrisBase(k, C.red);
    k.mast(17, 5, 0, 3, 13, C.metal, false).lit(17, 5, 13, 4, 4, 2).lit(14, 9, 9, 3, 1, 1).lit(12, 12, 6, 1, 1, 3);
    k.tank(7, 15, C.red).art(5, 12, 5, ['..#..', '#####', '.###.', '.#.#.'], { '#': [C.yellow, L.warm] });
  }),
  scene('openra-tiberian-dawn', 'OpenRA: Tiberian Dawn', '#5AFF6A', 'toxic', ['OpenRA - Tiberian Dawn'], (k) => {
    k.land('field');
    tetrisBase(k, C.yellow);
    for (const [x, y, h] of [
      [17, 6, 8],
      [20, 9, 5],
      [15, 10, 4],
      [21, 4, 6],
      [6, 18, 4],
      [18, 13, 3],
    ])
      k.crystal(x, y, h);
    k.tank(8, 17, C.yellow);
  }),
  scene('rby-mmo', 'RBY MMO Hub', '#9BD05A', 'glow', ['RBY MMO Hub (Gen1Recomp)', 'Gen1Recomp'], (k) => {
    k.land('grass').box(3, 7, 0, 12, 4, 19, C.steel).box(4, 10, 9, 10, 1, 9, C.dark).lit(5, 10, 10, 8, 1, 7);
    k.box(6, 10, 11, 2, 1, 4, C.leaf)
      .box(10, 10, 11, 2, 1, 4, C.leaf)
      .box(5, 11, 4, 3, 1, 1, C.black)
      .box(6, 11, 3, 1, 1, 3, C.black)
      .box(10, 11, 3, 1, 1, 2, C.red)
      .box(12, 11, 5, 1, 1, 2, C.red);
    for (let x = 15; x < 24; x += 2)
      for (let y = 5; y < 13; y += 2) if (k.has(x, y, -1)) k.box(x, y, 0, 1, 1, 3, C.leaf);
    k.person(6, 17, C.red)
      .box(6, 17, 7, 3, 1, 1, C.red)
      .person(17, 17, C.blue)
      .cyl(12, 20, 0, 1, 1, C.white)
      .cyl(12, 20, 1, 1, 1, C.red);
  }),
  scene('srb2', 'Sonic Robo Blast 2', '#4C8CFF', 'speed', ['Sonic Robo Blast 2'], (k) => {
    k.box(2, 8, -1, 22, 11, 1, C.leaf);
    for (let x = 0; x < 22; x++)
      for (let z = 0; z < 6; z++) k.box(2 + x, 8, -7 + z, 1, 11, 1, ((x >> 1) + (z >> 1)) % 2 ? C.orange : C.wood);
    k.ball(8, 13, 4, 4, C.blue)
      .box(3, 12, 6, 2, 2, 2, C.blue)
      .box(3, 12, 2, 2, 2, 2, C.blue)
      .lit(9, 17, 4, 2, 1, 2, L.white)
      .box(6, 14, 0, 3, 3, 1, C.red)
      .box(10, 14, 0, 3, 3, 1, C.red);
    for (const x of [15, 19]) k.ring(x, 14, 4, 2, 1, C.yellow, L.warm);
    k.box(21, 10, 0, 1, 1, 7, C.wood).box(20, 9, 7, 3, 3, 3, C.leaf);
  }),
  scene('terraria', 'Terraria', '#6FD85A', 'glow', ['Terraria Vanilla', 'Terraria'], (k) => {
    terraria(k, C.grass, C.dirt);
    k.tree(5, 12, 6, 3)
      .box(11, 10, 0, 9, 6, 6, C.wood)
      .box(10, 9, 6, 11, 8, 1, C.brick)
      .box(11, 10, 7, 9, 6, 1, C.brick)
      .lit(13, 15, 2, 2, 1, 2, L.warm)
      .box(17, 15, 0, 2, 1, 4, C.black)
      .ball(21, 13, 1, 1, C.green, true);
  }),
  scene('tmodloader', 'tModLoader', '#FF8A5A', 'embers', ['tModloader', 'tModLoader', 'tModLoader 1.4'], (k) => {
    terraria(k, C.red, C.purple);
    k.ball(12, 12, 12, 4, C.white)
      .lit(12, 16, 11, 3, 1, 3, L.red)
      .put(13, 17, 12, C.black)
      .line(8, 12, 10, 5, 12, 6, C.red)
      .line(9, 12, 9, 7, 13, 4, C.red)
      .line(12, 12, 8, 12, 13, 3, C.red)
      .box(16, 13, 0, 5, 3, 3, C.plank)
      .lit(16, 15, 1, 5, 1, 1, L.warm)
      .dead(4, 11, 6, C.purple);
  }),
  scene('tshock', 'TShock', '#5AD0FF', 'storm', ['tshock', 'tshock legacy'], (k) => {
    terraria(k, C.grass, C.dirt);
    k.rack(4, 9, 12, C.slate, 6, 6)
      .art(
        12,
        15,
        0,
        ['....###', '...###.', '..###..', '.######', '...###.', '..###..', '.##....', '#......'],
        { '#': [C.yellow, true] },
        2,
      )
      .tree(21, 11, 5, 2);
  }),
  scene('foundry-vtt', 'Foundry VTT', '#FF7A3C', 'glow', ['Foundry VTT'], (k) => {
    k.box(2, 3, -2, 22, 20, 2, C.wood).box(4, 5, 0, 18, 16, 1, C.bone);
    for (let i = 0; i < 18; i += 3)
      k.box(4 + i, 5, 0, 1, 16, 1, C.sand).box(4, 5 + Math.min(i, 15), 0, 18, 1, 1, C.sand);
    for (let z = 0; z < 9; z++) k.cyl(9, 11, 1 + z, 4.5 - Math.abs(z - 4), 1, C.brick);
    k.art(8, 15, 4, ['##.', '.#.', '###'], { '#': [C.white, true] })
      .person(18, 9, C.steel, 1)
      .person(16, 17, C.red, 1)
      .box(20, 15, 1, 2, 2, 4, C.stone)
      .lit(20, 15, 5, 2, 2, 1);
  }),
];
