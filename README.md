<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/logo-dark.png">
    <img src="docs/images/logo-light.png" alt="Zeus" width="520">
  </picture>
</h1>

Zeus is a set of extensions for the [Calagopus Panel](https://github.com/calagopus/panel). Each one works on its
own, so only what you install is part of your panel. Try them in the
[live demo](https://zeus.skeptic-systems.de/demo).

| Extension | What it does | File |
| --- | --- | --- |
| **Zeus Ember** | A dark theme with a pixel island for every game. Admins set the default, users can make it their own. Users without a picture get their Gravatar. | `zeus_skeptic_ember.c7s.zip` |
| **Zeus AI** | Codex manages servers right from the panel, with a ChatGPT subscription instead of an API key. | `zeus_skeptic_aichat.c7s.zip` |
| **Zeus Games** | Players, settings, whitelists and wipes for 285 games, plus one-click mods for Minecraft, ARK, Rust, Valheim and Satisfactory. One button under **Schedules** creates a backup every 3 hours, and two restarts a day for Minecraft, with a warning in the chat of the game. | `zeus_skeptic_games.c7s.zip` |
| **Zeus Hypnos** | Stops servers after 2 weeks without players and suspends them after 3, with their limits lowered to what they use. Admins choose the times. | `zeus_skeptic_hypnos.c7s.zip` |
| **Zeus Roles** | Every new user starts with the role you choose under **Admin > Roles**. | `zeus_skeptic_roles.c7s.zip` |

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

## Good to know

- The AI runs **as root on the host**. In Yolo mode everyone who may use the chat controls the host. In
  Permission mode users only reach the panel, with their own rights.
- Connect the AI under **Admin > AI > Connection**.
- Searching mods for ARK: Survival Ascended needs a free CurseForge key (**Admin > Games**).
- Hypnos asks the game who is playing. If a game does not tell, its network traffic decides, and in doubt a server
  keeps running. Bots and other servers that are not games are never touched. Exempt servers under **Admin > Hypnos**.
- The default schedules are ordinary schedules, so everything about them can be changed. They keep 5 backups and raise
  the backup limit of a server if it is too low. Admins turn that off under **Admin > Games**.
- 95 games take the warnings from their console. 13 more, such as DayZ, Squad and V Rising, only over RCON, whose port
  has to be an allocation of the server. Games like Valheim, Satisfactory and Enshrouded cannot be written to.
- If custom CSS broke the panel, open it with `?zeus-safe` at the end of the address.

## Screenshots

![Dashboard](docs/images/dashboard.png)
![Console](docs/images/console.png)
![Mods](docs/images/mods.png)

## Development

```sh
node scripts/sync.mjs <panel-folder> --watch   # copy the extensions into a clone of the panel
node scripts/pack.mjs                          # build all archives in dist/
```

A higher version in `extension/Cargo.toml` on `main` becomes a release. How to add themes, features and
games is in [docs/development.md](docs/development.md).

## License

[MIT](LICENSE), like the Calagopus Panel. Fonts, icons and game data of others are credited in
[THIRD_PARTY.md](THIRD_PARTY.md).
