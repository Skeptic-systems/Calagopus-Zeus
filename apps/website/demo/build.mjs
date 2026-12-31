/**
 * Builds the live demo: the real panel with the real extensions, and a server that only exists in
 * the browser of the visitor.
 *
 *   node apps/website/demo/build.mjs <panel-folder>
 *
 * The folder is a Calagopus source tree with installed packages, and `scripts/sync.mjs` has to be
 * run for it before. The result is in apps/website/public/demo.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const here = import.meta.dirname;
const out = path.join(here, '..', 'public', 'demo');
const frontend = process.argv[2] && path.resolve(process.argv[2], 'frontend');
if (!frontend || !fs.existsSync(path.join(frontend, 'vite.config.ts'))) {
  console.error('usage: node apps/website/demo/build.mjs <panel-folder>');
  process.exit(1);
}

const packages = createRequire(path.join(frontend, 'package.json'));
const { build, loadConfigFromFile, mergeConfig } = await import(
  pathToFileURL(path.join(frontend, 'node_modules', 'vite', 'dist', 'node', 'index.js')).href
);
// Packages are found from the panel, as the demo has none of its own.
const folderOf = (name) => {
  const file = packages.resolve(name).replaceAll('\\', '/');
  return file.slice(0, file.lastIndexOf(`/node_modules/${name}/`) + `/node_modules/${name}`.length);
};
process.chdir(frontend);
process.env.NODE_ENV = 'production';

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(frontend, 'dist', 'translations'), { recursive: true });

const boot = await build({
  configFile: false,
  root: here,
  logLevel: 'warn',
  publicDir: false,
  resolve: { alias: { '@msgpack/msgpack': folderOf('@msgpack/msgpack') } },
  build: {
    write: false,
    target: 'es2022',
    lib: { entry: path.join(here, 'src', 'boot.ts'), formats: ['iife'], name: 'demo' },
  },
});
const { code } = (Array.isArray(boot) ? boot[0] : boot).output[0];

/** The demo shows what matters. All other pages of the panel are left out of its menus. */
const PAGES = {
  adminRoutes: ['/*', '/settings/*', '/extensions', '/nodes/*', '/servers/*', '/users/*', '/roles/*'],
  serverRoutes: ['/', '/console/popout', '/console/history', '/files', '/files/trash', '/files/:action', '/schedules', '/schedules/:id', '/subusers', '/backups', '/startup', '/settings'],
  accountRoutes: ['/', '/activity'],
};
const HIDDEN_TABS =
  /\/(metadata|storage|mail|mail-templates|captcha|webauthn|activity|ratelimits|api-docs|updates|health|configuration|logs|mounts|devices|database-hosts|database-agent-hosts|databases|transfers|tunnel|variables|management|teams|oauth-links|backups\/system)$/;

const shorten = {
  name: 'demo-pages',
  enforce: 'pre',
  transform(source, id) {
    const file = path.basename(id.split('?')[0]).replace(/\.tsx?$/, '');
    let changed = source;
    if (PAGES[file]) {
      changed = source.replace(
        'export default routes;',
        `export default routes.filter(({ path }) => ${JSON.stringify(PAGES[file])}.includes(path));`,
      );
    } else if (id.split('?')[0].endsWith('/src/elements/navigation/SubNavigation.tsx')) {
      changed = source.replace(
        'if (canAccess && !item.hidden)',
        () => `if (canAccess && !item.hidden && !${HIDDEN_TABS}.test(item.path ?? item.link ?? ''))`,
      );
    } else return;
    if (changed === source) throw new Error(`the panel has changed, ${file} cannot be shortened`);
    return { code: changed, map: null };
  },
};

/** Addresses that are written into the code of the panel and would leave the demo. */
const addresses = {
  name: 'demo-addresses',
  enforce: 'pre',
  transform(source, id) {
    if (id.includes('node_modules') || !/\.tsx?$/.test(id.split('?')[0])) return;
    const changed = source
      .replaceAll('`/flags/', '`/demo/flags/')
      .replaceAll("'/icon.svg'", "'/demo/icon.svg'")
      .replace('=> `${path}?${PARAM}`', '=> `/demo${path}?${PARAM}`');
    return changed === source ? undefined : { code: changed, map: null };
  },
};

const { config } = await loadConfigFromFile({ command: 'build', mode: 'production' }, path.join(frontend, 'vite.config.ts'));
// They read the code as it was written, so they come before the compiler of the panel.
config.plugins.unshift(shorten, addresses);
await build(
  mergeConfig(config, {
    configFile: false,
    root: frontend,
    base: '/demo/',
    logLevel: 'warn',
    resolve: {
      alias: [
        { find: /^history$/, replacement: path.join(here, 'src', 'history.ts') },
        { find: /^history-original$/, replacement: folderOf('history') },
      ],
    },
    build: { outDir: out, emptyOutDir: true, reportCompressedSize: false },
  }),
);

// The panel always merges its translations into its own `dist`.
fs.cpSync(path.join(frontend, 'dist', 'translations'), path.join(out, 'translations'), { recursive: true });

fs.copyFileSync(path.join(frontend, '..', 'LICENSE'), path.join(out, 'LICENSE'));

const save = (name, extension, content) => {
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 10);
  const file = `assets/${name}.${hash}.${extension}`;
  fs.writeFileSync(path.join(out, file), content);
  return `/demo/${file}`;
};
const data = fs.readFileSync(path.join(here, 'data', 'panel.json'));
const { appearance } = JSON.parse(fs.readFileSync(path.join(here, 'data', 'appearance.json'), 'utf8'));
const variables = JSON.stringify({ 'zeus.skeptic.ember': { appearance } });

const values = {
  'settings.app.language': 'en',
  'settings.app.name': 'Zeus, live demo',
  'settings.app.url': 'https://zeus.skeptic-systems.de/demo',
  'metadata.description': 'The Calagopus panel with every Zeus extension, to click through.',
  'metadata.theme_color': '#000000',
  'metadata.apple_title': 'Zeus',
  'metadata.apple_touch_icon': '/demo/apple-touch-icon.png',
  'metadata.robots': 'noindex',
  'metadata.og_image': 'https://zeus.skeptic-systems.de/opengraph-image.png',
  'metadata.twitter_card': 'summary_large_image',
  "inactive_extensions|join(',')": '',
};
const file = path.join(out, 'index.html');
const page = fs
  .readFileSync(file, 'utf8')
  .replace(/\{% if metadata\.pwa_enabled %\}.*?\{% endif %\}/s, '')
  .replace(/\{% if "[^"]+" in inactive_extensions %\} disabled\{% endif %\}/g, '')
  .replace(/\{\{\s*(.+?)\s*\}\}/g, (all, name) => values[name] ?? all)
  .replace(/<link rel="preload" href="[^"]*api\/icons"[^>]*>/, '')
  .replace(/(src|href)="\/(?!demo\/|\/)/g, '$1="/demo/')
  .replace(
    '<meta charset="UTF-8"/>',
    `<meta charset="UTF-8"/>
    <meta name="demo-data" content="${save('panel', 'json', data)}"/>
    <script type="application/json" id="extension-variables">${variables.replaceAll('<', '\\u003c')}</script>
    <link rel="stylesheet" href="${save('demo', 'css', fs.readFileSync(path.join(here, 'src', 'demo.css')))}"/>
    <script src="${save('boot', 'js', code)}"></script>`,
  );
if (/\{[{%]/.test(page)) throw new Error('a part of index.html was not filled in');
fs.writeFileSync(file, page);
console.log(`The demo is in ${out}`);
