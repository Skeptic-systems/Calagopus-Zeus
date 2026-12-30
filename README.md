<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.png">
    <img src="docs/images/logo-light.png" alt="Zeus" width="520">
  </picture>
</h1>

Zeus extends the [Calagopus Panel](https://github.com/calagopus/panel). Pick what you need:

- **Ember theme**: a dark look with a pixel island for every game. Admins set the default, users can make it their own.
  Users without a picture get their Gravatar.
- **AI chat**: Codex manages servers right from the panel, with a ChatGPT subscription instead of an API key.
- **Game support**: players, settings, whitelists and wipes for 285 games, plus one-click mods for Minecraft, ARK, Rust, Valheim and Satisfactory.
- **Auto sleep (Hypnos)**: stops servers after 2 weeks without players and suspends them after 3, with their limits
  lowered to what they use. Admins choose the times.
- **Default role**: every new user starts with the role you choose under **Admin > Roles**.

## Install

On Ubuntu or Debian, on the host of the panel:

```sh
curl -fsSL https://raw.githubusercontent.com/Skeptic-systems/Calagopus-Zeus/main/install.sh | sudo bash
```

The installer finds the panel, with or without Docker, and asks what to install. Run it again to change
your choice. To remove Zeus, put `-s -- --remove` at the end.

| | Docker | Without Docker |
| --- | --- | --- |
| How it works | Uses the `heavy` image, and switches to it if you agree | Builds the panel with Zeus in `/opt/zeus` |
| Free disk space | 10 GB | 15 GB |

Zeus needs panel 1.3.0. Until that is released, the installer offers the nightly version.

## Updates

New versions show up in the panel under **Admin > Updates** and are installed there with one click.

## Good to know

- The AI runs **as root on the host**. In Yolo mode everyone who may use the chat controls the host. In
  Permission mode users only reach the panel, with their own rights.
- Connect the AI under **Admin > AI > Connection**.
- Searching mods for ARK: Survival Ascended needs a free CurseForge key (**Admin > Games**).
- Hypnos asks the game who is playing. If a game does not tell, its network traffic decides, and in doubt a server
  keeps running. Bots and other servers that are not games are never touched. Exempt servers under **Admin > Hypnos**.
- If custom CSS broke the panel, open it with `?zeus-safe` at the end of the address.

## Screenshots

![Dashboard](docs/images/dashboard.png)
![Console](docs/images/console.png)
![Mods](docs/images/mods.png)

## Development

```sh
node scripts/sync.mjs <panel-folder> --watch   # copy the extension into a clone of the panel
node scripts/pack.mjs                          # build dist/dev_skeptic_zeus.c7s.zip
```

A higher version in `extension/Cargo.toml` on `main` becomes a release. How to add themes, features and
games is in [docs/development.md](docs/development.md).

## License

[MIT](LICENSE), like the Calagopus Panel. Fonts, icons and game data of others are credited in
[THIRD_PARTY.md](THIRD_PARTY.md).
