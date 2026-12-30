# Development

```
install.sh                  installer and updater
extension/
  src/                      Rust
    parts.rs                  which parts were chosen in the installer
    settings.rs               settings of all modules
    modules/<id>/             API of one module
    modules/ai/host/          the AI service on the host (Python, no packages)
    modules/olympia/games/    one JSON file for each game
  migrations/               tables in the database of the panel
  frontend/src/             React
    core/                     look, theme registry, slots, shared controls
    scenes/                   islands and pictures
    modules/<id>/             one feature
    themes/<id>/              one theme
scripts/
  sync.mjs, pack.mjs        copy into a panel, build the archive
  games/                    builds the game data from the AMP templates
```

Clone the panel, install its packages and run `node scripts/sync.mjs <panel-folder> --watch`. Then use the
commands of the panel there, for example `cargo test -p dev_skeptic_zeus`, `pnpm lint` and `pnpm build`.

## Add a theme

Create `themes/<id>/index.ts` that exports a `ZeusTheme` (see `core/types.ts`) and list it in
`themes/index.ts`. A theme can fill slots with its own components, an empty slot shows the panel's version.
Nest its stylesheet in `:root[data-theme-variant='zeus-<id>']`, and never rename an id, it is stored in
settings.

Another extension can bring a theme too: answer the call `zeus_themes` in `processCall`.

## Add a feature

Create `modules/<id>/` with a `ZeusModule` and list it in `modules/index.ts`. If it needs an API, add
`src/modules/<id>/` to `src/modules/mod.rs` and `src/lib.rs`. For a table add `migrations/<date>_<name>/` with an
`up.sql` and a `down.sql`. Modules must not use CSS classes of a theme.

## Add a game

Add `src/modules/olympia/games/<id>.json`. `minecraft-java.json` is a full example, `games.rs` explains the
fields and the tests check every file. Do not edit `games/imported/`. Change `scripts/games/` instead and run
`node scripts/games/import.mjs <folder with AMPTemplates>`.

## Add an island

Add a `scene(...)` with the names of its eggs to a file in `scenes/library/`.
