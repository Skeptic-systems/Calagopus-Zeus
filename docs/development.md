# Development

All extensions are built from the one source in `extension/`. `scripts/packages.mjs` lists them and picks the files
each one gets, so none of them contains code of another.

```
install.sh                  installer and updater
extension/
  src/                      Rust
    lib.rs, settings.rs       wire up the modules of the extension, chosen by a feature in Cargo.toml
    modules/<id>/             API of one module
    modules/ai/host/          the AI service on the host (Python, no packages)
    modules/olympia/games/    one JSON file for each game
  migrations/<part>/        tables in the database of the panel
  frontend/translations/    German texts, packing fails if one is missing
  frontend/src/             React
    entries/<part>.ts         the start of each extension
    translations/<part>.ts    its English texts
    core/                     look, theme registry, slots, shared controls
    scenes/                   islands and pictures
    modules/<id>/             one feature
    themes/<id>/              one theme
scripts/
  packages.mjs              the list of extensions
  sync.mjs, pack.mjs        copy into a panel, build the archives
  games/                    builds the game data from the AMP templates
```

Clone the panel, install its packages and run `node scripts/sync.mjs <panel-folder> --watch`, with
`--parts theme,ai` for only some of them. Run `panel-rs extensions resync` once after the list changed. Then use the
commands of the panel there, for example `cargo test -p zeus_skeptic_aichat`, `pnpm lint` and `pnpm build`.

`src/index.ts` and `src/translations.ts` are written for each extension, so they are missing here.

Extensions of Zeus must not need each other. What they share when several are installed, such as links in the
navigation, goes through `core/shared.ts`.

## Add a theme

Create `themes/<id>/index.ts` that exports a `ZeusTheme` (see `core/types.ts`) and list it in
`themes/index.ts`. A theme can fill slots with its own components, an empty slot shows the panel's version.
Nest its stylesheet in `:root[data-theme-variant='zeus-<id>']`, and never rename an id, it is stored in
settings.

Another extension can bring a theme too: answer the call `zeus_themes` in `processCall`.

## Add a feature

Create `modules/<id>/` with a `ZeusModule`. Then either add it to the entry of an extension, or make it one of its
own: a new part in `scripts/packages.mjs`, `install.sh` and the features of `Cargo.toml`, with files in `entries/`
and `translations/`. The `id` in the list becomes the package name and must never change, settings are stored under it.

If it needs an API, add `src/modules/<id>/` to `src/modules/mod.rs`, `src/settings.rs` and `src/lib.rs`. For a table
add `migrations/<part>/<date>_<name>/` with an `up.sql` and a `down.sql`. Modules must not use CSS classes of a theme.

## Add a game

Add `src/modules/olympia/games/<id>.json`. `minecraft-java.json` is a full example, `games.rs` explains the
fields and the tests check every file. How to write to its players is the action `say`, or `chat` if
that needs more than a console command. Do not edit `games/imported/`. Change `scripts/games/` instead and run
`node scripts/games/import.mjs <folder with AMPTemplates>`.

## Add an island

Add a `scene(...)` with the names of its eggs to a file in `scenes/library/`.

## Website

`website/` is https://zeus.skeptic-systems.de, made with Next.js. The islands come straight from
`extension/frontend/src/scenes`, so new ones show up there on their own.

The demo below `/demo` is the real panel with the real extensions. Only the server behind it is made up:
`website/demo/src` answers every request inside of the browser, and starts from `website/demo/data/panel.json`, the
recorded answers of a panel that was filled with invented servers. A new address of an extension therefore needs an
answer in `website/demo/src/zeus.ts`. Pages that do not matter for Zeus are left out, the lists are in
`website/demo/build.mjs`. The image builds the demo by itself. To see it with `pnpm dev`, build it once
from a panel tree with installed packages, as described above:

```sh
node scripts/sync.mjs ../panel && node website/demo/build.mjs ../panel
cd website && pnpm install && pnpm dev                     # http://localhost:3000
docker build -f website/Dockerfile -t zeus-website .       # from the root of the repository
```
