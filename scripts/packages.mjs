/**
 * The extensions Zeus consists of: every folder in `apps/themes` and `apps/extensions` with an
 * `extension.json`. Each one gets its own files and the parts of `core` it needs, so every single one
 * works without the others.
 *
 * What is in an `extension.json`:
 * - `part` is the name in the installer and the feature in `core/Cargo.toml`.
 * - `id` must never change, the settings are stored under it. The panel wants three parts in it, and
 *   at most 6 letters in the first one.
 * - `name` and `description` are shown in the panel.
 * - `borrows` lists backend modules of other extensions that are built in as well.
 */
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const root = path.resolve(import.meta.dirname, '..');
const core = path.join(root, 'core');
const kinds = ['themes', 'extensions'].map((kind) => path.join(root, 'apps', kind));
/** Everything the extensions are built from. */
export const sources = [core, ...kinds];

const read = (file) => fs.readFileSync(file, 'utf8');
const slashes = (file) => file.replaceAll(path.sep, '/');
const inside = (folder, file) => file.startsWith(folder + path.sep);

export const packages = kinds.flatMap((kind) =>
  fs
    .readdirSync(kind)
    .map((name) => path.join(kind, name))
    .filter((folder) => fs.existsSync(path.join(folder, 'extension.json')))
    .map((folder) => ({ folder, ...JSON.parse(read(path.join(folder, 'extension.json'))) })),
);

function* walk(folder) {
  if (!fs.existsSync(folder)) return;
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) yield* walk(file);
    else yield file;
  }
}

/** Imports and the `url()` of stylesheets, as far as they lead to a file of Zeus. */
const LINKS = /(from |import |import\(|url\()'(\.[^'?]*)/g;

/** `core` uses the texts of the extension it is built into, under this name. */
const TEXTS = path.join(core, 'translations.ts');

/** Every file that is reached from these ones. */
function reachable(start) {
  const found = new Set();
  const queue = [...start];
  while (queue.length > 0) {
    const file = queue.pop();
    if (found.has(file) || file === TEXTS) continue;
    found.add(file);
    if (!/\.(tsx?|css)$/.test(file)) continue;
    for (const [, , target] of read(file).matchAll(LINKS)) queue.push(path.resolve(path.dirname(file), target));
  }
  // Fonts want their license next to them.
  for (const folder of new Set([...found].map((file) => path.dirname(file)))) {
    for (const name of fs.readdirSync(folder)) if (name.endsWith('LICENSE')) found.add(path.join(folder, name));
  }
  return found;
}

// The texts are read without the panel, which `shared` belongs to.
const SHARED = 'export const defineEnglishItem = () => null; export const defineTranslations = (texts) => texts;';
registerHooks({
  resolve: (name, context, next) =>
    name === 'shared'
      ? { url: `data:text/javascript,${encodeURIComponent(SHARED)}`, shortCircuit: true }
      : next(name, context),
});

/** The texts of another language that belong to these English ones. */
function translate(english, texts, where) {
  return Object.fromEntries(
    Object.entries(english).map(([key, value]) => {
      const text = texts?.[key];
      if (text === undefined) throw new Error(`${where}.${key} is not translated`);
      return [key, value && typeof value === 'object' ? translate(value, text, `${where}.${key}`) : text];
    }),
  );
}

/** All files of an extension, with the paths the panel wants them to have. */
export async function filesOf({ folder, part, id, name, description, borrows = [] }) {
  const files = new Map();
  const write = (file, text) => files.set(file, Buffer.from(text));
  const web = path.join(folder, 'frontend');

  const panel = read(path.join(core, 'Metadata.toml')).trim();
  write('Metadata.toml', `package_name = "${id.replaceAll('_', '.')}"\nname = "${name}"\n${panel}\n`);
  write(
    'Cargo.toml',
    read(path.join(core, 'Cargo.toml'))
      .replace(/^#.*\n/gm, '')
      .replace(/^name = .*/m, `name = "${id}"`)
      .replace(/^description = .*/m, `description = "${description}"`)
      .replace(/^default = .*/m, `default = ["${part}"]`),
  );

  const copy = (from, to) => {
    for (const file of walk(from)) {
      files.set(slashes(path.join(to, path.relative(from, file))), fs.readFileSync(file));
    }
  };
  copy(path.join(core, 'backend'), 'src');
  copy(path.join(folder, 'backend'), 'src/modules');
  for (const module of borrows) copy(path.join(root, module), `src/modules/${path.basename(module)}`);
  if (files.has('src/modules/olympia/mod.rs')) write('build.rs', read(path.join(core, 'build.rs')));
  copy(path.join(folder, 'migrations'), 'migrations');

  // In the panel, `core` is a folder of the extension.
  const target = (file) => {
    if (file === TEXTS) return 'frontend/src/translations.ts';
    if (inside(web, file)) return `frontend/src/${slashes(path.relative(web, file))}`;
    if (inside(path.join(core, 'frontend'), file)) return `frontend/src/${slashes(path.relative(core, file)).replace('frontend', 'core')}`;
    throw new Error(`${name} uses ${file}, which is neither its own nor in core/frontend`);
  };
  const link = (from, to) => {
    const relative = path.posix.relative(path.posix.dirname(target(from)), target(to));
    return relative.startsWith('.') ? relative : `./${relative}`;
  };
  // Each extension has its own copy of `core/ui`. With names of their own, the copy that is loaded
  // last does not win over the stylesheets of the others. Custom CSS knows the names of the theme.
  const scope = (text) => (part === 'theme' ? text : text.replace(/\bzx\b/g, `zx${part}`));

  const texts = path.join(web, 'translations.ts');
  const start = ['index.ts', 'translations.ts', 'overrides.ts', 'app.css'].map((file) => path.join(web, file));
  for (const file of reachable(start.filter((file) => fs.existsSync(file)))) {
    if (!/\.(tsx?|css)$/.test(file)) {
      files.set(target(file), fs.readFileSync(file));
      continue;
    }
    const text = read(file).replace(
      LINKS,
      (_, before, to) => `${before}'${link(file, path.resolve(path.dirname(file), to))}`,
    );
    write(target(file), scope(text));
  }
  write('frontend/package.json', read(path.join(core, 'package.json')));

  const { default: english } = await import(pathToFileURL(texts));
  for (const file of fs.readdirSync(path.join(core, 'translations'))) {
    const language = path.parse(file).name;
    const own = JSON.parse(read(path.join(folder, 'translations', file)));
    const common = JSON.parse(read(path.join(core, 'translations', file)));
    const all = { items: own.items, translations: { ...own.translations, ...common.translations } };
    write(
      `frontend/public/translations/${language}/${id.replaceAll('_', '.')}.json`,
      `${JSON.stringify(translate(english, all, language), null, 2)}\n`,
    );
  }

  return new Map([...files].sort(([a], [b]) => (a < b ? -1 : 1)));
}
