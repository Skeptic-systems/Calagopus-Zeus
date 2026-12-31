/**
 * Copies the extensions into a Calagopus source tree, for development.
 *
 *   node scripts/sync.mjs <panel-folder> [--parts theme,ai] [--watch]
 *
 * It is a copy and not a link, because the panel's bundler resolves packages from the real
 * location of a file. Files that were deleted here are deleted there as well.
 */
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { filesOf, packages, sources } from './packages.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { parts: { type: 'string' }, watch: { type: 'boolean' } },
});
const [panel] = positionals;
const parts = values.parts?.split(',');

if (!panel || !fs.existsSync(path.join(panel, 'backend-extensions', 'internal-list'))) {
  console.error('usage: node scripts/sync.mjs <panel-folder> [--parts theme,ai] [--watch]');
  process.exit(1);
}

/** The panel writes the same file when it installs an extension. Without it `@/` is not resolved. */
const TSCONFIG = {
  compilerOptions: {
    jsx: 'react-jsx',
    moduleResolution: 'bundler',
    module: 'esnext',
    target: 'esnext',
    allowImportingTsExtensions: true,
    noEmit: true,
    paths: { '@/*': ['../../../frontend/src/*'] },
    types: ['../../../frontend/src/vite-env.d.ts'],
  },
  include: ['src'],
};

const KEEP = new Set(['node_modules', 'tsconfig.json']);

const mirror = (files, to) => {
  const clean = (folder, prefix) => {
    for (const entry of fs.existsSync(folder) ? fs.readdirSync(folder, { withFileTypes: true }) : []) {
      if (KEEP.has(entry.name)) continue;
      const name = prefix + entry.name;
      const file = path.join(folder, entry.name);
      if (entry.isDirectory() && [...files.keys()].some((other) => other.startsWith(`${name}/`)))
        clean(file, `${name}/`);
      else if (!files.has(name)) fs.rmSync(file, { recursive: true });
    }
  };
  clean(to, '');
  for (const [name, content] of files) {
    const file = path.join(to, name);
    // Unchanged files keep their time stamp, so cargo and vite do not rebuild them.
    if (fs.existsSync(file) && fs.readFileSync(file).equals(content)) continue;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
};

const sync = async () => {
  for (const extension of packages) {
    const target = path.resolve(panel, 'backend-extensions', extension.id);
    // Migrations are built into the panel from a folder of their own.
    const migrations = path.resolve(panel, 'database', 'extension-migrations', extension.id);
    const link = path.resolve(panel, 'frontend', 'extensions', extension.id);
    if (parts && !parts.includes(extension.part)) {
      for (const folder of [link, target, migrations]) fs.rmSync(folder, { recursive: true, force: true });
      continue;
    }

    const files = await filesOf(extension);
    mirror(files, target);
    mirror(
      new Map(
        [...files]
          .filter(([name]) => name.startsWith('migrations/'))
          .map(([name, content]) => [name.slice(11), content]),
      ),
      migrations,
    );
    fs.writeFileSync(path.join(target, 'frontend', 'tsconfig.json'), `${JSON.stringify(TSCONFIG, null, 2)}\n`);
    if (!fs.existsSync(link)) fs.symlinkSync(path.join(target, 'frontend'), link, 'junction');
    console.log(`synced to ${target}`);
  }
};
await sync();

// Extensions use the packages of the panel. This link is also made by the panel's own installer.
const modules = path.resolve(panel, 'backend-extensions', 'node_modules');
if (!fs.existsSync(modules)) fs.symlinkSync(path.resolve(panel, 'frontend', 'node_modules'), modules, 'junction');

if (values.watch) {
  let timer;
  for (const source of sources) {
    fs.watch(source, { recursive: true }, () => {
      clearTimeout(timer);
      timer = setTimeout(() => sync().catch((err) => console.error(err.message)), 80);
    });
  }
}
