/** The answers of a panel that was filled with invented servers. Everything the visitor changes happens in here. */

/** The answers of an API have no types here. */
export type Json = any;

interface Packed {
  recorded: string;
  parts: Json[];
  data: Json;
}

export interface Life {
  players: { name: string; minutes: number; op?: boolean }[];
  slots: number;
  state: 'running' | 'starting' | 'stopping' | 'offline';
  uptime: number;
  cpu: number;
  memory: number;
  disk: number;
  log: string[];
  boot: string[];
  idle: string[];
  files: Record<string, string>;
}

const DATE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/;
export const GB = 2 ** 30;

export let answers: Record<string, Json> = {};
export let shape: Record<string, Json> = {};
export let world: Record<string, Life> = {};
export let mods: Record<string, Json[]> = {};

export const now = () => new Date().toISOString();
export const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
export const copy = <T>(value: T): T => structuredClone(value);

/** Equal parts are stored once, and all dates move along so that the demo is always from today. */
export async function load(address: string, fetch: typeof window.fetch) {
  const { recorded, parts, data } = (await (await fetch(address)).json()) as Packed;
  const shift = Date.now() - Date.parse(recorded);
  const unpack = (value: Json): Json => {
    if (typeof value === 'string') {
      return DATE.test(value) ? new Date(Date.parse(value) + shift).toISOString() : value;
    }
    if (Array.isArray(value)) return value.map(unpack);
    if (value && typeof value === 'object') {
      if (Object.keys(value).length === 1 && '$' in value) return unpack(parts[value.$]);
      return Object.fromEntries(Object.entries(value).map(([key, each]) => [key, unpack(each)]));
    }
    return value;
  };
  ({ answers, shape, world, mods } = unpack(data));

  const settings = answers['/api/settings'];
  settings.app.url = window.location.origin;
  answers['/api/admin/settings'].settings.app.url = window.location.origin;
}

const same = (a: string, b: string) => a === b || (b.startsWith('{') && b.endsWith('}'));
const templates = new Map<string, string[]>();

/** The entry of `shape` for an address, which is the answer with nothing in it. */
export function template(method: string, path: string): Json {
  if (templates.size === 0) for (const key of Object.keys(shape)) templates.set(key, key.split(/[ /]+/));
  const wanted = [method, ...path.split('/').filter(Boolean)];
  let found: string | undefined;
  let holes = Number.POSITIVE_INFINITY;
  for (const [key, parts] of templates) {
    if (parts.length !== wanted.length || !parts.every((part, i) => same(wanted[i], part))) continue;
    const count = parts.filter((part) => part.startsWith('{')).length;
    if (count < holes) [found, holes] = [key, count];
  }
  return found === undefined ? undefined : fill(copy(shape[found]));
}

function fill(value: Json): Json {
  if (value === '$now') return now();
  if (value === '$uuid') return crypto.randomUUID();
  if (Array.isArray(value)) return value.map(fill);
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) value[key] = fill(value[key]);
  }
  return value;
}

export const isPage = (value: Json) => Array.isArray(value?.data) && 'per_page' in value;

/** The list inside of an answer such as `{ "servers": { "total": 8, "data": [] } }`. */
export function listIn(answer: Json): Json[] | null {
  if (!answer || typeof answer !== 'object') return null;
  for (const value of Object.values(answer)) {
    if (isPage(value)) return (value as Json).data;
    if (Array.isArray(value)) return value;
  }
  return null;
}

export function walk(value: Json, visit: (object: Json) => void) {
  if (Array.isArray(value)) for (const each of value) walk(each, visit);
  else if (value && typeof value === 'object') {
    visit(value);
    for (const each of Object.values(value)) walk(each, visit);
  }
}

/** The fullest version of something, as the answers repeat it in many places. */
export function find(uuid: string): Json {
  let best: Json;
  walk(answers, (object) => {
    if (object.uuid === uuid && (!best || Object.keys(object).length > Object.keys(best).length)) best = object;
  });
  return best;
}

export function merge(target: Json, change: Json) {
  for (const [key, value] of Object.entries(change ?? {})) {
    if (value && typeof value === 'object' && !Array.isArray(value) && target[key] && typeof target[key] === 'object') {
      merge(target[key], value);
    } else if (value !== undefined) target[key] = value;
  }
}

/** `location_uuid` in a request becomes `location` in the answers. */
function apply(object: Json, change: Json) {
  for (const [key, value] of Object.entries(change ?? {})) {
    const name = key.replace(/_uuid$/, '');
    if (name !== key && name in object) object[name] = value ? copy(find(value as string) ?? null) : null;
    else if (key in object) {
      const old = object[key];
      if (old && value && typeof old === 'object' && typeof value === 'object' && !Array.isArray(value)) {
        apply(old, value);
        merge(old, value);
      } else object[key] = value;
    }
  }
}

/** Changes something everywhere it is mentioned. */
export function change(uuid: string, values: Json) {
  walk(answers, (object) => {
    if (object.uuid === uuid) apply(object, values);
  });
}

export function remove(match: (object: Json) => boolean, inside: (path: string) => boolean = () => true) {
  for (const [path, answer] of Object.entries(answers)) {
    if (!inside(path)) continue;
    for (const value of Object.values(answer ?? {}) as Json[]) {
      const list = isPage(value) ? value.data : value;
      if (!Array.isArray(list)) continue;
      const left = list.filter((each: Json) => !(each && typeof each === 'object' && match(each)));
      if (left.length === list.length) continue;
      list.splice(0, list.length, ...left);
      if (isPage(value)) value.total = left.length;
    }
  }
}

export function add(path: string, object: Json, first = false) {
  answers[path] ??= template('GET', path) ?? {};
  const list = listIn(answers[path]);
  if (!list) return;
  if (first) list.unshift(object);
  else list.push(object);
  for (const value of Object.values(answers[path]) as Json[]) if (isPage(value)) value.total = value.data.length;
}

/** One page of a list, with the search the panel offers above every table. */
export function cut(answer: Json, query: URLSearchParams): Json {
  const search = query.get('search')?.toLowerCase();
  const result: Json = {};
  for (const [key, value] of Object.entries(answer ?? {}) as [string, Json][]) {
    if (!isPage(value)) {
      result[key] = value;
      continue;
    }
    const page = Math.max(1, Number(query.get('page')) || 1);
    const size = Number(query.get('per_page')) || 25;
    const all = search
      ? value.data.filter((each: Json) => {
          const { name, username, email, event, description, port, uuid } = each;
          return [name, username, email, event, description, port, uuid].some((text) =>
            String(text ?? '').toLowerCase().includes(search),
          );
        })
      : value.data;
    result[key] = { total: all.length, per_page: size, page, data: all.slice((page - 1) * size, page * size) };
  }
  return result;
}

/** Everything that has no rule of its own: read it, or create, change and delete it like the panel would. */
export function answer(method: string, path: string, query: URLSearchParams, body: Json): Json {
  const parts = path.split('/');
  const last = parts[parts.length - 1];
  const parent = parts.slice(0, -1).join('/');

  if (method === 'GET') {
    if (answers[path]) return cut(answers[path], query);
    const known = /^[0-9a-f-]{36}$/.test(last)
      ? (listIn(answers[parent])?.find((each) => each.uuid === last) ?? find(last))
      : undefined;
    const empty = template('GET', path);
    if (known && empty) return { [Object.keys(empty)[0]]: { ...Object.values(empty)[0]!, ...known } };
    return empty;
  }

  const made = template(method, path);
  if (method === 'POST') {
    const list = listIn(answers[path] ?? template('GET', path));
    const key = Object.keys(made ?? {})[0];
    if (list && key && made[key] && typeof made[key] === 'object' && 'uuid' in made[key]) {
      const object = made[key];
      apply(object, body);
      if ('created' in object) object.created = now();
      add(path, copy(object));
      return made;
    }
    return made ?? {};
  }
  if (method === 'DELETE') {
    if (body?.selector?.uuids) {
      remove((each) => body.selector.uuids.includes(each.uuid), (each) => each.startsWith(path));
    } else remove((each) => each.uuid === last || each.identifier === last);
    return made ?? {};
  }
  if (/^[0-9a-f-]{36}$/.test(last)) change(last, body);
  else if (answers[path] && body) {
    const target = answers[path];
    // Settings come wrapped, and the page sends only a part of them.
    const inner = Object.values(target)[0] as Json;
    merge(inner && typeof inner === 'object' && !Array.isArray(inner) && !(Object.keys(body)[0] in target) ? inner : target, body);
  }
  return made ?? {};
}
