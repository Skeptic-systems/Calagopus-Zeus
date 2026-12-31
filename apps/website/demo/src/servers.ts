import { add, ago, answers, change, find, GB, type Json, type Life, listIn, now, remove, world } from './data.ts';

type Listener = (event: string, ...args: unknown[]) => void;

export interface Server extends Life {
  uuid: string;
  name: string;
  /** Since when it is on, in milliseconds. */
  since: number;
  load: number;
  used: number;
  listeners: Set<Listener>;
  /** The names of those who come back after a start. */
  regulars: Life['players'];
}

export const servers = new Map<string, Server>();
export const CLIENT = '/api/client/servers';

export const later = (ms: number, job: () => void) => window.setTimeout(job, ms);
const clock = () => new Date().toTimeString().slice(0, 8);
export const info = (server: Server) => answers[`${CLIENT}/${server.uuid}`]?.server ?? find(server.uuid);
export const isMinecraft = (server: Server) => /paper|fabric|purpur/i.test(info(server)?.egg?.name ?? '');

/** By its long or its short id. */
export function serverOf(id: string): Server | undefined {
  return servers.get(id) ?? [...servers.values()].find(({ uuid }) => uuid.startsWith(id));
}

const EMPTY: Omit<Life, 'log' | 'boot'> = {
  players: [], slots: 20, state: 'offline', uptime: 0, cpu: 30, memory: 0.6, disk: 0.4, idle: ['Saved the world'], files: {},
};

export function enter(uuid: string, name: string) {
  const life = world[name] ?? { ...EMPTY, log: ['Server marked as Offline'], boot: ['Loading', 'Ready'] };
  servers.set(uuid, {
    ...life,
    uuid,
    name,
    players: life.players.map((player) => ({ ...player })),
    regulars: life.players,
    since: Date.now() - life.uptime * 1000,
    load: life.cpu || 60,
    used: life.memory || 2,
    log: [...life.log],
    files: { ...life.files },
    listeners: new Set(),
  });
}

export function usage(server: Server): Json {
  const { limits } = info(server) ?? { limits: { cpu: 100, memory: 1024 } };
  const on = server.state !== 'offline';
  const seconds = on ? (Date.now() - server.since) / 1000 : 0;
  const wave = 1 + 0.18 * Math.sin(Date.now() / 5000 + server.name.length) + 0.1 * Math.random();
  const starting = server.state === 'starting' ? 1.9 : 1;
  const memory = Math.min(limits.memory / 1024, server.used * (server.state === 'starting' ? 0.5 : 1));
  const people = Math.max(1, server.players.length);
  return {
    memory_bytes: on ? Math.round(memory * GB * (1 + 0.008 * Math.sin(Date.now() / 9000))) : 0,
    memory_limit_bytes: limits.memory * 2 ** 20,
    disk_bytes: Math.round(server.disk * GB),
    trash_bytes: 0,
    state: server.state,
    network: {
      rx_bytes: Math.round(seconds * 9000 * people),
      rx_packets: Math.round(seconds * 40 * people),
      tx_bytes: Math.round(seconds * 52_000 * people),
      tx_packets: Math.round(seconds * 60 * people),
    },
    disk: {
      read_bytes: Math.round(seconds * 14_000),
      read_ops: Math.round(seconds * 2),
      write_bytes: Math.round(seconds * 61_000),
      write_ops: Math.round(seconds * 4),
    },
    cpu_absolute: on ? Math.min(limits.cpu || 400, server.load * wave * starting) : 0,
    cpu_limit_absolute: limits.cpu,
    uptime: Math.round(seconds * 1000),
  };
}

export const emit = (server: Server, event: string, ...args: unknown[]) => {
  for (const listener of server.listeners) listener(event, ...args);
};

export function print(server: Server, ...lines: string[]) {
  for (const line of lines) {
    server.log.push(line);
    emit(server, 'console output', line);
  }
  server.log.splice(0, server.log.length - 200);
}

export const say = (server: Server, text: string, level = 'INFO') =>
  print(server, isMinecraft(server) ? `[${clock()} ${level}]: ${text}` : `[${clock()}] ${text}`);

function mark(server: Server, state: Server['state']) {
  server.state = state;
  emit(server, 'status', state);
}

export function note(server: Server, event: string, data: Json = {}) {
  const { uuid, username, avatar, totp_enabled, created } = answers['/api/client/account'].user;
  add(
    `${CLIENT}/${server.uuid}/activity`,
    {
      user: { uuid, username, avatar, totp_enabled, created },
      impersonator: null, event: `server:${event}`, ip: '198.51.100.23', data, api_key: null, schedule: null, created: now(),
    },
    true,
  );
}

export function start(server: Server) {
  if (server.state !== 'offline' || info(server)?.is_suspended) return;
  server.since = Date.now();
  mark(server, 'starting');
  server.boot.forEach((line, i) => later(400 + i * 450, () => server.state === 'starting' && say(server, line)));
  later(700 + server.boot.length * 450, () => {
    if (server.state !== 'starting') return;
    mark(server, 'running');
    server.regulars.forEach((player, i) =>
      later(3000 + i * 2200, () => {
        if (server.state !== 'running' || server.players.some(({ name }) => name === player.name)) return;
        if (list(server, 'bans').includes(player.name)) return;
        server.players.push({ ...player, minutes: 0 });
        say(server, `${player.name} joined the game`);
      }),
    );
  });
}

export function stop(server: Server, then?: () => void) {
  if (server.state === 'offline') return then?.();
  mark(server, 'stopping');
  say(server, 'Stopping the server');
  later(700, () => say(server, 'Saving the world'));
  later(1800, () => {
    server.players = [];
    mark(server, 'offline');
    then?.();
  });
}

export function power(server: Server, action: string) {
  note(server, `power.${action}`);
  if (action === 'start') start(server);
  else if (action === 'stop') stop(server);
  else if (action === 'restart') stop(server, () => later(300, () => start(server)));
  else if (action === 'kill') {
    server.players = [];
    mark(server, 'offline');
  }
}

/** The names on one of the lists of Zeus Games. */
export const list = (server: Server, id: string): string[] =>
  answers[`${CLIENT}/${server.uuid}/zeus/olympia/lists/${id}`]?.entries ?? [];

export function kick(server: Server, name: string, ban = false) {
  if (!server.players.some((player) => player.name === name)) return say(server, 'No player was found');
  server.players = server.players.filter((player) => player.name !== name);
  if (ban) {
    const path = `${CLIENT}/${server.uuid}/zeus/olympia/lists/bans`;
    answers[path] ??= { entries: [], path: null, editable: false };
    answers[path].entries.push(name);
  }
  say(server, ban ? `Banned ${name}: Banned by an operator.` : `Kicked ${name}: Kicked by an operator`);
}

export function command(server: Server, text: string) {
  note(server, 'console.command', { command: text });
  if (server.state === 'offline') return;
  if (!isMinecraft(server)) print(server, `> ${text}`);
  const [name, ...rest] = text.replace(/^\//, '').trim().split(' ');
  const argument = rest.join(' ');
  const names = server.players.map((player) => player.name);
  switch (name.toLowerCase()) {
    case 'help':
      return say(server, 'Try: list, say <text>, kick <player>, ban <player>, save-all, stop');
    case 'list':
      return say(server, `There are ${names.length} of a max of ${server.slots} players online: ${names.join(', ')}`);
    case 'say':
      return say(server, `[Server] ${argument}`);
    case 'kick':
      return kick(server, argument);
    case 'ban':
      return kick(server, argument, true);
    case 'save-all':
      return say(server, 'Saved the game');
    case 'stop':
      return stop(server);
    default:
      return say(server, isMinecraft(server) ? 'Unknown or incomplete command. Type "help" for help.' : `Unknown command: ${name}`);
  }
}

export function backup(server: Server, name: string, group: string | null = null, done?: () => void): Json {
  const total = Math.round(server.disk * 0.91 * GB);
  const object = {
    uuid: crypto.randomUUID(), backup_group_uuid: group, database_instance_uuid: null, kind: 'server', database_type: null,
    name: name || `Backup of ${new Date().toLocaleDateString('en')}`, ignored_files: [], is_successful: false,
    is_locked: false, is_browsable: false, is_streaming: false, is_abortable: true, checksum: null, bytes: 0, files: 0,
    metadata: {}, deletion_status: null, retention_status: null, completed: null as string | null, created: now(),
  };
  add(`${CLIENT}/${server.uuid}/backups`, object, true);
  note(server, 'backup.create', { name: object.name });
  emit(server, 'backup started', object.uuid);
  const files = 1840;
  for (let i = 1; i <= 12; i++) {
    later(i * 300, () => {
      const data = { bytes_processed: Math.round((total * i) / 12), bytes_total: total, files_processed: Math.round((files * i) / 12) };
      emit(server, 'backup progress', object.uuid, data);
    });
  }
  later(4000, () => {
    const checksum = Array.from({ length: 40 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    change(object.uuid, { is_successful: true, is_browsable: true, checksum: `sha1:${checksum}`, bytes: total, files, completed: now() });
    const data = { successful: true, checksum_type: 'sha1', checksum, size: total, files, browsable: true, streaming: false };
    emit(server, 'backup completed', object.uuid, data);
    done?.();
  });
  return { ...object };
}

export function dropBackup(server: Server, uuid: string) {
  change(uuid, { deletion_status: 'deleting' });
  later(900, () => {
    remove((each) => each.uuid === uuid);
    emit(server, 'backup deleted', uuid, { successful: true });
  });
}

/** Runs the steps of a schedule one after the other, pauses are shortened. */
export function runSchedule(server: Server, uuid: string) {
  const steps = listIn(answers[`${CLIENT}/${server.uuid}/schedules/${uuid}/steps`]) ?? [];
  change(uuid, { last_run: now() });
  emit(server, 'schedule started', uuid);
  const next = (i: number) => {
    const step = steps[i];
    if (!step) return emit(server, 'schedule completed', uuid, true);
    emit(server, 'schedule step status', uuid, step.uuid);
    const { action } = step;
    if (action.type === 'send_command' && server.state === 'running') command(server, action.command);
    if (action.type === 'send_power') power(server, action.action);
    if (action.type === 'create_backup') backup(server, action.name ?? 'Schedule', action.backup_group_uuid ?? null);
    later(900, () => next(i + 1));
  };
  next(0);
}

/** A day of measurements, higher in the evening. */
export function history(server: Server, query: URLSearchParams): Json {
  const end = Date.parse(query.get('end') ?? '') || Date.now();
  const begin = Date.parse(query.get('start') ?? '') || end - 864e5;
  const count = Math.min(Number(query.get('points')) || 120, 300);
  const step = Math.max(60, Math.round((end - begin) / 1000 / count));
  const { limits } = info(server);
  const off = server.state === 'offline';
  const points = Array.from({ length: count }, (_, i) => {
    const at = begin + i * step * 1000;
    const hour = new Date(at).getHours() + new Date(at).getMinutes() / 60;
    const crowd = 0.45 + 0.55 * Math.exp(-(((hour - 21 + 24) % 24 > 12 ? 24 - ((hour - 21 + 24) % 24) : (hour - 21 + 24) % 24) ** 2) / 14);
    const noise = 0.92 + 0.16 * Math.abs(Math.sin(at / 77_000));
    const cpu = off ? 0 : server.load * crowd * noise;
    const memory = off ? 0 : server.used * GB * (0.7 + 0.3 * crowd);
    const down = off ? 0 : Math.round(9000 * step * crowd * noise * 3);
    return {
      start: new Date(at).toISOString(),
      states: { offline: off ? step : 0, starting: 0, stopping: 0, running: off ? 0 : step },
      sampled_seconds: step, cpu_average: cpu, cpu_max: cpu * 1.35,
      memory_average_bytes: Math.round(memory), memory_max_bytes: Math.round(memory * 1.04),
      disk_bytes: Math.round(server.disk * GB), network_rx_bytes: down, network_tx_bytes: down * 6,
      disk_read_bytes: Math.round(down / 3), disk_write_bytes: down,
    };
  });
  return {
    history: { resolution: step, points, limits: [{ since: ago(60 * 24 * 90), memory_limit_bytes: limits.memory * 2 ** 20, cpu_limit: limits.cpu }] },
  };
}

/** Once in a while something happens on a server. */
export function live() {
  window.setInterval(() => {
    const busy = [...servers.values()].filter(({ state, players, name }) => state === 'running' && (players.length > 0 || name === 'Hermes'));
    const server = busy[Math.floor(Math.random() * busy.length)];
    if (!server) return;
    const line = server.idle[Math.floor(Math.random() * server.idle.length)];
    const who = /^<([^>]+)>|^(\S+) /.exec(line);
    const speaker = who?.[1] ?? who?.[2];
    // Nobody who was thrown out keeps on talking.
    if (server.regulars.some(({ name }) => name === speaker) && !server.players.some(({ name }) => name === speaker)) return;
    say(server, line);
  }, 4000);
}
