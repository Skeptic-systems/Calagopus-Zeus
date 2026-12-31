<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.png">
    <img src="docs/images/logo-light.png" alt="Zeus" width="520">
  </picture>
</h1>

Zeus is a set of extensions for the [Calagopus Panel](https://github.com/calagopus/panel). Each one works on its
own, so only what you install is part of your panel. Try them in the
[live demo](https://zeus.skeptic-systems.de/demo).

## Install

On Ubuntu or Debian, on the host of the panel:

```sh
curl -fsSL https://raw.githubusercontent.com/Skeptic-systems/Calagopus-Zeus/main/install.sh | sudo bash
```

The installer finds the panel, with or without Docker, and asks what to install. Run it again to change
your choice. To remove Zeus, put `-s -- --remove` at the end.

## Updates

New versions show up in the panel under **Admin > Updates**. One click updates all extensions of Zeus you have.

The extensions got new names after 0.3, and until 0.2 Zeus was a single one. Run the installer once to switch: it
replaces the old ones and keeps all settings. If you do it by hand, remove the old ones before you upload the new files.

## Development

```sh
node scripts/sync.mjs <panel-folder> --watch   # copy the extensions into a clone of the panel
node scripts/pack.mjs                          # build all archives in dist/
```

A higher version in `core/Cargo.toml` on `main` becomes a release. How to add themes, features and
games is in [docs/development.md](docs/development.md).

## Screenshots

<table>
  <tr>
    <td width="50%" align="center"><img src="docs/images/dashboard.png" alt="Dashboard"><br><b>Dashboard</b>: all servers, each with the island of its game</td>
    <td width="50%" align="center"><img src="docs/images/console.png" alt="Console"><br><b>Console</b>: live output, load and players in the color of the game</td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/images/mods.png" alt="Mods"><br><b>Mods</b>: find, install and remove mods and plugins</td>
    <td width="50%" align="center"><img src="docs/images/ai.png" alt="AI"><br><b>AI</b>: a chat that knows the server and can fix it</td>
  </tr>
  <tr>
    <td width="50%" align="center"><img src="docs/images/appearance.png" alt="Appearance"><br><b>Appearance</b>: theme, colors and pictures with a live preview</td>
    <td width="50%" align="center"><img src="docs/images/hypnos.png" alt="Hypnos"><br><b>Hypnos</b>: stops and suspends servers nobody plays on</td>
  </tr>
</table>

## License

[MIT](LICENSE). Fonts, icons and game data of others are credited in
[THIRD_PARTY.md](THIRD_PARTY.md).
