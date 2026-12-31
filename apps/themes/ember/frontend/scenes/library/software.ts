import { C, type Kit, L } from '../kit.ts';
import { type RGB } from '../math.ts';
import { type Scene, scene } from '../types.ts';

const DIGITS: Record<string, string[]> = {
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '3': ['###', '..#', '.##', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
};

/** Version plate at the front edge of a deck, so that Postgres 16 and 17 can be told apart. */
const version = (k: Kit, value: string) => {
  const rows = [0, 1, 2, 3, 4].map((r) => [...value].map((d) => DIGITS[d][r]).join('.'));
  const w = rows[0].length;
  k.box(4, 22, 0, w + 2, 2, 7, C.dark).art(5, 24, 1, rows, { '#': [C.white, true] });
};

/** Discord-like gamepad face on a robot head. */
const chatBubble = (k: Kit, x: number, y: number, z: number, c: RGB = C.white, w = 7) => {
  k.box(x, y, z, w, 2, 5, c).box(x + 1, y, z - 1, 2, 2, 1, c);
  for (let i = 1; i < w - 1; i += 2) k.lit(x + i, y + 1, z + 2);
};

const elephant = (k: Kit, c: RGB) => {
  k.box(4, 7, 5, 11, 8, 8, c)
    .box(4, 7, 0, 3, 3, 5, c)
    .box(4, 12, 0, 3, 3, 5, c)
    .box(12, 7, 0, 3, 3, 5, c)
    .box(12, 12, 0, 3, 3, 5, c);
  k.box(14, 8, 8, 6, 6, 7, c)
    .box(20, 10, 3, 2, 2, 8, c)
    .box(21, 10, 2, 2, 2, 2, c)
    .box(13, 14, 8, 5, 1, 6, C.steel)
    .box(13, 6, 8, 5, 1, 6, C.steel)
    .lit(17, 13, 12, 1, 1, 1)
    .lit(19, 9, 12, 1, 1, 1)
    .box(20, 8, 7, 3, 1, 1, C.white)
    .box(20, 13, 7, 3, 1, 1, C.white);
};

const postgres = (v: string) =>
  scene(
    `postgres-${v}`,
    `PostgreSQL ${v}`,
    '#5AA0E0',
    'grid',
    [`Postgres ${v}`, `PostgreSQL ${v}`, ...(v === '17' ? ['Postgres', 'PostgreSQL'] : [])],
    (k) => {
      k.deck();
      elephant(k, C.blue);
      version(k, v);
    },
  );

const mongo = (v: string) =>
  scene(
    `mongodb-${v}`,
    `MongoDB ${v}`,
    '#4CD87A',
    'glow',
    [`MongoDB ${v}`, ...(v === '8' ? ['MongoDB', 'Mongo'] : [])],
    (k) => {
      k.deck();
      for (let z = 0; z < 19; z++) {
        const r = Math.sin(Math.min(1, z / 18) * Math.PI) * 5 + (z < 4 ? 0.4 : 0);
        for (let i = -Math.round(r); i <= Math.round(r); i++)
          k.box(12 + i, 10, 2 + z, 1, 3, 1, i > 0 ? C.green : C.leaf, i === 0);
      }
      k.box(12, 11, 0, 1, 1, 3, C.wood).drum(5, 6, 0, 3, 2).drum(20, 7, 0, 3, 2);
      version(k, v);
    },
  );

const redis = (v: string) =>
  scene(
    `redis-${v}`,
    `Redis ${v}`,
    '#FF5A4C',
    'glow',
    [`Redis-${v}`, `Redis ${v}`, ...(v === '7' ? ['Redis', 'Valkey'] : [])],
    (k) => {
      k.deck();
      for (let i = 0; i < 3; i++) k.box(5, 4, i * 6, 15, 15, 4, C.red).lit(7, 6, i * 6 + 4, 11, 11, i < 2 ? 2 : 0);
      k.lit(8, 8, 16, 3, 1, 1, L.white)
        .box(13, 7, 16, 4, 4, 1, C.white)
        .cyl(9, 14, 16, 1, 1, C.white)
        .lit(14, 14, 16, 3, 3, 1);
      version(k, v);
    },
  );

const gopher = (k: Kit) => {
  k.box(7, 8, 0, 11, 8, 15, C.teal)
    .box(8, 9, 15, 9, 6, 1, C.teal)
    .box(7, 10, 15, 2, 2, 2, C.teal)
    .box(16, 10, 15, 2, 2, 2, C.teal);
  k.box(8, 16, 9, 4, 1, 4, C.white)
    .box(13, 16, 9, 4, 1, 4, C.white)
    .box(10, 17, 10, 1, 1, 2, C.black)
    .box(15, 17, 10, 1, 1, 2, C.black)
    .box(11, 16, 6, 3, 2, 2, C.sand)
    .box(12, 16, 4, 1, 1, 2, C.white);
  k.box(5, 12, 5, 2, 2, 3, C.sand)
    .box(18, 12, 5, 2, 2, 3, C.sand)
    .box(8, 14, 0, 3, 4, 1, C.sand)
    .box(14, 14, 0, 3, 4, 1, C.sand);
};

const steam = (k: Kit, x: number, y: number, z: number) =>
  k
    .lit(x, y, z)
    .lit(x + 1, y, z + 1)
    .lit(x, y, z + 2)
    .lit(x + 1, y, z + 3);

const code = (k: Kit, x: number, y: number, z: number) =>
  k.screen(
    x,
    y,
    z,
    ['##.***.......', '..****.##....', '....##.*****.', '....***......', '..***.###....', '##...........'],
    { '#': [C.white, true], '*': [C.white, L.white] },
  );

export const software: Scene[] = [
  // ---- bots --------------------------------------------------------------------------------
  scene('aoede', 'Aoede', '#4CE07A', 'rings', ['Aoede'], (k) => {
    k.deck().box(6, 12, 0, 12, 3, 2, C.slate);
    k.ring(12, 12, 9, 6, 6, C.black, false, 3)
      .ring(12, 14, 9, 5, 1, C.green, true)
      .ring(12, 14, 9, 2, 2, C.green, true)
      .note(4, 18, 0)
      .note(18, 18, 2)
      .lamp(3, 5, 6)
      .lamp(21, 5, 6);
  }),
  scene('bastion', 'Bastion', '#FFB04C', 'glow', ['Bastion'], (k) => {
    k.land('stone')
      .tower(5, 5, 0, 3, 11)
      .tower(20, 5, 0, 3, 11)
      .tower(5, 20, 0, 3, 11)
      .wall(6, 5, 0, 14, 2, 7)
      .wall(5, 6, 0, 2, 14, 7);
    k.robot(9, 11, C.steel);
  }),
  scene('corpbot', 'CorpBot', '#7FC8FF', 'rain', ['CorpBot', 'CorpBot.py'], (k) => {
    k.deck()
      .robot(8, 6, C.rust)
      .box(3, 17, 0, 4, 3, 1, C.metal)
      .box(9, 19, 0, 1, 3, 1, C.metal)
      .lit(6, 20, 0)
      .box(17, 17, 0, 3, 2, 2, C.steel)
      .box(20, 19, 0, 2, 2, 1, C.dark)
      .lit(18, 18, 2, 1, 1, 1, L.red);
    chatBubble(k, 2, 5, 14);
  }),
  scene('dynamica', 'Dynamica', '#8C8CFF', 'rings', ['Dynamica'], (k) => {
    k.deck();
    for (let i = 0; i < 5; i++)
      k.box(3 + i * 4, 8, 0, 3, 6, 4 + ((i * 5) % 11), C.purple)
        .lit(3 + i * 4, 8, 4 + ((i * 5) % 11), 3, 6, 1)
        .lit(4 + i * 4, 13, 1, 1, 1, 2);
    k.ring(12, 19, 4, 3, 1, C.white, true)
      .box(11, 18, 0, 3, 2, 1, C.dark)
      .box(4, 18, 0, 3, 3, 1, C.dark, true)
      .box(18, 18, 0, 3, 3, 1, C.dark, true);
  }),
  scene('fragbot', 'fragbot', '#FF7A3C', 'embers', ['fragbot'], (k) => {
    k.deck().robot(4, 6, C.green);
    k.ball(18, 15, 5, 4, C.leaf, false, 5)
      .box(17, 14, 10, 3, 3, 2, C.metal)
      .line(20, 14, 12, 22, 17, 8, C.metal)
      .lit(18, 19, 4, 2, 1, 1)
      .lit(16, 19, 7, 5, 1, 1);
  }),
  scene('game-server-watcher', 'Game Server Watcher', '#5AE0D0', 'rings', ['Game Server Watcher'], (k) => {
    k.deck().rack(3, 3, 12).rack(16, 3, 9);
    k.art(
      6,
      17,
      3,
      [
        '....#####....',
        '..##.....##..',
        '.#...eee...#.',
        '#...eekee...#',
        '.#...eee...#.',
        '..##.....##..',
        '....#####....',
      ],
      { '#': C.white, e: [C.teal, true], k: C.black },
      2,
    ).box(11, 15, 0, 3, 2, 3, C.dark);
  }),
  scene('jmusicbot', 'JMusicBot', '#FF6AA8', 'rings', ['JMusicBot'], (k) => {
    k.deck()
      .robot(8, 7, C.pink)
      .box(5, 9, 13, 3, 3, 4, C.black)
      .box(18, 9, 13, 3, 3, 4, C.black)
      .box(7, 10, 18, 11, 1, 1, C.black)
      .box(7, 10, 17, 1, 1, 1, C.black)
      .note(3, 18, 2)
      .note(19, 17, 0);
  }),
  scene('muse', 'Muse', '#C88CFF', 'halo', ['Muse'], (k) => {
    k.deck()
      .cyl(11, 12, 0, 8, 1, C.dark)
      .cyl(11, 12, 1, 7, 1, C.black)
      .tube(11, 12, 1, 5, 1, C.stone)
      .cyl(11, 12, 1, 2, 1, C.purple, true)
      .cyl(11, 12, 2, 0, 1, C.white);
    k.box(20, 5, 0, 2, 2, 5, C.steel).line(20, 6, 5, 14, 12, 3, C.steel).lit(14, 12, 2).note(4, 20, 3).note(17, 21, 5);
  }),
  scene('parkertron', 'parkertron', '#FFD04C', 'grid', ['parkertron'], (k) => {
    k.deck().robot(4, 8, C.yellow);
    chatBubble(k, 14, 14, 9, C.white, 9);
    chatBubble(k, 13, 6, 16, C.steel, 7);
    k.box(17, 17, 0, 5, 4, 3, C.dark).lit(18, 20, 1, 3, 1, 1);
  }),
  scene('pixel-bot', 'pixel-bot', '#5AFF9A', 'grid', ['pixel-bot'], (k) => {
    k.deck()
      .box(8, 9, 0, 9, 3, 2, C.dark)
      .art(
        6,
        12,
        2,
        [
          '..#.....#..',
          '...#...#...',
          '..#######..',
          '.##.###.##.',
          '###########',
          '#.#######.#',
          '#.#.....#.#',
          '...##.##...',
        ].flatMap((r) => [r, r].slice(0, r === '###########' ? 2 : 1)),
        { '#': [C.green, true] },
        3,
      );
    k.box(3, 19, 0, 2, 2, 2, C.red).box(6, 20, 0, 2, 2, 2, C.blue).box(18, 18, 0, 3, 3, 3, C.yellow);
  }),
  scene('red-bot', 'Red', '#FF4C4C', 'halo', ['Red', 'Red-DiscordBot', 'Red Discord Bot'], (k) => {
    k.deck().robot(7, 7, C.red);
    k.gear(4, 20, 4, 2, C.steel)
      .box(18, 17, 0, 3, 3, 3, C.red)
      .box(18, 17, 4, 3, 3, 3, C.brick)
      .lit(18, 19, 1, 3, 1, 1);
  }),
  scene('ree6', 'Ree6', '#5AA8FF', 'snow', ['Ree6'], (k) => {
    k.deck()
      .box(6, 8, 0, 11, 8, 6, C.white)
      .box(6, 6, 6, 11, 9, 8, C.white)
      .box(6, 8, 14, 2, 3, 3, C.white)
      .box(15, 8, 14, 2, 3, 3, C.white)
      .lit(8, 14, 9, 2, 1, 2)
      .lit(13, 14, 9, 2, 1, 2)
      .box(11, 15, 7, 1, 1, 1, C.pink)
      .box(17, 10, 2, 5, 2, 2, C.steel)
      .box(7, 15, 0, 3, 3, 2, C.steel)
      .box(13, 15, 0, 3, 3, 2, C.steel)
      .box(7, 14, 5, 9, 2, 1, C.blue, true);
  }),
  scene('sinusbot', 'SinusBot', '#FF9A3C', 'rings', ['Sinusbot', 'SinusBot'], (k) => {
    k.deck();
    for (let i = 0; i < 22; i++) k.box(2 + i, 12, 8 + Math.round(Math.sin(i / 3.4) * 6), 1, 3, 2, C.orange, true);
    k.box(2, 10, 0, 22, 2, 1, C.dark)
      .speaker(3, 3, 10)
      .speaker(15, 3, 10)
      .box(9, 18, 0, 7, 4, 2, C.slate)
      .lit(10, 21, 1, 5, 1, 1);
  }),
  scene('big-brother-bot', 'Big Brother Bot', '#FF5A6A', 'rays', ['Big Brother Bot', 'B3'], (k) => {
    k.deck()
      .box(11, 5, 0, 3, 3, 12, C.metal)
      .box(6, 6, 12, 13, 7, 7, C.steel)
      .box(8, 13, 13, 8, 2, 5, C.dark)
      .lit(10, 15, 14, 4, 1, 3)
      .box(6, 6, 19, 13, 8, 1, C.slate);
    for (const x of [4, 9, 14, 19]) k.person(x, 20, C.slate);
  }),
  scene('jts3servermod', 'JTS3ServerMod', '#5AC8FF', 'grid', ['JTS3ServerMod'], (k) => {
    k.deck()
      .robot(5, 6, C.blue)
      .ring(18, 14, 8, 5, 1, C.steel, true, 1)
      .box(12, 14, 5, 2, 3, 5, C.dark)
      .box(22, 14, 5, 2, 3, 5, C.dark)
      .gear(19, 20, 4, 2, C.metal);
  }),
  scene('phantombot', 'PhantomBot', '#A07AFF', 'moon', ['PhantomBot'], (k) => {
    k.deck([48, 42, 60]);
    for (let z = 0; z < 16; z++)
      k.cyl(11, 11, 2 + z, z > 11 ? 5 - (z - 11) * 0.8 : 5, 1, C.purple, z < 2 || z % 6 === 5);
    k.box(8, 16, 10, 2, 1, 3, C.black)
      .box(12, 16, 10, 2, 1, 3, C.black)
      .lit(8, 16, 11, 1, 1, 1, L.white)
      .lit(12, 16, 11, 1, 1, 1, L.white);
    chatBubble(k, 16, 17, 6);
  }),
  scene('sogebot', 'sogeBot', '#B45AFF', 'glow', ['SogeBot', 'sogeBot'], (k) => {
    k.deck()
      .robot(13, 4, C.purple)
      .art(
        3,
        17,
        2,
        [
          '##########',
          '#........#',
          '#..#..#..#',
          '#..#..#..#',
          '#..#..#..#',
          '#........#',
          '###...####',
          '..##.##...',
          '...##.....',
        ],
        { '#': [C.purple, true], '.': C.white },
        2,
      )
      .box(5, 15, 0, 6, 3, 2, C.dark);
  }),

  // ---- databases and search ----------------------------------------------------------------
  mongo('7'),
  mongo('8'),
  redis('5'),
  redis('6'),
  redis('7'),
  postgres('13'),
  postgres('14'),
  postgres('15'),
  postgres('16'),
  postgres('17'),
  scene('mariadb', 'MariaDB', '#5AC0D8', 'deep', ['MariaDB', 'MySQL'], (k) => {
    k.sea([26, 62, 82])
      .box(3, 12, 0, 13, 5, 4, C.steel)
      .box(14, 13, 2, 6, 3, 4, C.steel)
      .box(20, 14, 3, 3, 1, 2, C.steel)
      .box(1, 13, 1, 3, 3, 3, C.steel)
      .box(-1, 11, 3, 2, 7, 1, C.steel)
      .box(8, 14, 4, 3, 1, 3, C.steel)
      .lit(18, 15, 4)
      .box(8, 17, 0, 4, 2, 1, C.metal);
    k.box(2, 2, -1, 10, 8, 2, C.stone).drum(7, 6, 1, 3, 3);
  }),
  scene('rethinkdb', 'RethinkDB', '#7FE0C8', 'grid', ['rethinkdb', 'RethinkDB'], (k) => {
    k.deck().drum(12, 11, 0, 7, 3, C.teal, true, 6);
    k.lit(3, 20, 0, 1, 1, 7)
      .lit(3, 20, 6, 7, 1, 1)
      .lit(8, 20, 5)
      .lit(8, 20, 7)
      .lit(22, 4, 0, 1, 1, 9)
      .lit(22, 4, 8, 1, 8, 1);
  }),
  scene('elasticsearch', 'Elasticsearch', '#FFC83C', 'grid', ['Elasticsearch', 'OpenSearch'], (k) => {
    k.deck();
    for (const [x, z, c, e] of [
      [6, 13, C.teal, L.cyan],
      [6, 7, C.yellow, true],
      [6, 1, C.pink, L.pink],
    ] as const)
      k.box(x, 7, z, 10, 6, 4, c)
        .cyl(x + 11, 10, z, 2, 4, c)
        .lit(x + 1, 12, z + 1, 8, 1, 1, e);
    k.ring(17, 18, 7, 3, 1, C.steel, true).line(19, 18, 4, 22, 18, 1, C.wood);
  }),
  scene('meilisearch', 'Meilisearch', '#FF4C9A', 'glow', ['Meilisearch'], (k) => {
    k.deck();
    for (let i = 0; i < 3; i++)
      for (let z = 0; z < 13; z++) k.box(4 + i * 5 + (z >> 1), 11, 1 + z, 3, 3, 1, C.pink, i === 1);
    k.ring(19, 18, 6, 3, 1, C.white, true).line(21, 18, 3, 23, 18, 0, C.steel);
  }),
  scene('minio', 'MinIO', '#FF3C5A', 'grid', ['Minio S3', 'MinIO'], (k) => {
    k.deck();
    for (const [x, y, h] of [
      [6, 7, 9],
      [16, 7, 9],
      [11, 16, 7],
    ]) {
      for (let z = 0; z < h; z++) k.tube(x, y, z, 3 + (z > h / 2 ? 1 : 0), 1, C.steel);
      k.cyl(x, y, h - 3, 2, 1, C.red, true).tube(x, y, h - 1, 4, 1, C.red);
    }
    k.art(19, 20, 0, ['.###', '##..', '.##.', '..##', '..##', '###.', '.#..'], { '#': [C.white, true] });
  }),

  // ---- monitoring and messaging ------------------------------------------------------------
  scene('grafana', 'Grafana', '#FF8A2A', 'sun', ['Grafana'], (k) => {
    k.deck().screen(
      3,
      10,
      0,
      [
        '.............',
        '..........##.',
        '...#.....##..',
        '..###...##...',
        '.##.##.##....',
        '##...###.....',
        '.............',
        '*.*.*.*.*.*.*',
      ],
      { '#': [C.white, true], '*': [C.white, L.warm] },
    );
    k.box(18, 4, 0, 5, 5, 12, C.slate).lit(18, 8, 3, 5, 1, 1).lit(18, 8, 7, 5, 1, 1).lit(22, 4, 5, 1, 5, 1, L.green);
    for (let i = 0; i < 6; i++) k.box(5 + i * 3, 19, 0, 2, 2, 2 + ((i * 7) % 6), C.orange, i % 2 === 0);
  }),
  scene('loki', 'Loki', '#FFD23C', 'fog', ['Loki', 'Grafana Loki'], (k) => {
    k.deck();
    for (let i = 0; i < 6; i++) k.cyl(6 + (i % 3) * 2, 8, (i % 3) + (i > 2 ? 4 : 0), 0, 1, C.wood);
    for (const [y, z] of [
      [6, 1],
      [11, 1],
      [8, 5],
    ])
      for (let x = 3; x < 15; x++) k.box(x, y, z, 1, 4, 3, C.wood).box(x, y + 1, z - 1, 1, 2, 5, C.wood);
    k.lit(14, 7, 1, 1, 2, 2).lit(14, 12, 1, 1, 2, 2).lit(14, 9, 5, 1, 2, 2);
    k.art(
      16,
      17,
      1,
      ['#.....#', '##...##', '.#####.', '.#####.', '.e.#.e.', '.#####.', '..###..'],
      { '#': C.green, e: [C.yellow, true] },
      2,
    );
  }),
  scene('prometheus', 'Prometheus', '#FF6A2A', 'embers', ['Prometheus'], (k) => {
    k.land('stone')
      .cyl(12, 12, 0, 6, 2, C.slate)
      .cyl(12, 12, 2, 2, 8, C.bone)
      .cyl(12, 12, 10, 4, 1, C.bone)
      .cyl(12, 12, 11, 4, 1, C.stone, true)
      .lit(10, 11, 12, 5, 4, 4)
      .lit(11, 11, 16, 3, 3, 3)
      .lit(12, 12, 19, 1, 1, 3);
    for (let i = 0; i < 5; i++) k.box(3 + i * 4, 21, 0, 2, 2, 1 + i, C.orange, i % 2 === 0);
  }),
  scene('uptime-kuma', 'Uptime Kuma', '#5CDD8B', 'glow', ['Uptime Kuma'], (k) => {
    k.deck()
      .box(6, 8, 0, 12, 8, 7, C.wood)
      .box(5, 7, 7, 14, 9, 9, C.wood)
      .box(5, 9, 16, 3, 3, 2, C.wood)
      .box(16, 9, 16, 3, 3, 2, C.wood)
      .box(9, 16, 8, 6, 2, 4, C.sand)
      .box(11, 18, 10, 2, 1, 1, C.black)
      .lit(7, 15, 12, 2, 1, 2)
      .lit(15, 15, 12, 2, 1, 2);
    for (let i = 0; i < 10; i++) k.lit(3 + i * 2, 21, 0, 1, 1, 4, i === 7 ? L.warm : true);
  }),
  scene('nats', 'NATS', '#4CC0F0', 'speed', ['NATS'], (k) => {
    k.deck();
    for (const [x, y] of [
      [4, 4],
      [18, 4],
      [4, 18],
      [18, 18],
    ])
      k.box(x, y, 0, 4, 4, 5, C.slate).lit(x + 1, y + 1, 5, 2, 2, 1);
    k.box(10, 10, 0, 6, 6, 9, C.blue).lit(11, 15, 3, 4, 1, 4).lit(15, 11, 3, 1, 4, 4);
    k.lit(8, 12, 1, 2, 1, 1)
      .lit(16, 13, 1, 2, 1, 1)
      .line(6, 6, 6, 12, 12, 10, C.steel, true)
      .line(20, 6, 6, 13, 12, 10, C.steel, true)
      .line(6, 20, 6, 12, 13, 10, C.steel, true);
  }),
  scene('rabbitmq', 'RabbitMQ', '#FF7A2A', 'glow', ['RabbitMQ'], (k) => {
    k.deck()
      .box(7, 7, 0, 10, 9, 8, C.orange)
      .box(8, 9, 8, 8, 7, 6, C.orange)
      .box(9, 11, 14, 2, 2, 8, C.orange)
      .box(13, 11, 14, 2, 2, 8, C.orange)
      .box(9, 12, 15, 1, 1, 6, C.pink)
      .lit(10, 15, 11, 1, 1, 2, L.white)
      .lit(13, 15, 11, 1, 1, 2, L.white)
      .box(11, 16, 9, 2, 1, 1, C.white);
    for (let i = 0; i < 4; i++) k.box(3 + i * 5, 20, 0, 4, 3, 3, C.bone).lit(4 + i * 5, 22, 1, 2, 1, 1);
  }),

  // ---- code and files ----------------------------------------------------------------------
  scene('code-server', 'code-server', '#4CA8FF', 'grid', ['Code-Server', 'VS Code Server'], (k) => {
    k.deck();
    code(k, 4, 9, 0);
    k.box(5, 14, 0, 12, 4, 1, C.metal);
    for (let i = 0; i < 11; i += 2) k.put(6 + i, 15, 1, C.white).put(6 + i, 16, 1, C.white);
    k.rack(19, 4, 11, C.slate, 5, 5).cyl(20, 17, 0, 1, 3, C.white);
    steam(k, 20, 17, 4);
  }),
  scene('gitea', 'Gitea', '#7BC96F', 'glow', ['Gitea'], (k) => {
    k.deck([46, 56, 50])
      .cyl(10, 11, 0, 7, 1, C.white)
      .cyl(10, 11, 1, 5, 7, C.green)
      .cyl(10, 11, 8, 4, 1, C.brick, true)
      .ring(17, 10, 5, 3, 1, C.green, false, 2)
      .box(9, 15, 3, 3, 2, 3, C.white)
      .lit(10, 16, 4);
    steam(k, 8, 10, 11);
    steam(k, 12, 11, 12);
    k.box(17, 18, 0, 3, 3, 3, C.plank).box(4, 19, 0, 4, 2, 1, C.brick);
  }),
  scene('forgejo', 'Forgejo', '#FF7A3C', 'embers', ['Forgejo'], (k) => {
    k.land('ash')
      .box(4, 7, 0, 8, 6, 2, C.slate)
      .box(5, 8, 2, 5, 4, 2, C.stone)
      .box(3, 7, 4, 11, 6, 3, C.metal)
      .lit(5, 8, 7, 5, 3, 1);
    k.lit(16, 14, 0, 1, 1, 17)
      .line(16, 14, 5, 21, 14, 10, C.orange, true)
      .lit(21, 14, 10, 1, 1, 3)
      .ball(16, 14, 17, 1, C.white, L.white)
      .ball(21, 14, 14, 1, C.white, L.white)
      .ball(16, 14, 1, 1, C.white, L.white);
  }),
  scene('haste-server', 'Hastebin', '#5AE0E0', 'speed', ['haste-server', 'Hastebin'], (k) => {
    k.deck().box(6, 9, 1, 11, 2, 16, C.white);
    for (let i = 0; i < 6; i++) k.lit(8, 11, 14 - i * 2, 4 + ((i * 5) % 5), 1, 1);
    k.box(17, 8, 9, 5, 1, 4, C.steel).box(1, 8, 9, 5, 1, 4, C.steel).lit(2, 16, 0, 5, 1, 1).lit(1, 19, 0, 8, 1, 1);
  }),
  scene('languagetool', 'LanguageTool', '#7A8CFF', 'glow', ['LanguageTool'], (k) => {
    k.deck()
      .book(4, 6, 0, C.blue, 13, 14)
      .art(6, 16, 5, ['..##..', '.#..#.', '.#..#.', '.####.', '.#..#.', '.#..#.'], { '#': [C.white, true] }, 2);
    for (let i = 0; i < 9; i++) k.lit(6 + i, 19, 4 + (i % 2), 1, 1, 1, L.red);
    k.line(19, 18, 0, 22, 10, 10, C.yellow).lit(19, 18, 0);
  }),
  scene('reposilite', 'Reposilite', '#C8D0E0', 'glow', ['Reposilite'], (k) => {
    k.deck().box(3, 4, 0, 19, 6, 1, C.wood);
    for (let z = 0; z < 3; z++) {
      k.box(3, 4, z * 6, 19, 6, 1, C.wood);
      for (let i = 0; i < 4; i++)
        if ((i + z) % 4 !== 3) k.crate(4 + i * 4 + (i >> 1), 5, z * 6 + 1, 3).lit(5 + i * 4 + (i >> 1), 7, z * 6 + 2);
    }
    k.box(3, 4, 0, 1, 6, 18, C.wood).box(21, 4, 0, 1, 6, 18, C.wood).robot(8, 13, C.white, 0);
  }),
  scene('sftp-share', 'SFTP Storage Share', '#FFC84C', 'grid', ['SFTP Storage Share'], (k) => {
    k.deck().box(4, 6, 0, 15, 9, 9, C.yellow).box(4, 6, 9, 6, 9, 2, C.yellow).box(5, 15, 0, 15, 1, 8, C.plank);
    k.box(11, 16, 1, 5, 2, 4, C.steel).ring(13, 17, 5, 2, 1, C.steel).lit(13, 17, 2, 1, 1, 2);
    for (let i = 0; i < 3; i++) k.box(5 + i * 4, 9, 9, 3, 1, 5, C.white);
    k.lit(20, 20, 0, 1, 1, 4).lit(19, 20, 3, 3, 1, 1).lit(4, 20, 0, 1, 1, 4).lit(3, 20, 1, 3, 1, 1);
  }),
  scene('rathole', 'rathole', '#FF9A5A', 'fog', ['Rathole', 'rathole'], (k) => {
    k.land('stone')
      .box(3, 4, 0, 19, 4, 13, C.brick)
      .clear(9, 7, 0, 7, 1, 7)
      .box(9, 6, 0, 7, 1, 7, C.black, true)
      .clear(9, 7, 6, 1, 1, 1);
    k.box(9, 12, 1, 7, 5, 4, C.stone)
      .box(16, 13, 1, 4, 3, 3, C.stone)
      .box(20, 14, 1, 1, 1, 1, C.pink)
      .box(15, 12, 5, 2, 1, 2, C.pink)
      .box(15, 16, 4, 2, 1, 2, C.pink)
      .lit(18, 15, 3)
      .line(8, 14, 1, 2, 18, 0, C.pink)
      .box(10, 16, 0, 1, 1, 1, C.pink)
      .box(14, 16, 0, 1, 1, 1, C.pink);
  }),
  scene('yarr', 'yarr', '#FFA03C', 'rings', ['Yarr', 'yarr'], (k) => {
    k.deck().box(5, 9, 0, 13, 2, 15, C.orange).lit(7, 11, 2, 2, 1, 2, L.white);
    for (const r of [6, 10])
      for (let a = 0; a <= 20; a++) {
        const t = (a / 20) * (Math.PI / 2);
        k.lit(7 + Math.cos(t) * r, 11, 2 + Math.sin(t) * r, 1, 1, 1, L.white).lit(
          7 + Math.cos(t) * (r - 1),
          11,
          2 + Math.sin(t) * (r - 1),
          1,
          1,
          1,
          L.white,
        );
      }
    k.box(5, 17, 0, 6, 4, 1, C.white).box(13, 17, 0, 6, 4, 1, C.white).lit(6, 18, 1, 4, 1, 1).lit(14, 18, 1, 4, 1, 1);
  }),
  scene('5e-tools', '5e.tools', '#E0503C', 'glow', ['5e Tools', '5e.tools'], (k) => {
    k.deck([62, 48, 44]).book(3, 5, 0, C.red, 13, 15).book(4, 6, 4, C.purple, 11, 13);
    for (let z = 0; z < 9; z++) k.cyl(10, 12, 8 + z, 4.5 - Math.abs(z - 4), 1, C.red, z === 4);
    k.cyl(20, 18, 0, 1, 4, C.bone)
      .lit(20, 18, 4, 1, 1, 2, L.fire)
      .cyl(20, 5, 0, 1, 6, C.bone)
      .lit(20, 5, 6, 1, 1, 2, L.fire);
  }),
  scene('folding-at-home', 'Folding@home', '#5AC8A0', 'nebula', ['Folding@Home', 'Folding at Home'], (k) => {
    k.deck();
    const colors = [C.teal, C.red, C.yellow, C.blue];
    let last: [number, number, number] | null = null;
    for (let i = 0; i < 12; i++) {
      const p: [number, number, number] = [12 + Math.cos(i * 0.95) * 6, 12 + Math.sin(i * 0.95) * 6, 3 + i * 1.5];
      if (last) k.line(...last, ...p, C.steel);
      k.ball(p[0], p[1], p[2], 1, colors[i % 4], i % 3 === 0);
      last = p;
    }
  }),

  // ---- voice and streaming -----------------------------------------------------------------
  scene('lavalink', 'Lavalink', '#FF5A2A', 'embers', ['Lavalink'], (k) => {
    k.land('lava').speaker(3, 4, 14).speaker(15, 4, 14);
    k.pool(12, 17, 5, C.red, true).lit(9, 10, 0, 7, 3, 1).lit(11, 5, 0, 3, 6, 1).note(11, 16, 3).note(18, 18, 4);
  }),
  scene('owncast', 'Owncast', '#8C6AFF', 'rings', ['owncast.online', 'Owncast'], (k) => {
    k.deck()
      .box(4, 9, 6, 12, 7, 8, C.purple)
      .box(16, 11, 8, 3, 3, 4, C.dark)
      .box(19, 10, 7, 1, 5, 6, C.metal)
      .lit(20, 11, 8, 1, 3, 4, L.white)
      .lit(5, 15, 11, 2, 1, 2, L.red)
      .cyl(7, 12, 14, 2, 2, C.dark)
      .cyl(12, 12, 14, 2, 2, C.dark);
    k.line(9, 12, 5, 4, 12, 0, C.metal)
      .line(9, 12, 5, 14, 12, 0, C.metal)
      .line(9, 12, 5, 9, 17, 0, C.metal)
      .mast(20, 18, 0, 2, 9, C.metal);
  }),
  scene(
    'teamspeak-3',
    'TeamSpeak 3',
    '#5A9AFF',
    'rings',
    ['Teamspeak3 Server', 'Teamspeak3 Server ARM64', 'TeamSpeak 3'],
    (k) => {
      k.deck()
        .ring(12, 10, 10, 8, 1, C.steel, false, 3)
        .box(3, 9, 5, 3, 5, 8, C.blue)
        .box(19, 9, 5, 3, 5, 8, C.blue)
        .lit(3, 13, 7, 3, 1, 4)
        .lit(19, 13, 7, 3, 1, 4)
        .line(5, 14, 6, 11, 18, 3, C.steel)
        .lit(11, 18, 2, 2, 1, 2)
        .clear(6, 9, 0, 13, 5, 6);
      k.box(8, 10, 0, 9, 4, 3, C.slate).lit(9, 13, 1, 7, 1, 1);
    },
  ),
  scene(
    'teamspeak-6',
    'TeamSpeak 6',
    '#4CE0FF',
    'halo',
    ['Teamspeak6 Server', 'Teamspeak6 Server ARM64', 'TeamSpeak 6', 'TeamSpeak'],
    (k) => {
      k.deck()
        .cyl(12, 11, 0, 3, 2, C.dark)
        .box(12, 11, 2, 1, 1, 6, C.steel)
        .cyl(12, 11, 8, 3, 7, C.metal)
        .ball(12, 11, 15, 3, C.steel)
        .cyl(12, 11, 10, 3, 1, C.dark, true)
        .cyl(12, 11, 13, 3, 1, C.dark, true);
      for (const [x, y] of [
        [3, 5],
        [19, 5],
        [3, 19],
        [18, 19],
      ])
        k.person(x, y, C.blue).lit(x + 1, y, 8);
    },
  ),
  scene('ts3-manager', 'TS3 Manager', '#6AB0FF', 'grid', ['TS3 Manager'], (k) => {
    k.deck().screen(
      5,
      9,
      0,
      ['#...****.....', '.#...*****...', '.#...***.....', '#...******...', '.#...****....', '#...***......'],
      { '#': [C.white, true], '*': [C.white, L.white] },
    );
    k.box(3, 15, 0, 2, 4, 5, C.dark)
      .box(10, 15, 0, 2, 4, 5, C.dark)
      .ring(7, 17, 5, 4, 1, C.steel)
      .lit(3, 18, 1, 2, 1, 3)
      .lit(10, 18, 1, 2, 1, 3)
      .gear(19, 18, 4, 3, C.metal);
  }),
  scene('mumble', 'Mumble', '#7FD07A', 'rings', ['Mumble Server', 'Mumble', 'Murmur'], (k) => {
    k.deck();
    k.ball(12, 11, 9, 6, C.white)
      .ring(12, 12, 10, 8, 1, C.dark, false, 2)
      .box(4, 11, 7, 2, 4, 6, C.dark)
      .box(19, 11, 7, 2, 4, 6, C.dark)
      .lit(9, 17, 10, 2, 1, 2)
      .lit(14, 17, 10, 2, 1, 2)
      .line(5, 15, 7, 10, 18, 5, C.dark)
      .lit(11, 18, 5, 2, 1, 1);
  }),

  // ---- languages ---------------------------------------------------------------------------
  scene('bun', 'Bun', '#F5DDB8', 'glow', ['Bun'], (k) => {
    k.deck().box(5, 6, 1, 14, 12, 3, C.bone);
    for (let z = 0; z < 8; z++)
      k.box(
        5 + (z >> 2) + (z > 5 ? 1 : 0),
        6 + (z >> 2) + (z > 5 ? 1 : 0),
        4 + z,
        14 - ((z >> 2) + (z > 5 ? 1 : 0)) * 2,
        12 - ((z >> 2) + (z > 5 ? 1 : 0)) * 2,
        1,
        C.plank,
      );
    k.lit(8, 17, 5, 1, 1, 2).lit(14, 17, 5, 1, 1, 2).box(10, 18, 4, 3, 1, 1, C.pink).lit(4, 20, 0, 16, 1, 1);
    steam(k, 11, 12, 13);
  }),
  scene('csharp', 'C#', '#9A6AFF', 'grid', ['Generic C#', 'C#', '.NET', 'dotnet'], (k) => {
    k.deck([50, 44, 66])
      .box(3, 9, 0, 19, 3, 2, C.dark)
      .art(
        3,
        12,
        2,
        [
          '.#####....#..#..',
          '##...##...#..#..',
          '#.......########',
          '#.........#..#..',
          '#.......########',
          '##...##...#..#..',
          '.#####....#..#..',
        ],
        { '#': [C.purple, true] },
        3,
      );
    k.box(5, 18, 0, 4, 3, 2, C.purple).box(11, 18, 0, 4, 3, 4, C.purple).box(17, 18, 0, 4, 3, 3, C.purple);
  }),
  scene('dart', 'Dart', '#4CC8F0', 'rings', ['dart generic', 'Dart'], (k) => {
    k.deck().cyl(12, 8, 0, 2, 2, C.dark);
    for (const [r, c, e] of [
      [9, C.dark, false],
      [7, C.white, false],
      [5, C.blue, false],
      [3, C.white, false],
      [1, C.teal, true],
    ] as const)
      k.ring(12, 9, 11, r, r, c, e, 2);
    k.line(13, 12, 12, 17, 19, 14, C.steel)
      .box(16, 18, 13, 3, 1, 3, C.teal, true)
      .box(17, 20, 13, 1, 1, 3, C.teal, true);
  }),
  scene('deno', 'Deno', '#E8ECF5', 'rain', ['Deno Generic', 'Deno'], (k) => {
    k.land('grass').box(5, 9, 4, 11, 8, 7, C.white);
    for (const [x, y] of [
      [5, 9],
      [5, 14],
      [13, 9],
      [13, 14],
    ])
      k.box(x, y, 0, 3, 3, 4, C.white);
    k.box(14, 11, 10, 3, 4, 11, C.white)
      .box(14, 11, 20, 7, 4, 4, C.white)
      .lit(18, 14, 22)
      .box(3, 12, 8, 2, 1, 3, C.white)
      .pool(20, 20, 3)
      .tree(4, 4, 3, 2);
  }),
  scene('elixir', 'Elixir', '#A06AE0', 'fog', ['Elixir', 'Erlang'], (k) => {
    k.deck([50, 42, 62]);
    for (let z = 0; z < 17; z++) {
      const r = z < 9 ? 3 + Math.sin((z / 9) * Math.PI) * 3.4 : 2.4 - (z > 14 ? -1 : 0);
      k.cyl(12, 11, z, r, 1, z < 7 ? C.purple : C.ice, z < 7 && z > 0);
    }
    k.cyl(12, 11, 17, 2, 2, C.wood)
      .lit(12, 17, 3, 1, 1, 1, L.white)
      .lit(5, 18, 0, 1, 1, 1)
      .lit(19, 17, 2)
      .lit(7, 6, 10);
  }),
  scene('golang', 'Go', '#4CD8F0', 'glow', ['golang generic', 'Go', 'Golang'], (k) => {
    k.deck();
    gopher(k);
  }),
  scene('java', 'Java', '#FF9A4C', 'smoke', ['Generic Java', 'Java'], (k) => {
    k.deck().cyl(11, 12, 0, 8, 1, C.white).cyl(11, 12, 1, 4, 1, C.white);
    for (let z = 0; z < 8; z++) k.cyl(11, 12, 2 + z, 4 + z * 0.22, 1, C.white);
    k.cyl(11, 12, 10, 4, 1, C.wood).ring(18, 11, 6, 3, 1, C.white, false, 2).lit(8, 17, 5, 6, 1, 1, L.blue);
    for (let z = 0; z < 8; z++)
      k.lit(9 + Math.round(Math.sin(z / 1.5)), 12, 12 + z).lit(13 + Math.round(Math.sin(z / 1.5 + 1)), 12, 12 + z);
  }),
  scene('luvit', 'Luvit', '#6A8CFF', 'moon', ['luvit generic', 'Luvit', 'Lua'], (k) => {
    k.deck([42, 44, 66])
      .ball(11, 11, 8, 8, C.blue)
      .ball(15, 13, 12, 2, C.white, true)
      .ball(21, 5, 18, 2, C.white, true)
      .lit(6, 19, 6, 1, 1, 1)
      .cyl(11, 11, 0, 4, 1, C.dark);
  }),
  scene('nodejs', 'Node.js', '#7BD04C', 'glow', ['node.js generic', 'Node.js', 'nodejs', 'node'], (k) => {
    k.deck();
    for (let z = 0; z < 16; z++) {
      for (let i = -7; i <= 7; i++)
        for (let j = -7; j <= 7; j++)
          if (Math.abs(i - j) <= 7 && Math.abs(i) <= 7 && Math.abs(j) <= 7)
            k.put(
              12 + i,
              12 + j,
              z,
              C.leaf,
              z % 5 === 4 && (Math.abs(i - j) === 7 || Math.abs(i) === 7 || Math.abs(j) === 7),
            );
    }
    k.art(8, 20, 5, ['..##', '..##', '..##', '#.##', '####', '.##.'], { '#': [C.white, L.white] });
  }),
  scene('nodemon', 'nodemon', '#B8E04C', 'embers', ['nodemon'], (k) => {
    k.deck();
    k.ball(12, 11, 8, 6, C.leaf)
      .box(8, 9, 14, 2, 2, 5, C.red)
      .box(15, 9, 14, 2, 2, 5, C.red)
      .lit(8, 17, 9, 3, 1, 2)
      .lit(13, 17, 9, 3, 1, 2)
      .box(8, 17, 5, 8, 1, 1, C.black)
      .put(9, 18, 6, C.white)
      .put(14, 18, 6, C.white)
      .box(9, 9, 0, 2, 3, 3, C.leaf)
      .box(14, 9, 0, 2, 3, 3, C.leaf);
    k.ring(20, 18, 4, 3, 1, C.steel, true).clear(22, 18, 5, 2, 1, 3);
  }),
  scene('python', 'Python', '#FFD24C', 'glow', ['python generic', 'Python'], (k) => {
    k.deck();
    for (let a = 0; a < 110; a++) {
      const t = a / 110;
      const r = 8 - t * 4;
      k.box(
        12 + Math.cos(t * 19) * r,
        12 + Math.sin(t * 19) * r,
        Math.floor(t * 9),
        2,
        2,
        2,
        (a >> 3) % 2 ? C.blue : C.yellow,
      );
    }
    k.box(12, 13, 10, 3, 3, 5, C.blue)
      .box(12, 13, 15, 5, 5, 3, C.blue)
      .lit(14, 17, 17, 1, 1, 1)
      .lit(16, 15, 17, 1, 1, 1)
      .box(14, 18, 15, 1, 2, 1, C.red);
  }),
  scene('rust-lang', 'Rust (language)', '#FF8A4C', 'embers', ['rust generic', 'Rust Generic', 'Rust Language'], (k) => {
    k.deck().box(8, 11, 0, 9, 4, 2, C.dark).gear(12, 11, 11, 8, C.rust, 3, false).clear(10, 11, 9, 5, 3, 5);
    k.art(
      9,
      14,
      7,
      ['#####..', '#...##.', '#...##.', '#####..', '#.##...', '#..##..', '#...##.', '#....##'],
      { '#': [C.orange, true] },
      2,
    );
    k.box(4, 20, 1, 5, 2, 2, C.orange)
      .box(3, 19, 2, 1, 1, 2, C.orange)
      .box(9, 19, 2, 1, 1, 2, C.orange)
      .lit(5, 21, 3)
      .lit(7, 21, 3);
  }),
  scene('wine', 'Wine', '#E0406A', 'glow', ['Wine Generic', 'Wine', 'Proton'], (k) => {
    k.deck([58, 44, 50]).cyl(9, 11, 0, 4, 1, C.ice).box(9, 11, 1, 1, 1, 6, C.ice);
    for (let z = 0; z < 9; z++)
      k.cyl(9, 11, 7 + z, z < 3 ? 2 + z : 4.4 - (z > 6 ? 0.8 : 0), 1, z < 6 ? C.red : C.ice, z < 6 && z > 0);
    k.cyl(19, 12, 0, 2, 10, C.leaf)
      .cyl(19, 12, 10, 1, 5, C.leaf)
      .cyl(19, 12, 15, 1, 1, C.red)
      .box(17, 14, 3, 5, 1, 4, C.bone)
      .lit(18, 14, 5, 3, 1, 1);
  }),
];

/** Shown for eggs that no scene knows. It asks to be hatched: an admin can pick a scene for it. */
export const fallback: Scene = scene('egg', 'Unknown egg', '#FF4D61', 'glow', [], (k) => {
  k.land('stone').box(7, 7, 0, 12, 12, 1, C.slate).lit(8, 8, 1, 10, 10, 1);
  for (let z = 0; z < 20; z++)
    for (let i = -7; i <= 7; i++)
      for (let j = -7; j <= 7; j++) {
        const q = (z - 7.5) / (z < 7.5 ? 7.5 : 12);
        const r = 6 * Math.sqrt(Math.max(0, 1 - q * q));
        const d = Math.hypot(i, j);
        if (d > r) continue;
        const a = Math.atan2(j, i) * 4;
        const crack = Math.abs(z - 9 - (Math.floor(a + 20) % 2 ? 1 : 0)) < 0.6;
        k.put(13 + i, 13 + j, 2 + z, [92, 90, 100], crack && d > r - 1.2);
      }
});

/** Not an egg: the small dashboard picture. */
export const temple: Scene = scene('temple', 'Temple', '#FF4D61', 'glow', [], (k) => {
  const marble: RGB = [104, 98, 108];
  const step: RGB = [84, 80, 90];
  k.land('night', { n: 48, m: 36, depth: 12 });
  k.box(6, 6, 0, 34, 22, 1, [74, 70, 80]).box(7, 7, 1, 32, 20, 1, step).box(8, 8, 2, 30, 18, 1, marble);
  k.box(13, 12, 3, 20, 10, 11, [64, 58, 68]).lit(17, 21, 3, 12, 1, 9).lit(32, 14, 3, 1, 6, 8);
  for (let i = 0; i < 8; i++) k.box(9 + i * 4 - (i > 6 ? 1 : 0), 23, 3, 2, 2, 11, marble);
  for (let j = 0; j < 4; j++) k.box(35, 9 + j * 5 - (j > 2 ? 1 : 0), 3, 2, 2, 11, marble);
  k.box(8, 8, 14, 30, 18, 2, marble);
  for (let i = 0; i < 8; i++) k.box(8, 8 + i, 16 + i, 30, 18 - 2 * i, 1, i === 0 ? marble : [72, 66, 78]);
  for (let i = 0; i < 3; i++) k.lit(37, 16 - i, 19 - i, 1, 2 + 2 * i, 1);
  k.tree(43, 30, 4, 2, [48, 60, 58])
    .tree(3, 31, 3, 2, [48, 60, 58])
    .box(3, 3, 0, 2, 2, 6, step)
    .box(44, 5, 0, 2, 2, 3, step)
    .box(41, 17, 0, 2, 2, 3, marble)
    .lit(41, 17, 3, 2, 2, 1);
});
