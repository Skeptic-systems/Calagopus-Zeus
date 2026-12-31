import { add, ago, answers, change, type Json, listIn, mods, now, template } from './data.ts';
import { readText, writeText } from './files.ts';
import * as live from './servers.ts';
import { CLIENT, later, type Server, serverOf, servers } from './servers.ts';

export class Refusal extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const at = (server: Server) => `${CLIENT}/${server.uuid}`;
const game = (server: Server) => answers[`${at(server)}/zeus/olympia`]?.game;

// Games ----------------------------------------------------------------------------------------

const installed = new Map<string, Json[]>();
const START = { 'Olympus SMP': ['Chunky'], Nordmark: ['Jotunn'], 'Dust Bowl': ['Vanish'], Avaruus: ['Structures Plus (S+)'] };

function shelf(server: Server): Json[] {
  let items = installed.get(server.uuid);
  if (!items) {
    const names: string[] = START[server.name as keyof typeof START] ?? [];
    items = names.map((name, i) => {
      const known = mods[server.name]?.find((mod) => mod.name === name);
      const id = known?.id ?? name;
      return { id, name, summary: '', icon: null, author: null, downloads: null, page: null, ...known, version: known?.version ?? '1.4.0', key: id, newer: i === 0 ? '1.5.1' : null };
    });
    installed.set(server.uuid, items);
  }
  return items;
}

export const status = (server: Server) =>
  server.state === 'running' && game(server)?.query
    ? {
        name: server.name, players: server.players.length, max: server.slots, bots: 0,
        map: server.name === 'Avaruus' ? 'TheIsland' : server.name === 'Olympus SMP' ? 'world' : '', version: '',
        list: server.players.map(({ name, minutes }, i) => ({ name, id: `p${i}`, time: minutes * 60 + Math.round((Date.now() % 3_600_000) / 1000), ping: 18 + ((i * 13) % 40) })),
      }
    : null;

/** Writes the new value into the file, if the demo has it. */
function store(server: Server, config: Json, key: string, value: string | string[]) {
  const path = config.files.find((file: Json) => key.startsWith(`${file.id}:`))?.path;
  const name = key.slice(key.lastIndexOf(':') + 1).split('.').pop()!;
  const text = path && readText(server, path);
  if (!text || Array.isArray(value)) return;
  const safe = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  writeText(server, path, text.replace(new RegExp(`^(\\s*"?${safe}"?\\s*[=:]\\s*"?)[^"\\n,]*`, 'm'), (_: string, start: string) => start + value));
}

export function olympia(server: Server, method: string, rest: string[], query: URLSearchParams, body: Json): Json {
  const base = `${at(server)}/zeus/olympia`;
  const [area, id, action] = rest;
  if (!area) return answers[base] ?? { enabled: true, game: null };
  if (area === 'players') return { status: status(server) };
  if (area === 'settings') {
    const config = answers[`${base}/settings`] ?? { groups: [], files: [] };
    if (method === 'PUT' && !body.check) {
      for (const field of config.groups.flatMap((group: Json) => group.fields)) {
        if (!(field.key in body.values)) continue;
        field.value = body.values[field.key];
        store(server, config, field.key, field.value);
        if (/max-players$|MaxPlayers$|ServerPlayerMaxNum$|max_players$/.test(field.key)) server.slots = Number(field.value);
      }
      live.note(server, 'zeus-game.settings', { settings: Object.keys(body.values) });
    }
    return method === 'PUT' ? {} : config;
  }
  if (area === 'actions') {
    const { player = '', text = '' } = body ?? {};
    if (server.state !== 'running') throw new Refusal(417, 'the server has to run for this');
    if (id === 'kick' || id === 'ban') live.kick(server, player, id === 'ban');
    else if (id === 'say') live.say(server, `[Server] ${text}`);
    else if (id === 'save') live.say(server, 'Saved the game');
    else live.say(server, `${id} ${player || text}`.trim());
    return {};
  }
  if (area === 'lists') {
    const path = `${base}/lists/${id}`;
    answers[path] ??= { entries: [], path: null, editable: server.state !== 'running' };
    const list = answers[path];
    if (method === 'POST') {
      if (body.add && !list.entries.includes(body.add)) list.entries.push(body.add);
      if (body.remove) list.entries = list.entries.filter((entry: string) => entry !== body.remove);
      return { sent: server.state === 'running' };
    }
    return { ...list, editable: true };
  }
  if (area === 'mods') {
    if (!id) return answers[`${base}/mods`] ?? { shelves: [] };
    const items = shelf(server);
    if (action === 'search') {
      const words = (query.get('q') ?? '').toLowerCase();
      const found = (mods[server.name] ?? []).filter(({ name, summary }) => `${name} ${summary}`.toLowerCase().includes(words));
      return { items: Number(query.get('page')) > 0 ? [] : found, more: false };
    }
    if (action === 'remove') {
      installed.set(server.uuid, items.filter(({ key }) => key !== body.key));
      return {};
    }
    if (method === 'POST') {
      const mod = mods[server.name]?.find((each) => each.id === body.id);
      const old = items.find((each) => each.id === body.id);
      if (old) Object.assign(old, { version: old.newer ?? old.version, newer: null });
      else items.push({ ...(mod ?? { id: body.id, name: body.id, summary: '', icon: null, author: null, downloads: null, page: null }), version: mod?.version ?? '2.1.0', key: body.id, newer: null });
      return { installed: [mod?.name ?? old?.name ?? body.id], missing: [] };
    }
    return { items };
  }
  if (area === 'resets') {
    if (server.state !== 'offline') throw new Refusal(417, 'the server has to be off for this');
    return { removed: 14 };
  }
  return {};
}

export const counts = (query: URLSearchParams) => ({
  servers: Object.fromEntries(
    (query.get('servers') ?? '').split(',').flatMap((uuid) => {
      const server = serverOf(uuid);
      const found = server && status(server);
      return found ? [[uuid, { players: found.players, max: found.max }]] : [];
    }),
  ),
});

// Default schedules ----------------------------------------------------------------------------

const RESTART = 'Default restart';
const BACKUP = 'Default backup';
const GROUP = 'Default backups';
const KEEP = 5;
const running = { type: 'not', condition: { type: 'server_state', state: 'offline' } };
const sleep = (minutes: number) => ({ type: 'sleep', duration: minutes * 60_000 });

export function schedules(server: Server, method: string): Json {
  const base = at(server);
  const plan = answers[`${base}/zeus/schedules`] ?? {
    game: null, whileOffline: true, chat: null, others: 0, keep: KEEP, backupLimit: null,
    schedules: [{ kind: 'backup', hours: [0, 3, 6, 9, 12, 15, 18, 21], exists: false }],
  };
  const present = (listIn(answers[`${base}/schedules`]) ?? []) as Json[];
  const has = (kind: string) => present.some(({ name }) => name === (kind === 'restart' ? RESTART : BACKUP));
  const { limits, feature_limits } = live.info(server);
  const group = (answers[`${base}/backups/groups`]?.backup_groups ?? []).find((each: Json) => each.name === GROUP);
  const others = (listIn(answers[`${base}/backups`]) ?? []).filter((each) => each.backup_group_uuid !== group?.uuid || !group).length;
  const limit = feature_limits.backups >= others + KEEP ? null : others + KEEP;
  if (method === 'GET') {
    return {
      ...plan, keep: KEEP, backupLimit: limit,
      schedules: plan.schedules.map((each: Json) => ({ ...each, exists: has(each.kind) })),
      others: present.filter(({ name }) => name !== RESTART && name !== BACKUP).length,
    };
  }

  const created: string[] = [];
  for (const { kind, hours } of plan.schedules) {
    if (has(kind)) continue;
    const backup = kind === 'backup';
    const message = (text: string) => (plan.chat === 'console' ? [{ type: 'send_command', ignore_failure: true, command: `say ${text}` }] : []);
    const what = backup ? 'The server will make a backup' : 'The server will restart';
    let folder = group?.uuid;
    if (backup && !folder) {
      folder = crypto.randomUUID();
      add(`${base}/backups/groups`, {
        uuid: folder, name: GROUP, order: 0, total_backups: 0, usable_backups: 0, usable_unlocked_backups: 0, created: now(),
        retention: { count: KEEP, days: 0, daily: 0, weekly: 0, monthly: 0, yearly: 0 },
      });
      if (limit) change(server.uuid, { feature_limits: { ...feature_limits, backups: limit }, limits });
    }
    const actions = [
      ...message(`${what} in 10 minutes.`), sleep(5), ...message(`${what} in 5 minutes.`), sleep(5),
      ...message(backup ? 'The server is making a backup now, there may be some lag.' : 'The server is restarting now!'),
      ...(backup
        ? [{ type: 'create_backup', ignore_failure: false, foreground: true, name: null, backup_group_uuid: folder, ignored_files: [], output_into: null }]
        : [{ type: 'sleep', duration: 5000 }, { type: 'if', condition: running }, { type: 'send_power', ignore_failure: false, action: 'restart' }, { type: 'end_if' }]),
    ];
    const uuid = crypto.randomUUID();
    const before = hours.map((hour: number) => (hour + 23) % 24).sort((a: number, b: number) => a - b);
    add(`${base}/schedules`, {
      uuid, name: backup ? BACKUP : RESTART, enabled: true, last_run: null, last_failure: null, created: now(),
      triggers: [{ type: 'cron', schedule: `0 50 ${before.join(',')} * * *`, week_interval: 1, week_anchor: null }],
      condition: backup && plan.whileOffline ? { type: 'none' } : running,
    });
    const steps = template('GET', `${base}/schedules/${uuid}/steps`);
    steps[Object.keys(steps)[0]] = actions.map((action, i) => ({ uuid: crypto.randomUUID(), action, order: i + 1, error: null, created: now() }));
    answers[`${base}/schedules/${uuid}/steps`] = steps;
    created.push(backup ? BACKUP : RESTART);
  }
  if (created.length === 0) throw new Refusal(409, 'the default schedules already exist');
  live.note(server, 'zeus-schedules.create', { schedules: created, backup_limit: limit });
  return { created, backupLimit: limit ?? feature_limits.backups };
}

// Hypnos ---------------------------------------------------------------------------------------

const HYPNOS = '/api/admin/zeus/hypnos';

export function hypnos(method: string, rest: string[], body: Json): Json {
  const overview = answers[HYPNOS];
  if (rest[0] === 'servers') {
    const watched = overview.servers.find((each: Json) => each.uuid === rest[1]);
    if (rest[2] === 'exempt') watched.exempt = body.exempt;
    if (rest[2] === 'wake') {
      const disk = watched.diskBefore ?? watched.disk;
      Object.assign(watched, { asleep: null, stopped: null, suspended: false, idleSeconds: 0, disk, diskBefore: null });
      const { limits } = live.info(serverOf(watched.uuid)!);
      change(watched.uuid, { is_suspended: false, limits: { ...limits, disk } });
    }
    return {};
  }
  if (method === 'PUT') {
    overview.settings = body;
    return { settings: body };
  }
  for (const watched of overview.servers) {
    const server = serverOf(watched.uuid);
    if (!server || watched.seen === 'no-game') continue;
    const count = server.players.length;
    watched.seen = server.state === 'offline' ? 'offline' : count > 0 ? 'players' : 'empty';
    watched.players = server.state === 'offline' ? null : count;
    watched.suspended = !!live.info(server)?.is_suspended;
    if (count > 0) Object.assign(watched, { idleSeconds: 0, lastPlayer: now(), stopped: null });
  }
  return overview;
}

// AI -------------------------------------------------------------------------------------------

const seconds = () => Math.floor(Date.now() / 1000);
const chats: Json[] = [];
const runs = new Map<string, Json>();
const documents: Record<string, Json> = {
  agents: { name: 'agents', path: '/var/lib/zeus-ai/admin/AGENTS.md', history: [], text: '# Rules\n\n- Make a backup before you change a world.\n- Answer in the language of the question.\n' },
  memory: { name: 'memory', path: '/var/lib/zeus-ai/admin/memory.md', history: [], text: '- Olympus SMP: mira wants a message before every restart.\n- Avaruus runs with 5x taming.\n' },
  users: { name: 'users', path: '/var/lib/zeus-ai/users/AGENTS.md', history: [], text: '# Rules for players\n\n- Only work on the servers of the person who asks.\n' },
};

const brief = (server: Server) => {
  const { uuid_short, egg, allocation } = live.info(server);
  return { uuid: server.uuid, identifier: uuid_short, name: server.name, egg: egg.name, address: allocation ? `${allocation.ip_alias ?? allocation.ip}:${allocation.port}` : null };
};

const tool = (name: string, args: Json, text: string): Json => ({
  type: 'mcp_tool_call', server: 'panel', tool: name, arguments: args, result: { content: [{ type: 'text', text }] }, error: null, status: 'completed',
});

interface Plan {
  steps: Json[];
  answer: string;
  ask?: { action: string; summary: string; details: string; after: string; run: () => void };
}

const gigabytes = (bytes: number) => `${(bytes / 2 ** 30).toFixed(1)} GB`;

function think(text: string, server: Server | undefined): Plan {
  if (!server) {
    const all = [...servers.values()];
    const on = all.filter(({ state }) => state === 'running');
    const lines = all.map((each) => `${each.name}: ${each.state}, ${each.players.length} players`).join('\n');
    return {
      steps: [tool('list_servers', {}, lines)],
      answer: `**${on.length} of ${all.length} servers are running.** Most people are on ${[...on].sort((a, b) => b.players.length - a.players.length)[0]?.name ?? 'none of them'}.\n\nChoose a server below the text field if I should look at one of them.`,
    };
  }
  const { cpu_absolute, memory_bytes, memory_limit_bytes } = live.usage(server);
  const facts = `state: ${server.state}\ncpu: ${Math.round(cpu_absolute)} %\nmemory: ${gigabytes(memory_bytes)} of ${gigabytes(memory_limit_bytes)}`;
  const look = tool('server_status', { server: server.name }, facts);
  const wants = (words: RegExp) => words.test(text);

  if (wants(/back.?up|restart|sicher|neustart/i)) {
    return {
      steps: [look, tool('list_backups', { server: server.name }, `${listIn(answers[`${at(server)}/backups`])?.length ?? 0} backups`)],
      answer: 'I can do that. The restart disconnects everybody, so I need an OK first.',
      ask: {
        action: 'power', summary: `Create a backup of ${server.name}, then restart it`, details: `POST /api/client/servers/${server.uuid}/backups\nPOST /api/client/servers/${server.uuid}/power {"action":"restart"}`,
        after: 'The backup is running. As soon as it is done, the server restarts. You can watch it in the console.',
        run: () => live.backup(server, 'Made by the AI', null, () => live.power(server, 'restart')),
      },
    };
  }
  if (wants(/who|wer\b|player|spieler|online/i)) {
    const names = server.players.map(({ name }) => name);
    return {
      steps: [look],
      answer: names.length === 0 ? `Nobody is on ${server.name} right now.` : `${names.length} on ${server.name}: ${names.join(', ')}. ${names[0]} has been on the longest.`,
    };
  }
  if (wants(/slow|lag|why|warum|perform|ruckel|langsam/i)) {
    const log = tool('console_log', { server: server.name }, server.log.slice(-8).join('\n'));
    const full = memory_bytes / memory_limit_bytes > 0.88;
    return {
      steps: [look, log],
      answer:
        server.state !== 'running'
          ? `${server.name} is off, so nothing can be slow right now. Start it and ask me again.`
          : full
            ? `Memory is the problem: **${gigabytes(memory_bytes)} of ${gigabytes(memory_limit_bytes)}** are in use.\n\n1. An admin should raise the limit by about a third.\n2. Until then, a restart helps for a few hours.`
            : live.isMinecraft(server)
              ? 'The console says that the server cannot keep up. The view distance is **12 chunks**, which is a lot for this many players.\n\nWith 8 it should run smoothly. You can change it under Game, Settings.'
              : `CPU and memory look fine: ${Math.round(cpu_absolute)} % and ${gigabytes(memory_bytes)}. If players still notice something, it is more likely their connection.`,
    };
  }
  if (wants(/start|boot|turn on/i)) {
    if (server.state !== 'offline') return { steps: [look], answer: `${server.name} is already running.` };
    if (live.info(server).is_suspended) return { steps: [look], answer: `${server.name} is suspended. An admin can wake it up under Admin, Hypnos.` };
    return {
      steps: [look], answer: 'It is off. Shall I start it?',
      ask: { action: 'power', summary: `Start ${server.name}`, details: `POST /api/client/servers/${server.uuid}/power {"action":"start"}`, after: 'It is starting. The console shows how far it is.', run: () => live.power(server, 'start') },
    };
  }
  return {
    steps: [look],
    answer: 'This is a demo, so I only know a few answers. Try "Why does it feel slow?", "Who is playing?" or "Make a backup, then restart".\n\nIn your own panel Codex answers here, and it can read and change everything you can.',
  };
}

function begin(chat: Json, text: string) {
  const server = chat.server && serverOf(chat.server.uuid);
  const plan = think(text, server);
  const run: Json = { id: crypto.randomUUID().replaceAll('-', ''), chat: chat.id, status: 'running', error: null, model: 'GPT-6 Sol', events: [], items: [] };
  runs.set(run.id, run);
  chat.active_run = run.id;
  const message: Json = { role: 'assistant', run: run.id, items: run.items, status: 'running', ts: seconds(), elevated: false, mode: 'permission', error: null, model: run.model };
  chat.messages.push(message);
  const push = (item: Json) => {
    const old = run.items.findIndex((each: Json) => each.id === item.id);
    if (old < 0) run.items.push(item);
    else run.items[old] = item;
    run.events.push({ ...item });
  };
  const finish = (state: string) => {
    if (run.status !== 'running') return;
    run.status = state;
    chat.active_run = null;
    chat.updated = seconds();
    Object.assign(message, { status: state, finished: seconds() });
  };
  run.finish = finish;
  const steps = plan.steps.map((step, i) => ({ id: `s${i}`, ...step }));
  steps.forEach((step, i) => later(700 + i * 1100, () => push(step)));
  later(900 + steps.length * 1100, () => {
    push({ id: 'answer', type: 'agent_message', text: plan.answer });
    const { ask } = plan;
    if (!ask) return finish('done');
    const approval = crypto.randomUUID();
    const card = { id: 'approval', type: 'approval', approval, action: ask.action, summary: ask.summary, details: ask.details, status: 'waiting', by: null as string | null };
    push(card);
    chat.waiting = true;
    run.decide = (id: string, allow: boolean) => {
      if (id !== approval) return false;
      chat.waiting = false;
      push({ ...card, status: allow ? 'allowed' : 'denied', by: 'alex' });
      if (allow) ask.run();
      later(900, () => {
        push({ id: 'after', type: 'agent_message', text: allow ? ask.after : 'All right, I leave it as it is.' });
        finish('done');
      });
      return true;
    };
  });
}

const short = ({ messages: _, ...chat }: Json) => chat;

export function ai(method: string, rest: string[], query: URLSearchParams, body: Json): Json {
  const [area, id, action] = rest;
  const settings = answers['/api/admin/zeus/ai'].settings;
  if (area === 'status') {
    return { access: true, admin: true, enabled: settings.enabled, mode: settings.mode, images: false, running: true, installed: true, connected: true, approvals: chats.filter(({ waiting }) => waiting).length, model: 'GPT-6 Sol' };
  }
  if (area === 'servers') {
    const words = (query.get('search') ?? '').toLowerCase();
    const found = [...servers.values()].filter(({ name }) => name.toLowerCase().includes(words));
    return { servers: found.map((each) => ({ ...brief(each), node: live.info(each).node_name ?? 'Delos', owner: 'alex', suspended: !!live.info(each).is_suspended })), total: found.length };
  }
  if (area === 'approvals') {
    if (method === 'GET') return { approvals: [] };
    if (![...runs.values()].some((run) => run.decide?.(id, body.allow))) throw new Refusal(409, 'already answered');
    return {};
  }
  if (area === 'runs') {
    const run = runs.get(id);
    if (!run) throw new Refusal(404, 'unknown run');
    if (action === 'cancel') return run.finish('cancelled'), {};
    const after = Number(query.get('after')) || 0;
    return { id: run.id, chat: run.chat, status: run.status, error: null, model: run.model, next: run.events.length, items: run.events.slice(after) };
  }
  if (!id) {
    if (method === 'GET') return { chats: chats.map(short) };
    const chat = { id: crypto.randomUUID().replaceAll('-', ''), title: '', created: seconds(), updated: seconds(), active_run: null, server: null, owner_id: answers['/api/client/account'].user.uuid, owner_name: 'alex', waiting: false, messages: [] };
    chats.unshift(chat);
    return { chat };
  }
  const chat = chats.find((each) => each.id === id);
  if (!chat) throw new Refusal(404, 'unknown chat');
  if (action === 'messages') {
    const server = body.server ? serverOf(body.server) : undefined;
    if (server) chat.server = brief(server);
    chat.title ||= body.text.slice(0, 60);
    chat.updated = seconds();
    chat.messages.push({ role: 'user', text: body.text, images: [], ts: seconds(), actor: 'alex', admin: false, server: server?.name ?? null });
    begin(chat, body.text);
    return { chat };
  }
  if (method === 'PATCH') chat.title = body.title;
  if (method === 'DELETE') chats.splice(chats.indexOf(chat), 1);
  return { chat };
}

export function aiAdmin(method: string, rest: string[], body: Json): Json {
  const overview = answers['/api/admin/zeus/ai'];
  const [area, name] = rest;
  overview.bridge ??= {
    build: overview.build, running: 0, panelUrl: window.location.origin, approvals: 0,
    codex: { version: '0.180.0', path: '/usr/local/bin/codex', managed: true, latest: '0.180.0', outdated: false, previous: '0.171.0', install: { status: 'idle', version: null, error: null, done: 0, total: 0 } },
    login: { connected: true, status: 'idle', url: null, code: null, error: null },
  };
  if (!area) {
    if (method === 'PUT') overview.settings = { ...overview.settings, ...body };
    return method === 'PUT' ? { settings: overview.settings } : overview;
  }
  if (area === 'models') {
    return {
      models: [
        { id: 'gpt-6-sol', name: 'GPT-6 Sol', description: 'Fast and good for every day.', default: true, defaultEffort: 'medium', efforts: ['low', 'medium', 'high'] },
        { id: 'gpt-6-codex', name: 'GPT-6 Codex', description: 'For long tasks with many files.', default: false, defaultEffort: 'high', efforts: ['medium', 'high', 'xhigh'] },
      ],
    };
  }
  if (area === 'account') {
    return { account: { type: 'chatgpt', plan: 'pro', email: 'alex@example.com', limits: [{ used: 34, minutes: 300, resetsAt: seconds() + 6400 }, { used: 21, minutes: 10_080, resetsAt: seconds() + 400_000 }] } };
  }
  if (area === 'audit') {
    const line = (minutes: number, who: string, server: string) => `${ago(minutes).slice(0, 16).replace('T', ' ')} ${who} message server=${server} mode=permission status=done`;
    return { lines: [line(14, 'alex', 'Olympus SMP'), line(96, 'tobenaut', 'Olympus SMP'), line(340, 'beltsander', 'Iron Delta')] };
  }
  if (area === 'documents') {
    const document = documents[name];
    if (method === 'PUT') Object.assign(document, { text: body.text, history: [ago(0).replace(/\D/g, '').slice(0, 14), ...document.history] });
    return document;
  }
  return {};
}
