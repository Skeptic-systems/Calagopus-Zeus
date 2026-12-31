/**
 * Builds the game descriptions in `apps/extensions/games/backend/olympia/games/imported` from the
 * templates of CubeCoders AMP (https://github.com/CubeCoders/AMPTemplates, MIT license).
 *
 *   node scripts/games/import.mjs <folder with AMPTemplates>
 *
 * They know the files, keys, limits and defaults of a few hundred games. What they do not know
 * (how to ask a game for its players, commands, lists, German) comes from `map.mjs`, `chat.mjs` and
 * `german.json`. Games that need more care are written by hand in `games/` and skipped here.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chat, say } from './chat.mjs';
import { games, skip } from './map.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const source = process.argv[2];
const target = path.join(here, '../../apps/extensions/games/backend/olympia/games/imported');
if (!source || !fs.existsSync(path.join(source, 'valheim.kvp'))) {
  console.error('Usage: node scripts/games/import.mjs <folder with AMPTemplates>');
  process.exit(1);
}

const german = JSON.parse(fs.readFileSync(path.join(here, 'german.json'), 'utf8'));
const groupNames = JSON.parse(fs.readFileSync(path.join(here, 'groups.json'), 'utf8'));
const missing = new Map();
const read = (name) => fs.readFileSync(path.join(source, name), 'utf8').replace(/^\ufeff/, '').replaceAll('\r', '');
const readJson = (name) => {
  try {
    return JSON.parse(read(name));
  } catch {
    // Some templates have commas too many.
    try {
      return JSON.parse(read(name).replace(/,(\s*[}\]])/g, '$1'));
    } catch {
      return null;
    }
  }
};

const tidy = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
const translate = (text) => {
  if (Array.isArray(text)) return text;
  const english = tidy(text);
  const standard = english.endsWith(' (default)') ? german[english.slice(0, -10)] : undefined;
  const other = german[english] ?? (standard && `${standard} (Standard)`);
  if (!other) missing.set(english, (missing.get(english) ?? 0) + 1);
  return other && other !== english ? [english, other] : english;
};

const FILLER = /^(sets?|the|an?|of|for|to|by|in|on|is|are|be|this|that|if|will|enabled?|whether|specifies|server|rate|used?|amount|number)$/;
const words = (text) => text.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((word) => word && !FILLER.test(word));

/** "Sets the experience rate" says nothing that "Experience Rate" does not. */
const repeats = (help, label) => {
  const known = words(label);
  return words(help).every((word) => known.some((other) => other.startsWith(word) || word.startsWith(other)));
};

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The kind of a file, from how AMP writes a line of it. */
function formatOf(meta) {
  const file = meta.ConfigFile.toLowerCase();
  if (meta.ConfigType === 'json') return { format: 'json' };
  if (meta.ConfigType === 'xml') return { format: 'xml' };
  if (file.endsWith('.toml')) return { format: 'toml' };
  if (meta.ConfigType === 'ini') return { format: 'ini' };
  if (meta.ConfigType === 'kvp') {
    const line = (meta.ConfigFormat ?? '{0}={1}').trim();
    if (/^\{0\}\s*[=:]/.test(line)) {
      return { format: 'key-value', quote: line.includes('"') || undefined };
    }
    const setter = line.match(/^(set[a-z]?)?\s*\{0\}\s+"?\{1\}"?$/);
    if (setter) return { format: 'cvar', prefix: setter[1], quote: line.includes('"') ? undefined : null };
    return null;
  }
  if (/\.(json|config)$/.test(file)) return { format: 'json' };
  if (/\.ya?ml$/.test(file)) return { format: 'yaml' };
  if (/\.ini$/.test(file)) return { format: 'ini' };
  if (/\.sii$/.test(file)) return { format: 'key-value' };
  if (/\.cfg$/.test(file)) return { format: 'cvar' };
  return null;
}

/** Where the placeholders of a template are, as `{ name: path }`. */
function places(text, format) {
  const found = {};
  const put = (value, at) => {
    const name = String(value).match(/^"?\{\{([^{}]+)\}\}"?$/)?.[1];
    if (name && !found[name]) found[name] = at;
  };
  if (format === 'json') {
    const quoted = text
      .replace(/\{\s*\{\{[^{}]+\}\}\s*\}/g, '{}')
      .replace(/\[\s*(\{\{[^{}]+\}\})\s*\]/g, '"$1"')
      .replace(/^\s*\{\{[^{}]+\}\}\s*$/gm, '')
      .replace(/(?<!")\{\{([^{}]+)\}\}(?!")/g, '"{{$1}}"').replace(/,(\s*[}\]])/g, '$1');
    const walk = (value, at) => {
      if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) walk(item, [...at, key]);
      else put(value, at);
    };
    try {
      walk(JSON.parse(quoted), []);
    } catch {
      return found;
    }
    return found;
  }
  if (format === 'palworld') {
    for (const [, key, value] of text.matchAll(/([A-Za-z0-9_]+)=("?\{\{[^{}]+\}\}"?)/g)) put(value, [key]);
    return found;
  }
  if (format === 'yaml') {
    const stack = [];
    for (const line of text.split('\n')) {
      const match = line.match(/^(\s*)([\w.-]+):\s*(.*?)\s*$/);
      if (!match) continue;
      while (stack.length && stack.at(-1).indent >= match[1].length) stack.pop();
      stack.push({ indent: match[1].length, key: match[2] });
      put(match[3].replace(/^'|'$/g, ''), stack.map((level) => level.key));
    }
    return found;
  }
  let section = '';
  // `class Missions { class DayZ { template = ...` of DayZ and Arma.
  const classes = [];
  for (const line of text.split('\n')) {
    const body = line.trim();
    if (format === 'code') {
      const opened = body.match(/^class (\w+)/)?.[1];
      if (opened) classes.push(opened);
      if (/^\};/.test(body)) classes.pop();
    }
    if (/^(\/\/|#|;)/.test(body)) continue;
    if (format === 'ini' && /^\[.*\]$/.test(body)) section = body.slice(1, -1);
    const match =
      format === 'cvar'
        ? body.match(/^(?:set[a-z]?\s+)?"?([\w.:-]+)"?\s+("?\{\{[^{}]+\}\}"?)/)
        : body.match(/^"?([\w.-]+(?:\[\])?)"?\s*[=:]\s*\{?("?\{\{[^{}]+\}\}"?)/);
    if (match) put(match[2], section ? [section, match[1]] : [...classes, match[1].replace('[]', '')]);
  }
  return found;
}

/** Some templates name the place of every setting one by one. */
function named(sections) {
  const found = {};
  for (const { Heading, SettingMappings } of sections) {
    for (const [key, field] of Object.entries(SettingMappings ?? {})) {
      const name = key.replace(/\s*[=:]\s*$/, '').trim();
      if (name && /^[\w .-]+$/.test(name)) found[field] ??= Heading === '$root' ? [name] : [Heading, name];
    }
  }
  return found;
}

/** Settings of the command line have a hidden twin for the file that only knows its name. */
function whole(settings) {
  const known = new Map(settings.filter((setting) => !setting.Hidden && setting.Description).map((setting) => [setting.FieldName, setting]));
  return settings.map((setting) => {
    const twin = setting.Hidden && !setting.Description ? known.get(setting.FieldName) : undefined;
    if (!twin) return setting;
    const { ParamFieldName, ConfigTarget, IncludeInCommandLine } = setting;
    return { ...twin, ParamFieldName, ConfigTarget, IncludeInCommandLine };
  });
}

/** What most servers change comes first, everything else stays where it was. */
function moveToTop(groups, names, added) {
  const place = (field) => names.findIndex((name) => name.toLowerCase() === [field.at].flat().at(-1).toLowerCase());
  const fields = groups.flatMap((group) => group.fields.filter((field) => place(field) >= 0));
  const lost = names.filter((name) => !fields.some((field) => names[place(field)] === name));
  if (lost.length) console.warn(`not found for the top: ${lost.join(' ')}`);
  fields.sort((a, b) => place(a) - place(b));
  const rest = groups.map((group) => ({ ...group, fields: group.fields.filter((field) => place(field) < 0) }));
  return [{ label: ['Most used', 'Das Wichtigste'], fields: [...fields, ...added] }, ...rest].filter((group) => group.fields.length);
}

/** The place of a setting in its file, `null` if it does not belong in one. */
function placeOf(name, format, sections) {
  if (format === 'json') {
    if (!name.startsWith('$.')) return !sections && /^[\w-]+$/.test(name) ? [name] : null;
    const at = name
      .slice(2)
      .replace(/\['([^']+)'\]/g, '.$1')
      .replace(/\[(\d+)\]/g, '.$1')
      .split('.');
    return at.every((part) => /^[\w -]+$/.test(part)) ? at : null;
  }
  if (format === 'xml') {
    if (!name.startsWith('/')) return null;
    return name
      .slice(1)
      .split(/\/(?![^[]*\])/)
      .map((part) => part.replace(/\[@(\w+)=['"](.*?)['"]\]/, '[$1=$2]'));
  }
  if (format === 'ini' || format === 'toml') {
    const at = name.lastIndexOf('.');
    if (at > 0) return [name.slice(0, at), name.slice(at + 1)];
    // Next to keys with a section, the ones without are arguments of the command line.
    return sections ? null : [name];
  }
  return /^[\w .:-]+$/.test(name) ? [name] : null;
}

const variants = (file) => {
  const clean = path.posix.normalize(file);
  if (/[{}]/.test(clean)) return null;
  const other = clean.includes('WindowsServer')
    ? clean.replace('WindowsServer', 'LinuxServer')
    : clean.replace('LinuxServer', 'WindowsServer');
  const both = [clean, other].sort((a) => (a.includes('LinuxServer') ? -1 : 1));
  return clean === other ? clean : both;
};

/** Settings the panel or AMP itself takes care of. */
const isForeign = (setting, at) => {
  const key = at.at(-1);
  const text = `${setting.DisplayName} ${setting.FieldName}`;
  return (
    ['hidden', 'url'].includes(String(setting.InputType).toLowerCase()) ||
    /\bAMP\b|Custom ?Arg|Command.?Line|Release Stream|SteamCMD|Save File$|Force Local Data/i.test(text) ||
    /(port|portoffset)$/i.test(key.replace(/\]|@value/g, '')) ||
    /port\]$/i.test(at.at(-2) ?? '') ||
    /beta ?branch|server executable|ip binding/i.test(text) ||
    /(ip|ipaddress|ipbinding|bindaddress|bindip|multihome)$/i.test(key) ||
    /^\$?(ApplicationPort|ApplicationIP|SteamQuery|RemoteAdminPort)/i.test(setting.FieldName)
  );
};

const number = (value) => (value === undefined || value === '' || Number.isNaN(Number(value)) ? undefined : Number(value));

function fieldOf(setting, at, format, over) {
  const input = String(setting.InputType).toLowerCase();
  const options = Object.entries(setting.EnumValues ?? {}).filter(([key]) => !key.includes('{{'));
  const field = { at: at.length === 1 ? at[0] : at };

  if (input === 'checkbox') {
    const off = setting.EnumValues?.False ?? setting.EnumValues?.false ?? 'false';
    const on = setting.EnumValues?.True ?? setting.EnumValues?.true ?? 'true';
    // A switch that writes a whole argument is not a setting of the file.
    if (![off, on].every((value) => /^[\w.]+$/.test(String(value)))) return null;
    field.type = 'switch';
    if (`${off}${on}` !== 'falsetrue') field.bools = [String(off), String(on)];
  } else if (input === 'enum') {
    if (options.length < 2) return null;
    field.type = 'select';
    field.options = options.map(([value, label]) => [value, ...[translate(label)].flat()]);
  } else if (input === 'number') {
    field.type = 'number';
    field.min = number(setting.MinValue ?? setting.minValue);
    field.max = number(setting.MaxValue ?? setting.maxValue);
    const unit = tidy(setting.Suffix ?? setting.suffix);
    if (unit && unit.length < 16) field.unit = translate(unit);
  } else if (input === 'password') {
    field.type = 'password';
  } else if (input === 'list') {
    if (!['json', 'code'].includes(format)) return null;
    field.type = 'list';
  } else {
    field.type = 'text';
  }

  field.label = translate(over.labels?.[at.at(-1)] ?? setting.DisplayName);
  const help = tidy(setting.Description);
  if (over.help?.[at.at(-1)]) field.help = over.help[at.at(-1)];
  else if (help && help.length < 400 && !/\bAMP\b/.test(help) && !repeats(help, tidy(setting.DisplayName))) field.help = translate(help);

  const value = setting.DefaultValue;
  const text = value === undefined || value === null ? '' : String(value);
  const fits =
    text !== '' &&
    !/AMP|CubeCoders|\{\{/.test(text) &&
    !['password', 'list'].includes(field.type) &&
    (field.type !== 'number' || number(text) !== undefined) &&
    (field.type !== 'select' || options.some(([key]) => key === text));
  if (fits) field.default = text;
  return field;
}

const quiet = (value) => JSON.stringify(value, (_, item) => (item === undefined || item === null ? undefined : item));

/** One field per line: readable in a diff, and still small. */
function print(game) {
  const { groups, files, ...head } = game;
  const lines = Object.entries(head)
    .filter(([, value]) => value !== undefined)
    .map(([key, value]) => `  ${JSON.stringify(key)}: ${quiet(value)}`);
  const fileLines = Object.entries(files).map(([id, file]) => `    ${JSON.stringify(id)}: ${quiet(file)}`);
  lines.push(`  "files": {\n${fileLines.join(',\n')}\n  }`);
  const groupLines = groups.map(
    ({ fields, ...group }) =>
      `    {\n      "label": ${quiet(group.label)},\n      "fields": [\n${fields.map((field) => `        ${quiet(field)}`).join(',\n')}\n      ]\n    }`,
  );
  lines.push(`  "groups": [\n${groupLines.join(',\n')}\n  ]`);
  return `{\n${lines.join(',\n')}\n}\n`;
}

function convert(id) {
  const over = games[id] ?? {};
  const info = Object.fromEntries(
    (over.extra ? '' : read(`${id}.kvp`))
      .split('\n')
      .map((line) => line.match(/^([\w.]+)=(.*)$/)?.slice(1))
      .filter(Boolean),
  );
  const steam = info['Meta.EndpointURIFormat']?.startsWith('steam://connect');
  const metas = [...(over.extra ? [] : (readJson(`${id}metaconfig.json`) ?? [])), ...(over.metas ?? [])].filter(
    (meta) => meta.ConfigFile && (meta.AutoMap !== false || meta.Subsections) && !over.ignore?.test(meta.ConfigFile),
  );
  const settings = whole(over.extra ? [] : (readJson(`${id}config.json`) ?? []));

  const files = {};
  const byPath = new Map();
  const open = metas.flatMap((meta) => {
    const chosen = over.files?.[meta.ConfigFile] ?? {};
    const kind = chosen.format ? { format: chosen.format } : formatOf(meta);
    const place = chosen.path ?? variants(meta.ConfigFile);
    if (!kind || !place) return [];
    const key = String(place);
    let file = byPath.get(key);
    if (!file) {
      const name = path.posix.basename([place].flat()[0]).replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      if (over.exclusive) kind.exclusive = true;
      file = { id: files[name] ? `${name}-${Object.keys(files).length}` : name, ...kind, ...chosen, path: place };
      byPath.set(key, file);
      files[file.id] = file;
    }
    const template =
      meta.ConfigType === 'template' &&
      fs.readdirSync(source).find((name) => (over.template ?? new RegExp(`^${escape(id)}(server)?(config|settings|game)?\\.\\w+$`)).test(name) && !/^.*(config|metaconfig|ports|updates|start)\.json$|\.kvp$/.test(name));
    if (meta.ConfigType === 'template' && !template) return [];
    return [{ meta, file, map: template ? places(read(template), file.format) : meta.Subsections ? named(meta.Subsections) : null }];
  });

  const sections = settings.some((setting) => /^\$\.|^[^=]+\.\w+$/.test(setting.ParamFieldName ?? ''));
  const groups = new Map();
  const used = new Set();
  for (const setting of settings) {
    const name = String(setting.ParamFieldName || setting.FieldName || '');
    if (!name) continue;
    const command = name.match(/^ini:(\w+):\[(.+)\]:(\w+)$/);
    let at = null;
    let file = null;
    for (const entry of open) {
      if (setting.ConfigTarget && entry.meta.Name && entry.meta.Name !== setting.ConfigTarget) continue;
      if (setting.ConfigTarget && !entry.meta.Name && !entry.file.path.toString().includes(`/${setting.ConfigTarget}.`)) continue;
      if (entry.map) at = entry.map[setting.FieldName] ?? entry.map[name] ?? null;
      else if (command) {
        const right = path.posix.basename([entry.file.path].flat()[0], '.ini') === command[1];
        at = right ? [command[2], command[3]] : null;
      } else if (!setting.IncludeInCommandLine) at = placeOf(name, entry.file.format, sections && !over.pick);
      if (at && over.root) at = [over.root, ...at];
      if (at && over.pick && over.pick(at.at(-1), at) !== entry.file.id) at = null;
      if (at) {
        file = entry.file;
        break;
      }
    }
    if (!at || !file || isForeign(setting, at) || over.drop?.test(at.at(-1))) continue;
    if (file.root && !at[0].startsWith(file.root)) at = [file.root, ...at];
    const once = `${file.id}:${at.join('\0').toLowerCase()}`;
    if (used.has(once)) continue;

    const field = fieldOf(setting, at, file.format, over);
    if (!field) continue;
    used.add(once);
    if (Object.keys(files).length > 1) field.file = file.id;

    const [group, , order] = String(setting.Subcategory || 'Server').split(':');
    const german = groupNames[group];
    const label = german && german !== group ? [group, german] : group;
    const key = quiet(label);
    if (!groups.has(key)) groups.set(key, { label, order: number(order) ?? 9, fields: [] });
    groups.get(key).fields.push(field);
  }

  if (over.append) {
    Object.assign(files, over.append.files);
    const own = Object.keys(files)[0];
    for (const group of groups.values()) for (const field of group.fields) field.file ??= own;
    for (const group of JSON.parse(fs.readFileSync(path.join(here, 'append', `${id}.json`), 'utf8'))) {
      groups.set(quiet(group.label), { ...group, order: 50 });
    }
  }

  const sorted = [...groups.values()].sort((a, b) => a.order - b.order);
  const list = over.top ? moveToTop(sorted, over.top, over.add ?? []) : sorted;
  const seen = new Set(list.flatMap((group) => group.fields.map((field) => field.file ?? Object.keys(files)[0])));
  for (const file of Object.keys(files)) if (!seen.has(file)) delete files[file];
  for (const file of Object.values(files)) {
    delete file.id;
    delete file.root;
    if (!file.strict) delete file.strict;
    if (file.quote === null) file.quote = false;
  }

  const name = over.name ?? tidy(info['Meta.DisplayName']).replace(/ \((Legacy|Stable|Plutonium Mod|Wine)\)/, '');
  const query = over.query === undefined ? (steam ? 'source' : undefined) : over.query;
  return {
    id,
    name,
    eggs: [...new Set([name, ...(over.eggs ?? [])])],
    query: typeof query === 'string' ? { protocol: query } : (query ?? undefined),
    rcon: over.rcon,
    chat: chat[id],
    hint: over.hint,
    connect: over.connect === undefined ? (steam ? 'steam://connect/{address}' : undefined) : (over.connect ?? undefined),
    actions: say[id] ? { ...over.actions, say: say[id] } : over.actions,
    lists: over.lists,
    mods: over.mods,
    resets: over.resets,
    variables: over.variables,
    files,
    groups: list,
  };
}

fs.rmSync(target, { recursive: true, force: true });
fs.mkdirSync(target, { recursive: true });
let count = 0;
let fields = 0;
const report = [];
const templates = fs.readdirSync(source).filter((file) => file.endsWith('.kvp')).map((file) => file.slice(0, -4));
const extras = Object.keys(games).filter((id) => games[id].extra);
for (const id of [...templates, ...extras].sort()) {
  if (skip.has(id)) continue;
  const game = convert(id);
  const size = game.groups.reduce((sum, group) => sum + group.fields.length, 0);
  report.push(`${id}: ${size} ${Object.values(game.files).map((entry) => `${[entry.path].flat()[0]} (${entry.format})`).join(', ')}`);
  // A name alone is still worth something if the game can be asked for its players.
  if (!size && !game.query && !game.actions && !game.lists) continue;
  fs.writeFileSync(path.join(target, `${id}.json`), print(game));
  count++;
  fields += size;
}
fs.copyFileSync(path.join(source, 'LICENSE'), path.join(target, 'LICENSE'));
if (process.env.REPORT) fs.writeFileSync(process.env.REPORT, JSON.stringify({ report, missing: [...missing].sort((a, b) => b[1] - a[1]) }, null, 1));
console.log(`${count} games with ${fields} settings, ${missing.size} texts without German`);
