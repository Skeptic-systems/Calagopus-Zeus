/**
 * The extensions Zeus consists of. All of them are built from `extension/`, and each one only gets
 * the files it needs, so every single one works without the others.
 */
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const root = path.resolve(import.meta.dirname, '..');
export const source = path.join(root, 'extension');
const web = path.join(source, 'frontend');
/** Everything imports its texts from here. The file is written for each extension, see below. */
const translations = path.join(web, 'src/translations.ts');

/**
 * - `part` is the feature in Cargo.toml, the name in the installer, and the name of the files in
 *   `frontend/src/entries`, `frontend/src/translations` and the folder in `migrations`.
 * - `id` must never change, the settings are stored under it. The panel wants three parts in it, and
 *   at most 6 letters in the first one.
 */
export const packages = [
  {
    part: 'theme',
    id: 'zeus_skeptic_ember',
    name: 'Zeus Ember',
    description: 'A dark theme with a pixel island for every game.',
    modules: ['appearance', 'avatars'],
    web: ['overrides.ts', 'app.css'],
  },
  {
    part: 'ai',
    id: 'zeus_skeptic_aichat',
    name: 'Zeus AI',
    description: 'A chat in which Codex manages your servers.',
    modules: ['ai'],
  },
  {
    part: 'games',
    id: 'zeus_skeptic_games',
    name: 'Zeus Games',
    description: 'Players, settings, mods, restarts and backups for 285 games.',
    modules: ['olympia', 'schedules'],
  },
  {
    part: 'sleep',
    id: 'zeus_skeptic_hypnos',
    name: 'Zeus Hypnos',
    description: 'Stops and suspends servers nobody plays on.',
    modules: ['hypnos', 'olympia'],
  },
  {
    part: 'roles',
    id: 'zeus_skeptic_roles',
    name: 'Zeus Roles',
    description: 'A default role for new users.',
    modules: ['roles'],
  },
];

const read = (file) => fs.readFileSync(file, 'utf8');
const slashes = (file) => file.replaceAll(path.sep, '/');

function* walk(folder) {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) yield* walk(file);
    else yield file;
  }
}

/** Every file that is reached from these ones, over imports and the `url()` of stylesheets. */
function reachable(start) {
  const found = new Set();
  const queue = [...start];
  while (queue.length > 0) {
    const file = queue.pop();
    if (found.has(file) || file === translations) continue;
    found.add(file);
    if (!/\.(tsx?|css)$/.test(file)) continue;
    for (const [, , target] of read(file).matchAll(/(from |import |import\(|url\()'(\.[^'?]*)/g)) {
      queue.push(path.resolve(path.dirname(file), target));
    }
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

/** All files of an extension, with their paths as in the folder `extension`. */
export async function filesOf({ part, id, name, description, modules, web: extra = [] }) {
  const files = new Map();
  const add = (file, change = (text) => text) => {
    const isText = /\.(tsx?|css)$/.test(file);
    files.set(slashes(path.relative(source, file)), isText ? Buffer.from(change(read(file))) : fs.readFileSync(file));
  };
  const write = (file, text) => files.set(file, Buffer.from(text));

  const panel = read(path.join(source, 'Metadata.toml')).trim();
  write('Metadata.toml', `package_name = "${id.replaceAll('_', '.')}"\nname = "${name}"\n${panel}\n`);
  write(
    'Cargo.toml',
    read(path.join(source, 'Cargo.toml'))
      .replace(/^#.*\n/gm, '')
      .replace(/^name = .*/m, `name = "${id}"`)
      .replace(/^description = .*/m, `description = "${description}"`)
      .replace(/^default = .*/m, `default = ["${part}"]`),
  );

  for (const name of ['lib.rs', 'settings.rs', 'modules/mod.rs']) add(path.join(source, 'src', name));
  for (const module of [...modules, 'updates'])
    for (const file of walk(path.join(source, 'src/modules', module))) add(file);
  if (modules.includes('olympia')) add(path.join(source, 'build.rs'));
  const migrations = path.join(source, 'migrations', part);
  for (const file of fs.existsSync(migrations) ? walk(migrations) : []) {
    files.set(`migrations/${slashes(path.relative(migrations, file))}`, fs.readFileSync(file));
  }

  // Each extension has its own copy of `core/ui`. With names of their own, the copy that is loaded
  // last does not win over the stylesheets of the others. Custom CSS knows the names of the theme.
  const scope = (text) => (part === 'theme' ? text : text.replace(/\bzx\b/g, `zx${part}`));
  const texts = path.join(web, 'src/translations', `${part}.ts`);
  const start = [
    path.join(web, 'src/entries', `${part}.ts`),
    texts,
    ...extra.map((file) => path.join(web, 'src', file)),
  ];
  for (const file of reachable(start)) add(file, scope);
  add(path.join(web, 'package.json'));
  // The panel only accepts an archive with the words `export default` in this file.
  write('frontend/src/index.ts', `import extension from './entries/${part}.ts';\n\nexport default extension;\n`);
  write('frontend/src/translations.ts', `export { default } from './translations/${part}.ts';\n`);

  const { default: english } = await import(pathToFileURL(texts));
  for (const file of fs.readdirSync(path.join(web, 'translations'))) {
    const language = path.parse(file).name;
    const all = JSON.parse(read(path.join(web, 'translations', file)));
    const own = translate(english, all, language);
    write(
      `frontend/public/translations/${language}/${id.replaceAll('_', '.')}.json`,
      `${JSON.stringify(own, null, 2)}\n`,
    );
  }

  return new Map([...files].sort(([a], [b]) => (a < b ? -1 : 1)));
}
