import { add, ago, answer, answers, change, GB, type Json, listIn, now, remove, template } from './data.ts';
import { diskOf, files, upload } from './files.ts';
import * as live from './servers.ts';
import { CLIENT, serverOf, servers } from './servers.ts';
import * as zeus from './zeus.ts';

const ADMIN = '/api/admin';
const ON_NODE = (node: string) => [...servers.values()].filter((server) => live.info(server)?.node_uuid === node || live.info(server)?.node?.uuid === node);
const usageOf = (list: live.Server[]) => ({ resources: Object.fromEntries(list.map((server) => [server.uuid, live.usage(server)])) });
const logOf = (server: live.Server) => server.log.join('\n');

export function machine(path: string, action: string): Json {
  const [, , , , id] = path.split('/');
  const node = listIn(answers[`${ADMIN}/nodes`])?.find((each) => each.uuid === id);
  const big = node?.name !== 'Naxos';
  const list = node ? ON_NODE(node.uuid) : [];
  const total = (big ? 128 : 64) * GB;
  const used = list.reduce((sum, server) => sum + live.usage(server).memory_bytes, 6 * GB);
  const model = big ? 'AMD Ryzen 9 7950X3D 16-Core Processor' : 'AMD EPYC 7443P 24-Core Processor';
  const threads = big ? 32 : 48;
  const online = list.filter(({ state }) => state !== 'offline').length;
  const amount = { total: list.length, online, offline: list.length - online };
  if (action === 'overview') {
    return {
      version: '1.3.0', local_time: now(), container_type: 'official', architecture: 'x86_64', kernel_version: '6.12.9', upgrade: null,
      cpu: { name: 'cpu0', brand: model, vendor_id: 'AuthenticAMD', frequency_mhz: big ? 4200 : 2850, cpu_count: threads },
      memory: { total_bytes: total, free_bytes: total - used, used_bytes: used, used_bytes_process: 96 * 2 ** 20 },
      servers: amount, instances: { total: 0, online: 0, offline: 0 },
    };
  }
  const cpu = list.reduce((sum, server) => sum + live.usage(server).cpu_absolute, 60);
  const wave = 1 + 0.3 * Math.sin(Date.now() / 4000);
  const time = (Date.now() / 1000) % 1e6;
  const rate = online * 240_000 * wave;
  return {
    stats: {
      cpu: { used: cpu / threads, threads, model },
      network: {
        received: Math.round(time * 300_000), received_packets: Math.round(time * 900), receiving_rate: rate / 4, received_packets_rate: 700 * wave,
        sent: Math.round(time * 1_200_000), sent_packets: Math.round(time * 1400), sending_rate: rate, sending_packets_rate: 1100 * wave,
      },
      memory: { used, used_process: 96 * 2 ** 20, available: total - used, total },
      disk: { used: (big ? 612 : 204) * GB, available: (big ? 1146 : 675) * GB, total: (big ? 1758 : 879) * GB, read: 8e11, reading_rate: 420_000 * wave, written: 3e12, writing_rate: 1_900_000 * wave },
    },
  };
}

const configuration = (name: string) => ({
  config: { debug: false, app_name: 'Calagopus', api: { host: '0.0.0.0', port: 8080, upload_limit: 100 }, system: { root_directory: '/var/lib/calagopus-wings', timezone: 'Europe/Berlin', sftp: { bind_port: 2022, read_only: false } }, docker: { network: { interface: '172.18.0.1', driver: 'bridge' } }, remote: window.location.origin, name },
  locked_paths: ['remote'], secret_paths: [],
});

const TEXT = Symbol('text');
/** For answers that are no JSON. */
export const text = (value: string) => ({ [TEXT]: value });
export const textOf = (value: Json): string | undefined => value?.[TEXT];

async function client(method: string, path: string, parts: string[], query: URLSearchParams, body: Json): Promise<Json> {
  const server = serverOf(parts[0]);
  if (!server) return answer(method, path, query, body);
  const base = `${CLIENT}/${server.uuid}`;
  const rest = parts.slice(1);
  const full = [base, ...rest].join('/');
  const [area, id, action] = rest;

  if (area === 'websocket') return { token: 'demo', url: `wss://node.example.com/demo/${server.uuid}` };
  if (area === 'resources') return id === 'history' ? live.history(server, query) : { resources: live.usage(server) };
  if (area === 'power') return live.power(server, body.action), {};
  if (area === 'command') return live.command(server, body.command), {};
  if (area === 'logs') {
    if (id === 'crashes') return action ? text('The demo never crashes.') : { crashes: [] };
    return text(logOf(server));
  }
  if (area === 'files') {
    const name = rest.slice(1).join('/');
    const result = await files(server, method, name, query, body);
    if (result === null) throw new zeus.Refusal(404, 'file not found');
    if (method !== 'GET' && name === 'write') live.note(server, 'file.write', { file: query.get('file') });
    return typeof result === 'string' ? text(result) : result;
  }
  if (area === 'zeus') return id === 'schedules' ? zeus.schedules(server, method) : zeus.olympia(server, method, rest.slice(2), query, body);
  if (area === 'backups') {
    if (method === 'POST' && !id) return { backup: live.backup(server, body.name, body.backup_group_uuid ?? null) };
    if (method === 'DELETE' && id && !action) return live.dropBackup(server, id), {};
    if (method === 'DELETE' && !id) {
      for (const uuid of body.selector.uuids) live.dropBackup(server, uuid);
      return { queued: body.selector.uuids.length, skipped: 0 };
    }
    if (method === 'PATCH') {
      const chosen: string[] = id ? [id] : body.selector.uuids;
      const { locked, name, backup_group_uuid } = body;
      const values = { ...(locked == null ? {} : { is_locked: locked }), ...(name ? { name } : {}) };
      if (id !== 'groups') {
        for (const uuid of chosen) {
          change(uuid, values);
          const found = listIn(answers[`${base}/backups`])?.find((each) => each.uuid === uuid);
          if (found && backup_group_uuid !== undefined) found.backup_group_uuid = backup_group_uuid;
        }
        return { updated: chosen.length, skipped: 0 };
      }
    }
    if (action === 'restore') {
      live.emit(server, 'backup restore started');
      for (let i = 1; i <= 8; i++) live.later(i * 350, () => live.emit(server, 'backup restore progress', { bytes_processed: i * GB, bytes_total: 8 * GB, files_processed: i * 200 }));
      live.later(3200, () => live.emit(server, 'backup restore completed', true));
      return {};
    }
    if (action === 'download') return { url: URL.createObjectURL(new Blob(['This is a demo, so there is nothing real in here.\n'])) };
    if (method === 'GET' && id === 'groups' && !action) {
      const answer = answers[full] ?? template(method, full);
      const all = listIn(answers[`${base}/backups`]) ?? [];
      for (const group of answer.backup_groups) {
        const own = all.filter((each) => each.backup_group_uuid === group.uuid);
        Object.assign(group, { total_backups: own.length, usable_backups: own.length, usable_unlocked_backups: own.length });
      }
      return answer;
    }
    if (method === 'GET' && (!id || (id === 'groups' && action))) {
      const all = listIn(answers[`${base}/backups`]) ?? [];
      const own = all.filter((each) => (action ? each.backup_group_uuid === action : query.get('ungrouped') !== 'true' || !each.backup_group_uuid));
      return { backups: { total: own.length, per_page: 100, page: 1, data: own } };
    }
  }
  if (area === 'schedules') {
    if (action === 'trigger') return live.runSchedule(server, id), {};
    if (action === 'status') return { status: { running: false, step: null } };
  }
  if (area === 'startup' && id === 'variables' && method === 'PUT') {
    for (const { env_variable, value } of body.variables ?? []) {
      const found = listIn(answers[full])?.find((each) => each.env_variable === env_variable);
      if (found) found.value = value;
    }
    return {};
  }
  if (area === 'startup' || area === 'settings') {
    if (method !== 'GET') {
      change(server.uuid, { ...body, ...(body?.command ? { startup: body.command } : {}) });
      if (body?.name) server.name = body.name;
      if (id === 'install') {
        live.stop(server);
        live.later(2500, () => live.print(server, 'Installing the server again, this takes a moment.', 'Done.'));
      }
      return {};
    }
  }
  if (method !== 'GET' && area) live.note(server, `${area.replace(/s$/, '')}.${{ POST: 'create', DELETE: 'delete' }[method] ?? 'update'}`, body?.name ? { name: body.name } : {});
  return answer(method, full, query, body);
}

function admin(method: string, path: string, parts: string[], query: URLSearchParams, body: Json): Json {
  const [area, short, action, more] = parts;
  // The address of a page has the short id of a server.
  const id = (area === 'servers' && short && serverOf(short)?.uuid) || short;
  if (id !== short) path = path.replace(short, id);
  if (area === 'zeus') {
    const [, extension, ...rest] = parts;
    if (extension === 'ai') return zeus.aiAdmin(method, rest, body);
    if (extension === 'hypnos') return zeus.hypnos(method, rest, body);
    if (method === 'GET') return answers[path] ?? {};
    if (extension === 'olympia') {
      const { curseforge_key, ...settings } = body;
      const overview = answers[path];
      overview.settings = settings;
      if (curseforge_key !== undefined) overview.curseforge = !!curseforge_key;
      return { settings, curseforge: overview.curseforge };
    }
    if (extension === 'appearance') {
      if (rest[0] === 'reset') return { epoch: ++answers[`${ADMIN}/zeus/appearance`].appearance.epoch };
      answers[path].appearance = body;
      return { appearance: body };
    }
    if (extension === 'roles') return Object.assign(answers[path], body);
    return {};
  }
  if (area === 'nodes') {
    if (action === 'system' && (more === 'overview' || more === 'stats')) return machine(path, more);
    if (action === 'system' && more === 'ips') return { ips: ['203.0.113.10', '172.18.0.1'] };
    if (action === 'servers' && more === 'resources') return usageOf(ON_NODE(id));
    if (action === 'config' && method === 'GET') return configuration(area);
  }
  if (area === 'servers') {
    const server = id && serverOf(id);
    if (server) {
      if (action === 'logs') return more === 'crashes' ? { crashes: [] } : text(more === 'install' ? 'Installed without errors.' : logOf(server));
      if (method === 'DELETE' && !action) {
        servers.delete(server.uuid);
        remove((each) => each.uuid === server.uuid);
        return {};
      }
      if (method === 'PATCH' && !action) {
        change(server.uuid, { ...body, ...(body.suspended === undefined ? {} : { is_suspended: body.suspended }) });
        if (body.name) server.name = body.name;
        if (body.suspended) live.stop(server);
        return {};
      }
    } else if (!id && method === 'POST') return build(path, query, body);
  }
  // Only the big image of the panel can install extensions by itself.
  if (area === 'extensions' && id === 'manage') throw new zeus.Refusal(404, 'route not found');
  if (area === 'system' && id === 'updates' && method === 'POST') return answers[`${ADMIN}/system/updates`];
  if (area === 'stats' && id === 'general') {
    const count = (name: string) => listIn(answers[`${ADMIN}/${name}`])?.length ?? 0;
    const { stats } = answers[path];
    return { stats: { ...stats, users: count('users'), servers: count('servers'), locations: count('locations'), nodes: count('nodes'), roles: count('roles') } };
  }
  if (area === 'settings' && method !== 'GET') {
    const result = answer(method, path, query, body);
    // What everybody may see of them.
    const open = answers['/api/settings'];
    const { settings } = answers[`${ADMIN}/settings`];
    for (const part of ['app', 'server', 'user', 'webauthn']) {
      for (const key of Object.keys(open[part] ?? {})) if (key in (settings[part] ?? {})) open[part][key] = settings[part][key];
    }
    return result;
  }
  return answer(method, path, query, body);
}

/** A new server also has to appear for its owner, and it can be started right away. */
function build(path: string, query: URLSearchParams, body: Json): Json {
  const made = answer('POST', path, query, body);
  const { server } = made;
  server.uuid_short = server.uuid.slice(0, 8);
  change(server.uuid, { uuid_short: server.uuid_short });
  const sample = structuredClone(listIn(answers[CLIENT])?.[0] ?? {});
  const egg = listIn(answers[`${ADMIN}/eggs`])?.find((each) => each.uuid === body.egg_uuid) ?? server.egg;
  const node = listIn(answers[`${ADMIN}/nodes`])?.find((each) => each.uuid === body.node_uuid);
  for (const key of Object.keys(sample)) if (server[key] !== undefined && key !== 'egg' && key !== 'allocation') sample[key] = server[key];
  for (const key of Object.keys(sample.egg ?? {})) if (egg?.[key] !== undefined) sample.egg[key] = egg[key];
  Object.assign(sample, { node_uuid: node?.uuid, node_name: node?.name, location_name: node?.location?.name, location_flag: node?.location?.flag, is_owner: true, is_suspended: false, status: null, egg_configuration: sample.egg_configuration });
  add(CLIENT, sample);
  live.enter(server.uuid, server.name);
  answers[`${CLIENT}/${server.uuid}/zeus/olympia`] = { enabled: true, game: null };
  return made;
}

export async function handle(method: string, url: URL, body: Json, raw: BodyInit | null | undefined): Promise<Json> {
  const path = decodeURIComponent(url.pathname).replace(/\/$/, '');
  const query = url.searchParams;
  const parts = path.split('/').slice(1);

  if (path.startsWith('/api/demo/upload/')) return upload(serverOf(parts[3])!, query, raw);
  if (path === '/api/settings') return { ...answers[path], time: now() };
  if (path === '/api/auth/logout' || path === '/api/client/account/logout') return {};
  if (path.startsWith('/api/client/zeus/ai')) return zeus.ai(method, parts.slice(4), query, body);
  if (path === '/api/client/zeus/olympia/status') return zeus.counts(query);
  if (path === '/api/zeus/appearance/pictures') return { pictures: answers[`${ADMIN}/zeus/appearance`].appearance.pictures };
  if (path === CLIENT && method === 'GET') {
    const me = answers['/api/client/account'].user.uuid;
    const all = listIn(answers[`${ADMIN}/servers`]) ?? [];
    const own = new Set(all.filter((each) => each.owner?.uuid === me).map((each) => each.uuid));
    const other = query.get('other') === 'true';
    const { servers: page } = answers[`${CLIENT}#all`];
    const known = new Set(all.map((each) => each.uuid));
    const data = page.data.filter((each: Json) => known.has(each.uuid) && own.has(each.uuid) !== other);
    answers[path] = { servers: { ...page, total: data.length, data } };
    return answer(method, path, query, body);
  }
  if (path.startsWith(`${CLIENT}/nodes/`)) return usageOf(ON_NODE(parts[4]));
  if (path.startsWith(`${CLIENT}/`)) return client(method, path, parts.slice(3), query, body);
  if (path.startsWith(`${ADMIN}/`)) return admin(method, path, parts.slice(2), query, body);
  return answer(method, path, query, body);
}

/** Servers of others are only in the answers one by one, the list for admins needs them together. */
export function prepare() {
  const all = Object.entries(answers)
    .filter(([path]) => /^\/api\/client\/servers\/[0-9a-f-]{36}$/.test(path))
    .map(([, each]) => each.server);
  answers[`${CLIENT}#all`] = { servers: { total: all.length, per_page: 100, page: 1, data: all } };
  for (const { uuid, name } of all) {
    live.enter(uuid, name);
    diskOf(serverOf(uuid)!);
  }
  answers[`${ADMIN}/zeus/ai`].settings.mode = 'permission';
  answers[`${ADMIN}/zeus/appearance`].appearance.gravatar = false;
  live.live();
}
