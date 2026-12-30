/**
 * Copies the extension into a Calagopus source tree, for development.
 *
 *   node scripts/sync.mjs <panel-folder> [--watch]
 *
 * It is a copy and not a link, because the panel's bundler resolves packages from the real
 * location of a file. Files that were deleted here are deleted there as well.
 */
import fs from 'node:fs';
import path from 'node:path';

const ID = 'dev_skeptic_zeus';
const args = process.argv.slice(2);
const panel = args.find((arg) => !arg.startsWith('--'));
const source = path.resolve(import.meta.dirname, '..', 'extension');

if (!panel || !fs.existsSync(path.join(panel, 'backend-extensions', 'internal-list'))) {
  console.error('usage: node scripts/sync.mjs <panel-folder> [--watch]');
  process.exit(1);
}

const target = path.resolve(panel, 'backend-extensions', ID);
const KEEP = new Set(['node_modules', 'tsconfig.json']);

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

const mirror = (from, to) => {
  fs.mkdirSync(to, { recursive: true });
  const names = new Set(fs.readdirSync(from));
  for (const name of fs.readdirSync(to)) {
    if (!names.has(name) && !KEEP.has(name)) fs.rmSync(path.join(to, name), { recursive: true });
  }
  for (const name of names) {
    if (KEEP.has(name)) continue;
    const a = path.join(from, name);
    const b = path.join(to, name);
    if (fs.statSync(a).isDirectory()) mirror(a, b);
    // Unchanged files keep their time stamp, so cargo and vite do not rebuild them.
    else if (!fs.existsSync(b) || !fs.readFileSync(a).equals(fs.readFileSync(b))) fs.copyFileSync(a, b);
  }
};

/** Migrations are built into the panel from a folder of their own. */
const migrations = path.resolve(panel, 'database', 'extension-migrations', ID);
const sync = () => {
  mirror(source, target);
  mirror(path.join(source, 'migrations'), migrations);
};
sync();
fs.writeFileSync(path.join(target, 'frontend', 'tsconfig.json'), `${JSON.stringify(TSCONFIG, null, 2)}\n`);

const link = path.resolve(panel, 'frontend', 'extensions', ID);
if (!fs.existsSync(link)) fs.symlinkSync(path.join(target, 'frontend'), link, 'junction');

// Extensions use the packages of the panel. This link is also made by the panel's own installer.
const modules = path.resolve(panel, 'backend-extensions', 'node_modules');
if (!fs.existsSync(modules)) fs.symlinkSync(path.resolve(panel, 'frontend', 'node_modules'), modules, 'junction');
console.log(`synced to ${target}`);

if (args.includes('--watch')) {
  let timer;
  fs.watch(source, { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      sync();
      console.log(`synced ${new Date().toLocaleTimeString()}`);
    }, 80);
  });
}
