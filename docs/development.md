# Development

Every theme and every extension has a folder of its own in `apps/`, named after it. `scripts/packages.mjs` finds
them by their `extension.json`, adds the parts of `core/` they need and gives the files the paths the panel wants.

```
apps/
  themes/ember/             Zeus Ember
  extensions/ai/            Zeus AI
  extensions/games/         Zeus Games
  extensions/hypnos/        Zeus Hypnos
  extensions/roles/         Zeus Roles
  website/                  https://zeus.skeptic-systems.de
core/                       what all extensions share
  backend/                  wires up the modules of an extension, looks for updates
  frontend/                 start of an extension, shared controls
  Cargo.toml                version and features
scripts/
  packages.mjs              puts the extensions together
  sync.mjs, pack.mjs        copy into a panel, build the archives
  games/                    builds the game data from the AMP templates
install.sh                  installer and updater
```

The folders of a theme or an extension look alike:

```
extension.json              id, name and description, explained in scripts/packages.mjs
backend/<module>/           Rust, the API of one module
frontend/index.ts           the start, next to one folder for each module
frontend/translations.ts    English texts
translations/de.json        German texts, packing fails if one is missing
migrations/                 tables in the database of the panel
```

Clone the panel, install its packages and run `node scripts/sync.mjs <panel-folder> --watch`, with
`--parts theme,ai` for only some of them. Run `panel-rs extensions resync` once after the list changed. Then use the
commands of the panel there, for example `cargo test -p zeus_skeptic_aichat`, `pnpm lint` and `pnpm build`.

`core/translations.ts` does not exist. In a finished extension the texts of that extension are in its place.

Extensions of Zeus must not need each other. What they share when several are installed, such as links in the
navigation, goes through `core/frontend/shared.ts`.

## Add an extension

Create `apps/extensions/<name>/` with the files from above, `apps/extensions/roles` is the smallest example. Its part
also has to be in `install.sh` and in the features of `core/Cargo.toml`. The `id` becomes the package name and must
never change, settings are stored under it.

If it needs an API, add its module to `core/backend/modules/mod.rs`, `core/backend/settings.rs` and
`core/backend/lib.rs`. A table is a folder `migrations/<date>_<name>/` with an `up.sql` and a `down.sql`. Extensions
must not use CSS classes of a theme.

## Add a theme

Create `apps/themes/<name>/` like an extension. It needs Zeus Ember next to it, which shows all themes and lets people
choose one: answer the call `zeus_themes` in `processCall` with a `ZeusTheme`, described in
`apps/themes/ember/frontend/lib/types.ts`. A theme can fill slots with its own components, an empty slot shows the
panel's version. Nest its stylesheet in `:root[data-theme-variant='zeus-<id>']`, and never rename an id, it is stored
in settings.

## Add a game

Add `apps/extensions/games/backend/olympia/games/<id>.json`. `minecraft-java.json` is a full example, `games.rs`
explains the fields and the tests check every file. How to write to its players is the action `say`, or `chat` if
that needs more than a console command. Do not edit `games/imported/`. Change `scripts/games/` instead and run
`node scripts/games/import.mjs <folder with AMPTemplates>`.

## Add an island

Add a `scene(...)` with the names of its eggs to a file in `apps/themes/ember/frontend/scenes/library/`.

## Website

`apps/website/` is https://zeus.skeptic-systems.de, made with Next.js. The islands come straight from
`apps/themes/ember/frontend/scenes`, so new ones show up there on their own.

The demo below `/demo` is the real panel with the real extensions. Only the server behind it is made up:
`apps/website/demo/src` answers every request inside of the browser, and starts from
`apps/website/demo/data/panel.json`, the recorded answers of a panel that was filled with invented servers. A new
address of an extension therefore needs an answer in `apps/website/demo/src/zeus.ts`. Pages that do not matter for
Zeus are left out, the lists are in `apps/website/demo/build.mjs`. The image builds the demo by itself. To see it with
`pnpm dev`, build it once from a panel tree with installed packages, as described above:

```sh
node scripts/sync.mjs ../panel && node apps/website/demo/build.mjs ../panel
cd apps/website && pnpm install && pnpm dev                     # http://localhost:3000
docker build -f apps/website/Dockerfile -t zeus-website .       # from the root of the repository
```
