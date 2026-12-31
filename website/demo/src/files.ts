import { ago, cut, type Json, now, template } from './data.ts';
import type { Server } from './servers.ts';

/** Folders nobody opens in a demo, but which would be missed. Sizes are in bytes. */
const EXTRA: Record<string, Record<string, number>> = {
  'Olympus SMP': {
    'paper.jar': 53_214_208, 'world/level.dat': 3120, 'world/region/r.0.0.mca': 8_912_896, 'world/region/r.-1.0.mca': 7_340_032,
    'world_nether/level.dat': 3088, 'world_the_end/level.dat': 3090, 'plugins/LuckPerms.jar': 1_503_238,
    'plugins/Chunky.jar': 482_113, 'logs/2026-12-30-1.log.gz': 48_213,
  },
  Avaruus: { 'ShooterGame/Binaries/Linux/ShooterGameServer': 212_860_928, 'ShooterGame/Saved/SavedArks/TheIsland.ark': 98_566_144 },
  Nordmark: { 'valheim_server.x86_64': 14_720_512, 'BepInEx/plugins/Jotunn/Jotunn.dll': 1_204_224, 'worlds_local/Nordmark.db': 61_341_696 },
  'Iron Delta': { 'bin/x64/factorio': 88_080_384, 'saves/iron-delta.zip': 41_418_752 },
  'Dust Bowl': { RustDedicated: 31_457_280, 'oxide/oxide.config.json': 918, 'server/rust/proceduralmap.3500.81204.map': 22_544_384 },
  'Palm Isles': { 'PalServer.sh': 621, 'Pal/Saved/SaveGames/0/world/Level.sav': 18_350_080 },
  'Deep Core': { CoreKeeperServer: 15_204_352, 'worlds/0.world.gzip': 4_194_304 },
  Hermes: { 'package-lock.json': 91_204, 'node_modules/discord.js/package.json': 2980 },
};

interface Entry {
  text?: string;
  blob?: Blob;
  size: number;
  modified: string;
  folder?: boolean;
}
type Disk = Map<string, Entry>;
const disks = new Map<string, Disk>();
const trash = new Map<string, { uuid: string; path: string; entries: [string, Entry][]; deleted: string }[]>();

const clean = (path: string) => path.split('/').filter((part) => part && part !== '.' && part !== '..').join('/');
const inside = (folder: string, name: string) => clean(`${folder}/${name}`);
const file = (text: string): Entry => ({ text, size: new Blob([text]).size, modified: now() });

/** Every file was changed at another time, always the same one for a name. */
const old = (path: string) => ago([...path].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 90_000, 7) + 40);

export function diskOf(server: Server): Disk {
  let disk = disks.get(server.uuid);
  if (!disk) {
    disk = new Map();
    for (const [path, text] of Object.entries(server.files)) disk.set(path, { ...file(text), modified: old(path) });
    for (const [path, size] of Object.entries(EXTRA[server.name] ?? {})) disk.set(path, { size, modified: old(path) });
    disks.set(server.uuid, disk);
  }
  return disk;
}

export const readText = (server: Server, path: string) => diskOf(server).get(clean(path))?.text;
export const writeText = (server: Server, path: string, text: string) => diskOf(server).set(clean(path), file(text));

function describe(name: string, entry: Entry | null, size: number): Json {
  const folder = !entry || !!entry.folder;
  const text = entry?.text !== undefined;
  return {
    name, mode: folder ? 'drwxr-xr-x' : '-rw-r--r--', mode_bits: folder ? '755' : '644', size, size_physical: size,
    editable: text, inner_editable: false, directory: folder, file: !folder, symlink: false, virtual: false,
    mime: folder ? 'inode/directory' : text ? 'text/plain' : name.endsWith('.jar') ? 'application/java-archive' : 'application/octet-stream',
    created: entry?.modified ?? now(), modified: entry?.modified ?? now(),
  };
}

function ls(disk: Disk, folder: string): Json[] {
  const prefix = folder ? `${folder}/` : '';
  const sizes = new Map<string, number>();
  for (const [path, entry] of disk) {
    if (!path.startsWith(prefix)) continue;
    const [name] = path.slice(prefix.length).split('/');
    if (name) sizes.set(name, (sizes.get(name) ?? 0) + entry.size);
  }
  return [...sizes]
    .map(([name, size]) => {
      const entry = describe(name, disk.get(prefix + name) ?? null, size);
      if (disk.has(prefix + name)) return entry;
      // A folder is as new as the newest file in it.
      const modified = under(disk, prefix + name).map(([, each]) => each.modified).sort().at(-1);
      return { ...entry, created: modified, modified };
    })
    .sort((a, b) => Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name));
}

const under = (disk: Disk, path: string) => [...disk].filter(([each]) => each === path || each.startsWith(`${path}/`));

function tree(disk: Disk, folder: string, name: string, depth: number): Json {
  const all = ls(disk, folder);
  const size = all.reduce((sum, each) => sum + each.size, 0);
  const files = all.filter((each) => each.file).reduce((sum, each) => sum + each.size, 0);
  return {
    name, size, size_physical: size, files_size: files, inaccessible_size: 0, other_size: 0, other_count: 0, truncated: false,
    children: depth > 0 ? all.filter((each) => each.directory).map((each) => tree(disk, inside(folder, each.name), each.name, depth - 1)) : [],
  };
}

const download = (blob: Blob) => ({ url: URL.createObjectURL(blob) });

/** Everything below `/files`. Text comes back as a string, the rest as JSON. */
export async function files(server: Server, method: string, action: string, query: URLSearchParams, body: Json): Promise<Json> {
  const disk = diskOf(server);
  const root = body?.root ?? '';
  const names: string[] = (body?.files ?? []).map((each: Json) => (typeof each === 'string' ? each : each.file));

  switch (action) {
    case 'list': {
      const entries = ls(disk, clean(query.get('directory') ?? ''));
      const sort = query.get('sort') ?? '';
      if (sort.startsWith('size')) entries.sort((a, b) => a.size - b.size);
      if (sort.startsWith('name')) entries.sort((a, b) => a.name.localeCompare(b.name));
      if (sort.endsWith('desc')) entries.reverse();
      const page = cut({ entries: { total: 0, per_page: 0, page: 1, data: entries } }, query);
      return { is_filesystem_primary: true, is_filesystem_writable: true, is_filesystem_fast: true, ...page, uploads: [] };
    }
    case 'contents': {
      const entry = disk.get(clean(query.get('file') ?? ''));
      if (!entry) return null;
      return entry.blob ? await entry.blob.text() : (entry.text ?? '');
    }
    case 'lines': {
      const lines = (readText(server, query.get('file') ?? '') ?? '').split('\n');
      const from = Number(query.get('start_line')) || 1;
      const to = Math.min(Number(query.get('end_line')) || lines.length, lines.length);
      return { start_line: from, end_line: to, content: lines.slice(from - 1, to).join('\n'), eof: to >= lines.length };
    }
    case 'write':
      writeText(server, query.get('file') ?? '', typeof body === 'string' ? body : JSON.stringify(body ?? '', null, 2));
      return {};
    case 'create-directory':
      disk.set(inside(root, body.name), { size: 0, modified: now(), folder: true });
      return {};
    case 'rename':
      for (const { from, to } of body.files as { from: string; to: string }[]) {
        const [old, fresh] = [inside(root, from), inside(root, to)];
        for (const [path, entry] of under(disk, old)) {
          disk.delete(path);
          disk.set(fresh + path.slice(old.length), entry);
        }
      }
      return { renamed: body.files.length };
    case 'copy': {
      const path = clean(body.path);
      const target = body.destination ? clean(body.destination) : path.replace(/(\.[^./]+)?$/, ' copy$1');
      for (const [each, entry] of under(disk, path)) disk.set(target + each.slice(path.length), { ...entry, modified: now() });
      const name = target.split('/').pop()!;
      return { entry: describe(name, disk.get(target) ?? null, disk.get(target)?.size ?? 0) };
    }
    case 'copy-many':
      for (const { from, to } of body.files) {
        for (const [each, entry] of under(disk, inside(root, from))) disk.set(inside(root, to) + each.slice(inside(root, from).length), { ...entry });
      }
      return { copied: body.files.length, skipped: [] };
    case 'delete': {
      const bin = trash.get(server.uuid) ?? [];
      const entries = names.map((name) => {
        const path = inside(root, name);
        const gone = under(disk, path);
        for (const [each] of gone) disk.delete(each);
        const item = { uuid: crypto.randomUUID(), path, entries: gone, deleted: now() };
        if (!body.permanent) bin.unshift(item);
        return thrown(item);
      });
      trash.set(server.uuid, bin);
      return { deleted: names.length, entries: body.permanent ? [] : entries };
    }
    case 'trash': {
      const bin = trash.get(server.uuid) ?? [];
      if (method !== 'DELETE') return cut({ entries: { total: 0, per_page: 0, page: 1, data: bin.map(thrown) } }, query);
      const chosen = body?.selector?.uuids as string[] | undefined;
      const left = chosen ? bin.filter(({ uuid }) => !chosen.includes(uuid)) : [];
      trash.set(server.uuid, left);
      return { deleted: bin.length - left.length };
    }
    case 'trash/restore': {
      const bin = trash.get(server.uuid) ?? [];
      const back = bin.filter(({ uuid }) => body.entries.some((each: Json) => each.uuid === uuid));
      for (const item of back) for (const [path, entry] of item.entries) disk.set(path, entry);
      trash.set(server.uuid, bin.filter((item) => !back.includes(item)));
      return { restored: back.map(thrown), conflicts: [] };
    }
    case 'compress': {
      const size = names.reduce((sum, name) => sum + under(disk, inside(root, name)).reduce((all, [, entry]) => all + entry.size, 0), 0);
      const name = body.name || `archive.${String(body.format).replace('_', '.')}`;
      disk.set(inside(root, name), { size: Math.round(size * 0.6), modified: now() });
      return { entry: describe(name, disk.get(inside(root, name))!, Math.round(size * 0.6)) };
    }
    case 'stat':
      return {
        entries: names
          .map((name) => [name, disk.get(inside(root, name))] as const)
          .filter(([, entry]) => entry)
          .map(([name, entry]) => describe(name, entry!, entry!.size)),
      };
    case 'search': {
      const words = (body.path_filter?.include ?? []).map((each: string) => each.replaceAll('*', '').toLowerCase());
      const text = body.content_filter?.query?.toLowerCase();
      const found = [...disk].filter(
        ([path, entry]) =>
          path.startsWith(clean(root)) &&
          (words.length === 0 || words.some((word: string) => path.toLowerCase().includes(word))) &&
          (!text || entry.text?.toLowerCase().includes(text)),
      );
      return { entries: found.map(([path, entry]) => describe(path.slice(clean(root).length).replace(/^\//, ''), entry, entry.size)) };
    }
    case 'directory-sizes': {
      const folder = clean(query.get('directory') ?? '');
      return { directory_sizes: tree(disk, folder, folder.split('/').pop() || '/', Math.min(Number(query.get('depth')) || 4, 6)) };
    }
    case 'largest-directories':
      return { largest_directories: ls(disk, clean(query.get('directory') ?? '')).filter((each) => each.directory) };
    case 'download': {
      const path = clean(`${query.get('root') ?? ''}/${query.getAll('files')[0] ?? query.getAll('files[]')[0] ?? ''}`);
      return download(new Blob([disk.get(path)?.text ?? 'This is a demo, so there is nothing real in here.\n']));
    }
    case 'revisions':
      return { revisions: [] };
    case 'fingerprint':
      return { fingerprint: Array.from(crypto.getRandomValues(new Uint8Array(20)), (byte) => byte.toString(16).padStart(2, '0')).join('') };
    case 'upload':
      return { url: `${window.location.origin}/api/demo/upload/${server.uuid}` };
    default:
      return template(method, `/api/client/servers/${server.uuid}/files/${action}`) ?? {};
  }
}

const thrown = ({ uuid, path, entries, deleted }: { uuid: string; path: string; entries: [string, Entry][]; deleted: string }) => {
  const single = entries.length === 1 && entries[0][0] === path && !entries[0][1].folder;
  return {
    uuid, name: path.split('/').pop(), path: `/${path}`, directory: !single, file: single,
    size: entries.reduce((sum, [, entry]) => sum + entry.size, 0), deleted,
  };
};

/** The browser sends uploads to the node, which in here is this page. */
export async function upload(server: Server, query: URLSearchParams, body: BodyInit | null | undefined) {
  if (!(body instanceof FormData)) return {};
  for (const value of body.values()) {
    if (!(value instanceof File)) continue;
    const text = value.size < 1_000_000 && /\.(txt|json|ya?ml|cfg|ini|properties|toml|js|ts|log|md|sh|xml|csv)$/i.test(value.name);
    const entry: Entry = { size: value.size, modified: now(), ...(text ? { text: await value.text() } : { blob: value }) };
    diskOf(server).set(inside(query.get('directory') ?? '', value.name), entry);
  }
  return {};
}

