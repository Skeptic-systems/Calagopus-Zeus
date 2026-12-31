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

With the `heavy` image you can also download single files from the
[latest release](https://github.com/Skeptic-systems/Calagopus-Zeus/releases/latest) and upload them under
**Admin > Extensions**. Only Zeus AI needs the installer, because it sets up a service on the host.

| | Docker | Without Docker |
| --- | --- | --- |
| How it works | Uses the `heavy` image, and switches to it if you agree | Builds the panel with Zeus in `/opt/zeus` |
| Free disk space | 10 GB | 15 GB |

Zeus needs panel 1.3.0. Until that is released, the installer offers the nightly version.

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

|  |  |
| :---: | :---: |
| ![Dashboard](docs/images/dashboard.png)<br>**Dashboard**: all servers, each with the island of its game | ![Console](docs/images/console.png)<br>**Console**: live output, load and players in the color of the game |
| ![Mods](docs/images/mods.png)<br>**Mods**: find, install and remove mods and plugins | ![AI](docs/images/ai.png)<br>**AI**: a chat that knows the server and can fix it |
| ![Appearance](docs/images/appearance.png)<br>**Appearance**: theme, colors and pictures with a live preview | ![Hypnos](docs/images/hypnos.png)<br>**Hypnos**: stops and suspends servers nobody plays on |

## License

[MIT](LICENSE). Fonts, icons and game data of others are credited in
[THIRD_PARTY.md](THIRD_PARTY.md).
