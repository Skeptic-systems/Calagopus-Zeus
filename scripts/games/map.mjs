/** What the templates of AMP do not know about a game. See `import.mjs`. */

/** Not games, or written by hand in `apps/extensions/games/backend/olympia/games`. */
export const skip = new Set(
  `bun-app-runner deno-app-runner dotnet-app-runner go-app-runner java-app-runner node python-app-runner
  code-server dokuwiki elasticsearch forgejo garage gitea grafana iw4madmin languagetool loki mariadb meilisearch
  mongodb mosquitto mysql owncast postgresql prometheus rabbitmq red-discordbot redis reposilite rethinkdb rustdesk
  rustfs seaweedfs sinusbot synapse ts3-manager ts3musicbot txadmin uptime-kuma uptime-kuma2 yarr battlebit-api-runner
  clusterio-controller clusterio-host nimbus-proxy nimbus-registry minekube-gate-proxy viaproxy bettercrewlink
  assetto-corsa-server-manager ark-sa-min ark-se-min ark-seminapi counter-strike2-kus-modded garrys-mod64
  palworld-modded longvinter-wine tarkov-fika-4-1 tarkov-fika-new team-fortress2-64 vintage-story dayz-experimental
  tmodloader minetest farming-simulator-19 farming-simulator-22 farming-simulator-25 dota2
  dont-starve-together conan-exiles conan-exiles-enhanced
  geyser ketting levilamina endstone limbo minecraft-bedrock mohist nukkit pocketmine-mp pumpkin waterdogpe
  counter-strike2 teamspeak6 teaspeak counter-strike-xash3d half-life-xash3d space-engineers2-se2online`.split(/\s+/),
);

const sourceActions = {
  kick: 'kick "{player}"',
  say: 'say {text}',
  map: { command: 'changelevel {text}', label: ['Change map', 'Karte wechseln'] },
};
const goldActions = sourceActions;
const quakeActions = { say: 'say {text}', kick: 'kick "{player}"', map: { command: 'map {text}', label: ['Change map', 'Karte wechseln'] } };
const ids = ['One Steam ID per line', 'Eine Steam-ID pro Zeile'];
const list = (id, path, hint = ids) => ({ id, path, hint });

/** What startup variables mean that several eggs of a game share. */
const slots = { label: ['Player slots', 'Spielerplätze'] };
const serverName = { label: ['Name of the server', 'Name des Servers'] };
const joinPassword = { label: ['Password to join', 'Passwort zum Beitreten'], help: ['Empty lets everybody join.', 'Leer kann jeder beitreten.'] };
const adminPassword = { label: ['Admin password', 'Admin-Passwort'] };

const ark = {
  rcon: { talk: 'ark', port: 'RCON_PORT', password: 'ARK_ADMIN_PASSWORD', max: 'MAX_PLAYERS' },
  actions: {
    kick: 'KickPlayer {id}',
    ban: 'BanPlayer {id}',
    say: 'Broadcast {text}',
    save: 'SaveWorld',
    dinos: { command: 'DestroyWildDinos', label: ['Respawn wild creatures', 'Wilde Dinos neu spawnen lassen'], danger: true },
  },
  resets: [
    {
      id: 'world',
      label: ['Wipe', 'Wipe'],
      text: [
        'All characters, tribes, tamed creatures and buildings are deleted, on every map. Settings, mods and lists stay.',
        'Alle Charaktere, Stämme, gezähmten Dinos und Gebäude werden gelöscht, auf jeder Karte. Einstellungen, Mods und Listen bleiben.',
      ],
      folder: 'ShooterGame/Saved/SavedArks',
      files: ['*'],
    },
  ],
  top: `ServerPVE DifficultyOffset XPMultiplier TamingSpeedMultiplier HarvestAmountMultiplier ResourcesRespawnPeriodMultiplier
    ItemStackSizeMultiplier EggHatchSpeedMultiplier BabyMatureSpeedMultiplier MatingIntervalMultiplier BabyCuddleIntervalMultiplier
    BabyImprintAmountMultiplier DayCycleSpeedScale DayTimeSpeedScale NightTimeSpeedScale MaxNumberOfPlayersInTribe ShowMapPlayerLocation
    ServerCrosshair AllowThirdPersonPlayer AllowFlyerCarryPvE`.split(/\s+/),
  help: {
    ServerPVE: ['Players cannot hurt each other or the buildings of others.', 'Spieler können weder sich noch fremde Gebäude verletzen.'],
    serverPVE: ['Players cannot hurt each other or the buildings of others.', 'Spieler können weder sich noch fremde Gebäude verletzen.'],
    DifficultyOffset: ['From 0 to 1. Higher brings stronger wild creatures and better loot.', 'Von 0 bis 1. Höher bringt stärkere wilde Dinos und bessere Beute.'],
    XPMultiplier: ['2 gives twice the experience.', '2 gibt doppelte Erfahrung.'],
    TamingSpeedMultiplier: ['Larger is faster.', 'Größer ist schneller.'],
    HarvestAmountMultiplier: ['2 gives twice as much. High values slow the server down.', '2 gibt doppelt so viel. Hohe Werte bremsen den Server.'],
    ItemStackSizeMultiplier: ['2 makes stacks twice as large.', '2 macht Stapel doppelt so groß.'],
    BabyImprintAmountMultiplier: ['Larger needs less cuddling for a full imprint.', 'Größer braucht weniger Kuscheln bis zur vollen Prägung.'],
    DayCycleSpeedScale: ['Larger is shorter: with 2 a whole day passes in half the time.', 'Größer ist kürzer: Mit 2 vergeht ein ganzer Tag in der halben Zeit.'],
    MaxNumberOfPlayersInTribe: ['0 is no limit, 1 forbids tribes.', '0 heißt ohne Grenze, 1 verbietet Stämme.'],
    AllowFlyerCarryPvE: ['Flyers may pick up wild creatures and other players.', 'Flugtiere dürfen wilde Dinos und andere Spieler greifen.'],
    ShowMapPlayerLocation: ['Everybody sees their own position on the map.', 'Alle sehen ihre eigene Position auf der Karte.'],
    ServerCrosshair: ['A dot in the middle of the screen for aiming.', 'Ein Punkt in der Bildmitte zum Zielen.'],
    ResourcesRespawnPeriodMultiplier: ['Smaller is faster: 0.5 brings trees and rocks back in half the time.', 'Kleiner ist schneller: Mit 0.5 wachsen Bäume und Steine in der halben Zeit nach.'],
    MatingIntervalMultiplier: ['Smaller is faster: with 0.5 females can mate again after half the time.', 'Kleiner ist schneller: Mit 0.5 können sich Weibchen nach der halben Zeit wieder paaren.'],
    BabyCuddleIntervalMultiplier: ['Smaller is more often. Lower it when babies grow faster, or there is no time left for imprinting.', 'Kleiner ist öfter. Senke ihn, wenn Babys schneller wachsen, sonst bleibt keine Zeit fürs Prägen.'],
    EggHatchSpeedMultiplier: ['Larger is faster.', 'Größer ist schneller.'],
    BabyMatureSpeedMultiplier: ['Larger is faster.', 'Größer ist schneller.'],
    DayTimeSpeedScale: ['Larger is shorter: with 2 the day is over in half the time.', 'Größer ist kürzer: Mit 2 ist der Tag in der halben Zeit vorbei.'],
    NightTimeSpeedScale: ['Larger is shorter: with 2 the night is over in half the time.', 'Größer ist kürzer: Mit 2 ist die Nacht in der halben Zeit vorbei.'],
  },
};
const arkDifficulty = {
  file: 'gameusersettings',
  at: ['ServerSettings', 'OverrideOfficialDifficulty'],
  type: 'number',
  min: 0,
  max: 100,
  label: ['Highest level of wild creatures', 'Höchststufe wilder Dinos'],
  help: ['Times 30: 5 gives level 150, 10 gives level 300. Needs the difficulty offset at 1 and new wild creatures.', 'Mal 30: 5 ergibt Stufe 150, 10 ergibt Stufe 300. Dafür muss der Schwierigkeits-Offset auf 1 stehen, und die wilden Dinos müssen neu spawnen.'],
};

const rustWipe = ['*.map', '*.sav', '*.sav.*', 'player.states.*.db*', 'player.deaths.*.db*', 'sv.files.*.db*'];
const pressure = [
  ['muchless', 'Much less', 'Viel weniger'],
  ['less', 'Less', 'Weniger'],
  ['more', 'More', 'Mehr'],
  ['muchmore', 'Much more', 'Viel mehr'],
];

export const games = {
  'alien-swarm-reactive-drop': { actions: sourceActions },
  'american-truck-simulator': {
    eggs: ['American Truck Simulator Dedicated Server'],
    files: {
      'American Truck Simulator/server_config.sii': {
        path: '.local/share/American Truck Simulator/server_config.sii',
        format: 'key-value',
        strict: true,
      },
    },
    template: /^american-truck-simulator\.sii$/,
  },
  'euro-truck-simulator-2': {
    eggs: ['Euro Truck Simulator 2 Dedicated server', 'ETS2'],
    files: {
      'Euro Truck Simulator 2/server_config.sii': {
        path: '.local/share/Euro Truck Simulator 2/server_config.sii',
        format: 'key-value',
        strict: true,
      },
    },
    template: /^euro-truck-simulator-2\.sii$/,
  },
  'ark-sa': {
    ...ark,
    eggs: ['ARK Survival Ascended', 'ASA'],
    query: null,
    connect: null,
    exclusive: true,
    hint: [
      'ARK: Survival Ascended only tells who is playing over RCON. Its port, found in the settings under Technical, also has to be an allocation of the server.',
      'ARK: Survival Ascended verrät nur über RCON, wer spielt. Der Port dafür steht in den Einstellungen unter Technik und muss auch eine Allocation des Servers sein.',
    ],
    mods: [{ id: 'mods', source: 'curseforge', app: 83374, variables: ['MOD_IDS', 'MOD_ID'] }],
    add: [arkDifficulty],
    variables: {
      SERVER_MAP: {
        label: ['Map', 'Karte'],
        help: ['Every map keeps its own progress. Maps of mods work with their name.', 'Jede Karte behält ihren eigenen Spielstand. Karten aus Mods gehen mit ihrem Namen.'],
        free: true,
        options: [
          ['TheIsland_WP', 'The Island'],
          ['ScorchedEarth_WP', 'Scorched Earth'],
          ['TheCenter_WP', 'The Center'],
          ['Aberration_WP', 'Aberration'],
          ['Extinction_WP', 'Extinction'],
          ['Astraeos_WP', 'Astraeos'],
          ['Ragnarok_WP', 'Ragnarok'],
          ['Valguero_WP', 'Valguero'],
        ],
      },
      SESSION_NAME: { ...serverName, replaces: 'gameusersettings:SessionSettings/SessionName' },
      SERVER_PASSWORD: { ...joinPassword, replaces: 'gameusersettings:ServerSettings/ServerPassword' },
      MAX_PLAYERS: { ...slots, replaces: 'gameusersettings:/Script/Engine.GameSession/MaxPlayers' },
      SERVER_PVE: { label: ['Peaceful between players (PvE)', 'Friedlich unter Spielern (PvE)'], replaces: 'gameusersettings:ServerSettings/ServerPVE' },
      ARK_ADMIN_PASSWORD: adminPassword,
      BATTLE_EYE: { label: ['BattlEye against cheaters', 'BattlEye gegen Cheater'] },
    },
    lists: [list('admins', 'ShooterGame/Saved/AllowedCheaterAccountIDs.txt', ['One account ID per line', 'Eine Konto-ID pro Zeile'])],
  },
  'ark-se': {
    ...ark,
    eggs: ['Ark: Survival Evolved', 'ARK Survival Evolved', 'ASE'],
    exclusive: true,
    mods: [{ id: 'mods', source: 'workshop', app: 346110, variables: ['MOD_ID', 'MOD_IDS'] }],
    add: [arkDifficulty],
    variables: {
      SERVER_MAP: {
        label: ['Map', 'Karte'],
        help: ['Every map keeps its own progress. Maps of mods work with their name.', 'Jede Karte behält ihren eigenen Spielstand. Karten aus Mods gehen mit ihrem Namen.'],
        free: true,
        options: [
          ['TheIsland', 'The Island'],
          ['TheCenter', 'The Center'],
          ['ScorchedEarth_P', 'Scorched Earth'],
          ['Ragnarok', 'Ragnarok'],
          ['Aberration_P', 'Aberration'],
          ['Extinction', 'Extinction'],
          ['Valguero_P', 'Valguero'],
          ['Genesis', 'Genesis'],
          ['Gen2', 'Genesis 2'],
          ['CrystalIsles', 'Crystal Isles'],
          ['LostIsland', 'Lost Island'],
          ['Fjordur', 'Fjordur'],
        ],
      },
      SESSION_NAME: { ...serverName, replaces: 'gameusersettings:SessionSettings/SessionName' },
      ARK_PASSWORD: { ...joinPassword, replaces: 'gameusersettings:ServerSettings/ServerPassword' },
      MAX_PLAYERS: { ...slots, replaces: 'gameusersettings:/Script/Engine.GameSession/MaxPlayers' },
      ARK_ADMIN_PASSWORD: adminPassword,
      BATTLE_EYE: { label: ['BattlEye against cheaters', 'BattlEye gegen Cheater'] },
    },
    lists: [
      list('admins', 'ShooterGame/Saved/AllowedCheaterSteamIDs.txt'),
      list('whitelist', ['ShooterGame/Binaries/Linux/PlayersExclusiveJoinList.txt', 'ShooterGame/Binaries/Win64/PlayersExclusiveJoinList.txt']),
      list('bans', ['ShooterGame/Binaries/Linux/BanList.txt', 'ShooterGame/Binaries/Win64/BanList.txt']),
    ],
  },
  arma2: { files: { 'server.cfg': { format: 'code' } }, template: /^arma2server\.cfg$/, query: 'source' },
  arma2oa: { files: { 'server.cfg': { format: 'code' } }, template: /^arma2oaserver\.cfg$/, query: 'source' },
  arma3: { files: { 'server.cfg': { format: 'code' } }, template: /^arma3server\.cfg$/ },
  'arma-reforger': {
    files: { 'Configs/serverconfig.json': { path: ['config.json', 'Configs/serverconfig.json'], format: 'json' } },
    template: /^arma-reforgerservermain8\.json$/,
  },
  'assetto-corsa': { eggs: ['Assetto Corsa (Freeroam + AI)'], query: 'assetto-corsa', lists: [list('bans', 'blacklist.txt')] },
  astroneer: { eggs: ['Astroneer Dedicated Server'], query: null, connect: null },
  'astro-colony': {},
  archean: { query: null },
  automobilista2: { files: { 'server.cfg': { format: 'key-value', strict: true } } },
  avorion: {
    files: { 'galaxies/{{GalaxyName}}/server.ini': { path: 'galaxy/{GALAXY_NAME}/server.ini', format: 'ini', exclusive: true } },
    actions: { kick: '/kick {player}', ban: '/ban {player}', say: '/say {text}', save: '/save' },
  },
  barotrauma: {
    exclusive: true,
    actions: { kick: 'kick "{player}"', ban: 'ban "{player}"', say: 'say {text}' },
  },
  'battlebit-remastered': { query: null },
  beammp: { eggs: ['BeamMP Servers'] },
  'black-mesa': { eggs: ['SourceCoop'], actions: sourceActions },
  brickadia: {
    eggs: ['Brickadia (Omegga)'],
    files: {
      'Data/Saved/Config/LinuxServer/GameUserSettings.ini': {
        path: ['Data/Saved/Config/LinuxServer/GameUserSettings.ini', '.config/Epic/Brickadia/Saved/Config/LinuxServer/GameUserSettings.ini'],
        format: 'ini',
      },
    },
  },
  'call-of-duty4mw': { query: 'quake3', connect: null, eggs: ['Call of Duty 4', 'CoD4x'] },
  'call-of-dutybo1': { query: 'quake3', connect: null, eggs: ['Plutonium T5'], files: plutonium('T5', 't5') },
  'call-of-dutybo2': { query: 'quake3', connect: null, eggs: ['Plutonium T6'], files: plutonium('T6', 't6') },
  'call-of-dutywaw': { query: 'quake3', connect: null, eggs: ['Plutonium T4'] },
  'call-of-dutymw2': { query: 'quake3', connect: null, eggs: ['IW4x'], name: 'Call of Duty: Modern Warfare 2' },
  'call-of-dutymw3-plutonium': { query: 'quake3', connect: null, eggs: ['Plutonium IW5'] },
  'call-of-dutymw3': { query: 'source' },
  'carrier-command2': {},
  'core-keeper': { connect: null, query: null },
  'counter-strike-czero': { eggs: ['Counter Strike Condition Zero'], actions: goldActions },
  'counter-strike-source': { actions: sourceActions },
  'counter-strike-go': { eggs: ['CSGO'], actions: sourceActions },
  'counter-strike16': {
    eggs: ['Counter Strike 1.6 - ReHLDS', 'Counter Strike 1.6 - Vanilla', 'Counter Strike 1.6', 'Custom HLDS Engine Game', 'Custom ReHLDS Engine Game'],
    actions: goldActions,
  },
  cs2d: {},
  'cube2-sauerbraten': {},
  'day-of-defeat-source': { actions: sourceActions },
  'dayz-original': {
    name: 'DayZ',
    eggs: ['DayZ (Experimental)'],
    files: { './serverDZ.cfg': { format: 'code' } },
    template: /^dayz-originalserver\.cfg$/,
    lists: [list('bans', 'ban.txt', ['One player ID per line', 'Eine Spieler-ID pro Zeile']), list('whitelist', 'whitelist.txt', ['One player ID per line', 'Eine Spieler-ID pro Zeile'])],
  },
  ddnet: {
    eggs: ['DDRaceNetwork'],
    query: 'teeworlds',
    files: { 'user/autoexec_server.cfg': { path: ['ddnet/data/autoexec_server.cfg', 'data/autoexec_server.cfg', 'user/autoexec_server.cfg'], format: 'cvar' } },
  },
  teeworlds: {
    query: 'teeworlds',
    files: { 'user/serverconfig.cfg': { path: ['autoexec.cfg', 'user/serverconfig.cfg'], format: 'cvar' } },
  },
  eco: { query: 'eco' },
  'empyrion-galactic-survival': {
    eggs: ['Empyrion: Galactic Survival'],
    files: { 'empyriondedicated.yaml': { path: 'dedicated.yaml', format: 'yaml' } },
  },
  enshrouded: {
    exclusive: true,
    connect: null,
    drop: /^(saveDirectory|logDirectory)$/,
    help: {
      gameSettingsPreset: ['The settings below only count with “Custom”.', 'Die Einstellungen darunter zählen nur mit „Eigene Einstellungen“.'],
    },
    resets: [
      {
        id: 'world',
        label: ['New world', 'Neue Welt'],
        text: ['The world with everything built in it is deleted. Characters belong to the players and stay.', 'Die Welt mit allem, was gebaut wurde, wird gelöscht. Charaktere gehören den Spielern und bleiben.'],
        folder: 'savegame',
        files: ['*'],
      },
    ],
    variables: {
      SRV_NAME: { ...serverName, replaces: 'enshrouded-server:name' },
      MAX_PLAYERS: { ...slots, replaces: 'enshrouded-server:slotCount' },
      SRV_PW: { label: ['Password for admins', 'Passwort für Admins'], help: ['Which password somebody joins with decides what they may do.', 'Mit welchem Passwort jemand beitritt, entscheidet, was erlaubt ist.'] },
      SRV_PW2: { label: ['Password for friends', 'Passwort für Freunde'] },
      SRV_PW3: { label: ['Password for guests', 'Passwort für Gäste'] },
      SRV_PW4: { label: ['Password for visitors', 'Passwort für Besucher'] },
    },
  },
  'et-legacy': { eggs: ['ET Legacy'], query: 'quake3', connect: null, actions: quakeActions },
  'wolfenstein-et': { eggs: ['Wolfenstein Enemy Territory'], query: 'quake3', connect: null, actions: quakeActions },
  factorio: {
    eggs: ['Factorio ARM64', 'Factorio-ModUpdate'],
    actions: { kick: '/kick {player}', ban: '/ban {player}', op: '/promote {player}', deop: '/demote {player}', say: '{text}', save: '/server-save' },
    lists: [
      { id: 'admins', path: 'server-adminlist.json', format: 'json', add: '/promote {player}', remove: '/demote {player}' },
      { id: 'whitelist', path: 'server-whitelist.json', format: 'json', add: '/whitelist add {player}', remove: '/whitelist remove {player}' },
      { id: 'bans', path: 'server-banlist.json', format: 'json', key: 'username', add: '/ban {player}', remove: '/unban {player}' },
    ],
  },
  'fistful-of-frags': { eggs: ['Fof'], actions: sourceActions },
  fivem: {
    name: 'FiveM',
    eggs: ['FiveM - Grand Theft Auto V Server'],
    query: 'fivem',
    connect: 'fivem://connect/{address}',
    template: /^fivemserver\.cfg$/,
    files: { 'server-data/server.cfg': { path: ['server.cfg', 'server-data/server.cfg'], format: 'cvar' } },
    actions: { kick: 'clientkick {id} Kicked' },
  },
  'fivem-enhanced': {
    name: 'FiveM Enhanced',
    query: 'fivem',
    files: { 'server-data/server.cfg': { path: ['server.cfg', 'server-data/server.cfg'], format: 'cvar' } },
    actions: { kick: 'clientkick {id} Kicked' },
  },
  redm: {
    name: 'RedM',
    query: 'fivem',
    connect: 'redm://connect/{address}',
    files: { 'server-data/server.cfg': { path: ['server.cfg', 'server-data/server.cfg'], format: 'cvar' } },
    actions: { kick: 'clientkick {id} Kicked' },
  },
  foundry: { files: { 'app.cfg': { path: ['App.cfg', 'app.cfg'], format: 'key-value' } } },
  'foundry-vtt': { eggs: ['Foundry VTT'] },
  'frozen-flame': {},
  'garrys-mod': { eggs: ['Garrys Mod', 'gmod'], template: /^garrys-modserver\.cfg$/, actions: sourceActions },
  'gta-connected': { eggs: ['Grand Theft Auto Connected'], query: null },
  'half-life2dm': { eggs: ['HL2DM', 'Half-Life 2 Deathmatch'], actions: sourceActions },
  'half-life': { template: /^half-lifeserver\.cfg$/, actions: goldActions },
  holdfast: { eggs: ['Holdfast NaW'], files: { 'serverconfig_amp.txt': { path: 'serverconfig_default.txt', format: 'cvar', quote: false } } },
  hytale: {
    query: 'source',
    connect: null,
    exclusive: true,
    files: { 'Server/config.json': { path: ['config.json', 'Server/config.json'], format: 'json' } },
    actions: { kick: '/kick {player}', op: '/op add {player}', deop: '/op remove {player}' },
  },
  icarus: { eggs: ['Icarus-Dedicated'], query: 'source' },
  'colony-survival': { query: null },
  impostor: { name: 'Among Us (Impostor)', eggs: ['Among Us - Impostor Server', 'Impostor'] },
  insurgencysandstorm: { eggs: ['Insurgency: Sandstorm'] },
  iosoccer: { eggs: ['Iosoccer server'], actions: sourceActions },
  jc3mp: { eggs: ['Just Cause 3 Multiplayer', 'JC3MP'] },
  'kerbal-space-program': {
    eggs: ['KSP - LMP', 'Luna Multiplayer'],
    query: null,
    files: Object.fromEntries(
      ['General', 'Connection', 'Website', 'MasterServer', 'DedicatedServer', 'Interval', 'Log', 'Screenshot', 'Craft', 'Warp'].map((name) => [
        `Config/${name}Settings.xml`,
        { path: [`LMPServer/Config/${name}Settings.xml`, `Config/${name}Settings.xml`], format: 'xml' },
      ]),
    ),
  },
  longvinter: {
    files: Object.fromEntries(
      ['WindowsServer', 'LinuxServer'].map((name) => [
        `Longvinter/Saved/Config/${name}/Game.ini`,
        { path: ['longvinter-linux-server/Longvinter/Saved/Config/LinuxServer/Game.ini', 'Longvinter/Saved/Config/LinuxServer/Game.ini'], format: 'ini' },
      ]),
    ),
  },
  'killing-floor-2': { ignore: /PCServer/ },
  kissmp: { eggs: ['KissMP Server'] },
  'left-4-dead': { template: /^left-4-deadserver\.cfg$/, actions: sourceActions },
  'left-4-dead2': { actions: sourceActions },
  luanti: {
    eggs: ['Minetest'],
    files: { 'minetest.conf': { path: ['.minetest/minetest.conf', 'minetest.conf'], format: 'key-value' } },
  },
  mcgalaxy: { eggs: ['ClassiCube(MGC)', 'ClassiCube', 'MCGalaxy'] },
  'medal-of-honor-allied-assault': {
    eggs: ['mohaa'],
    query: 'quake3',
    files: { 'main/amp_server.cfg': { path: 'main/server.cfg', format: 'cvar' } },
  },
  mindustry: { query: null, connect: null, actions: { kick: 'kick {player}', ban: 'ban name {player}', op: 'admin add {player}', deop: 'admin remove {player}', say: 'say {text}' } },
  mordhau: { eggs: ['Mordhau Wine'] },
  'mta-sa': { name: 'Multi Theft Auto', eggs: ['Multi Theft Auto: San Andreas', 'MTA'], query: { protocol: 'ase', offset: 123 }, connect: 'mtasa://{address}', actions: { say: 'say {text}', kick: 'kick {player}', ban: 'ban {player}' } },
  mumble: {
    eggs: ['Mumble Server', 'Murmur'],
    query: 'mumble',
    connect: 'mumble://{address}',
    files: { 'mumble-server.ini': { path: ['mumble-server.ini', 'murmur.ini'], format: 'key-value' } },
  },
  nanolimbo: { name: 'NanoLimbo', query: 'minecraft' },
  necesse: {
    files: { 'cfg/server.cfg': { format: 'lua', strict: true } },
    template: /^necesse1-3server\.cfg$/,
    actions: { kick: 'kick {player}', ban: 'ban {player}', say: 'say {text}', save: 'save' },
  },
  'no-more-room-in-hell': { eggs: ['nmrih'], actions: sourceActions },
  'open-mp': { name: 'open.mp', eggs: ['OpenMP', 'open.mp - Grand Theft Auto: San Andreas Server'], query: 'samp', connect: 'samp://{address}' },
  'sa-mp': {
    name: 'SA-MP',
    eggs: ['San Andreas Multiplayer'],
    query: 'samp',
    connect: 'samp://{address}',
    files: { 'server.cfg': { format: 'cvar', quote: false } },
  },
  'open-world': { name: 'RimWorld: Open World', eggs: ['Rimworld: Open World'] },
  'rimworld-together': { name: 'RimWorld Together', eggs: ['Rimworld Together'] },
  openarena: { query: 'quake3', connect: null, actions: quakeActions, files: { 'baseoa/amp.cfg': { path: '.openarena/baseoa/server.cfg', format: 'cvar' } } },
  openrct2: { files: { 'user-data/config.ini': { path: ['ServerData/config.ini', 'user-data/config.ini'], format: 'ini' } } },
  openttd: { eggs: ['OpenTTD Server'], files: { 'config/openttd.cfg': { path: ['openttd.cfg', 'config/openttd.cfg'], format: 'ini' } }, actions: { say: 'say "{text}"', kick: 'kick "{player}"' } },
  palworld: {
    eggs: ['Palworld Proton'],
    query: { protocol: 'palworld', password: 'ADMIN_PASSWORD' },
    ignore: /UE4SS|PalMod/,
    exclusive: true,
    template: /^palworld20templatesettings\.ini$/,
    files: {
      'Pal/Saved/Config/WindowsServer/PalWorldSettings.ini': palworld(),
      'Pal/Saved/Config/LinuxServer/PalWorldSettings.ini': palworld(),
    },
    rcon: { talk: 'palworld', port: 'RCON_PORT', password: 'ADMIN_PASSWORD', max: 'MAX_PLAYERS' },
    hint: [
      'Palworld only tells who is playing over RCON or its REST API. The RCON port, found in the settings under Technical, also has to be an allocation of the server.',
      'Palworld verrät nur über RCON oder seine REST-API, wer spielt. Der RCON-Port steht in den Einstellungen unter Technik und muss auch eine Allocation des Servers sein.',
    ],
    top: `ExpRate PalCaptureRate PalSpawnNumRate DayTimeSpeedRate NightTimeSpeedRate DeathPenalty PalEggDefaultHatchingTime
      CollectionDropRate EnemyDropItemRate WorkSpeedRate ItemWeightRate BaseCampMaxNumInGuild BaseCampWorkerMaxNum GuildPlayerMaxNum
      bEnableInvaderEnemy bIsPvP bEnablePlayerToPlayerDamage bHardcore`.split(/\s+/),
    resets: [
      {
        id: 'world',
        label: ['New world', 'Neue Welt'],
        text: ['The world is deleted with all characters, Pals, guilds and bases. Settings and the ban list stay.', 'Die Welt wird mit allen Charakteren, Pals, Gilden und Basen gelöscht. Einstellungen und Bannliste bleiben.'],
        folder: 'Pal/Saved/SaveGames/0',
        files: ['*'],
      },
    ],
    variables: {
      SERVER_NAME: { ...serverName, replaces: 'palworldsettings:ServerName' },
      SERVER_DESCRIPTION: { label: ['Description', 'Beschreibung'], replaces: 'palworldsettings:ServerDescription' },
      SERVER_PASSWORD: { ...joinPassword, replaces: 'palworldsettings:ServerPassword' },
      MAX_PLAYERS: { ...slots, replaces: 'palworldsettings:ServerPlayerMaxNum' },
      ADMIN_PASSWORD: adminPassword,
      ALLOW_CONNECT_PLATFORM: { label: ['Players join from', 'Spieler kommen von'] },
    },
    lists: [list('bans', 'Pal/Saved/SaveGames/banlist.txt')],
    actions: { say: 'Broadcast {text}', save: 'Save', kick: 'KickPlayer {id}', ban: 'BanPlayer {id}' },
  },
  'path-of-titans': {},
  'plains-of-pain': { files: { 'configs/default.json': { path: ['configs/server.json', 'configs/default.json'], format: 'json' } } },
  'portal-knights': { files: { 'server_config.json': { path: ['dedicated_server/server_config.json', 'server_config.json'], format: 'json' } } },
  puck: { files: { 'server_config.json': { path: ['server_configuration.json', 'server_config.json'], format: 'json' } } },
  tachyons: { name: 'Tachyon', eggs: ['Tachyons'] },
  'pavlov-vr': {},
  'post-scriptum': { name: 'Squad 44', eggs: ['Post Scriptum'] },
  'project-zomboid': {
    ignore: /SandboxVars/,
    drop: /^(MaxMemory|JavaGCAlgo|SteamInt|adminpassword)$/,
    append: {
      files: {
        sandbox: {
          path: ['.cache/Server/{SERVER_NAME}_SandboxVars.lua', 'Zomboid/Server/{SERVER_NAME}_SandboxVars.lua', 'Zomboid/Server/servertest_SandboxVars.lua'],
          format: 'lua',
          strict: true,
        },
      },
    },
    files: {
      'Zomboid/Server/{{servername}}.ini': { path: ['.cache/Server/{SERVER_NAME}.ini', 'Zomboid/Server/{SERVER_NAME}.ini', 'Zomboid/Server/servertest.ini'], format: 'key-value' },
    },
    actions: { kick: 'kickuser "{player}"', ban: 'banuser "{player}"', op: 'grantadmin "{player}"', deop: 'removeadmin "{player}"', say: 'servermsg "{text}"', save: 'save' },
  },
  'quake-live': { query: 'source', actions: quakeActions },
  'quake3-arena': { query: 'quake3', connect: null, eggs: ['Quake 3', 'Quake III'], actions: quakeActions },
  ragemp: { name: 'RAGE:MP', eggs: ['Rage.MP', 'RageMP'] },
  renown: {},
  'rising-world': { eggs: ['Rising World Java Legacy', 'Rising World Unity'] },
  'runescape-dragonwilds': {},
  scum: {
    query: 'source',
    lists: [
      list('admins', 'SCUM/Saved/Config/WindowsServer/AdminUsers.ini'),
      list('whitelist', 'SCUM/Saved/Config/WindowsServer/WhitelistedUsers.ini'),
      list('bans', 'SCUM/Saved/Config/WindowsServer/BannedUsers.ini'),
    ],
    template: /^scumserversettings\.ini$/,
  },
  satisfactory: {
    query: 'satisfactory',
    metas: ['Game', 'Engine', 'ServerSettings'].map((name) => ({
      ConfigFile: `FactoryGame/Saved/Config/LinuxServer/${name}.ini`,
      ConfigType: 'ini',
      AutoMap: true,
    })),
    exclusive: true,
    mods: [{ id: 'mods', source: 'ficsit', folder: 'FactoryGame/Mods', shared: true }],
    variables: {
      MAX_PLAYERS: { ...slots, replaces: 'game:/Script/Engine.GameSession/MaxPlayers' },
      NUM_AUTOSAVES: { label: ['Autosaves to keep', 'Aufgehobene Autosaves'], replaces: 'engine:/Script/FactoryGame.FGSaveSession/mNumRotatingAutosaves' },
      INIT_CONNECT_TIMEOUT: { label: ['Time to connect', 'Zeit zum Verbinden'], unit: ['s', 's'], replaces: 'engine:/Script/OnlineSubsystemUtils.IpNetDriver/InitialConnectTimeout' },
      CONNECT_TIMEOUT: {
        label: ['Drop silent players after', 'Stumme Spieler trennen nach'],
        help: ['Higher helps if players are thrown out while a large factory loads.', 'Höher hilft, wenn Spieler beim Laden großer Fabriken rausfliegen.'],
        unit: ['s', 's'],
        replaces: 'engine:/Script/OnlineSubsystemUtils.IpNetDriver/ConnectionTimeout',
      },
    },
  },
  'scp-secret-laboratory': { eggs: ['SCP:SL', 'SCP:SL - Exiled', 'SCP Secret Laboratory'] },
  'seven-days-to-die': { name: '7 Days To Die', eggs: ['7DTD', 'Seven Days To Die'], actions: { kick: 'kick "{player}"', ban: 'ban add "{player}" 1 year', say: 'say "{text}"', save: 'saveworld' } },
  smalland: {},
  soldat: {},
  'soldat-2': { name: 'Soldat 2', extra: true },
  'sonic-robo-blast2': { eggs: ['SRB2'], files: { 'srb2/adedserv.cfg': { path: ['adedserv.cfg', 'srb2/adedserv.cfg'], format: 'cvar' } } },
  'sons-of-the-forest': { files: { 'saves/dedicatedserver.cfg': { path: ['serverconfig/dedicatedserver.cfg', 'saves/dedicatedserver.cfg'], format: 'json' } } },
  'space-engineers-generic': {
    name: 'Space Engineers',
    files: { 'servers/SpaceEngineers-Dedicated.cfg': { path: ['config/SpaceEngineers-Dedicated.cfg', 'servers/SpaceEngineers-Dedicated.cfg'], format: 'xml', exclusive: true } },
  },
  'space-engineers-torch': {
    name: 'Space Engineers (Torch)',
    eggs: ['Space Engineers - Torch Server'],
    files: { 'servers/SpaceEngineers-Dedicated.cfg': { path: ['Instance/SpaceEngineers-Dedicated.cfg', 'servers/SpaceEngineers-Dedicated.cfg'], format: 'xml', exclusive: true } },
  },
  'space-station14': { eggs: ['Spacestation 14', 'SS14'], files: { 'AMP_server_config.toml': { path: 'server_config.toml', format: 'toml' } } },
  'squad-dedicated-server': { name: 'Squad', query: 'source', connect: 'steam://connect/{address}' },
  'star-rupture': { eggs: ['StarRupture Wine'] },
  starbound: { query: 'source', eggs: ['OpenStarbound'] },
  openstarbound: { query: 'source' },
  stationeers: { eggs: ['Stationeers (BepInEx)'], actions: { kick: 'kick {player}', ban: 'ban {player}', say: 'say {text}', save: 'save' } },
  stormworks: { eggs: ['Stormworks: Build and Rescue'], files: { 'server_config.xml': { path: ['server_data/server_config.xml', 'server_config.xml'], format: 'xml' } } },
  subnautica2: {
    name: 'Subnautica (Nitrox)',
    eggs: ['Subnautica', 'Nitrox'],
    query: null,
    connect: null,
    files: { 'NitroxData/saves/{{save}}/server.cfg': { path: 'NitroxData/saves/nitrox_world/server.cfg', format: 'key-value', exclusive: true } },
  },
  'sven-co-op': { actions: goldActions, query: 'source', connect: 'steam://connect/{address}' },
  'tarkov-fika': { name: 'SPT / Fika', eggs: ['Stay In Tarkov', 'SPT', 'Fika'], files: { 'SPT_Data/Server/configs/http.json': { path: ['SPT_Data/Server/configs/http.json', 'Aki_Data/Server/configs/http.json'], format: 'json' } } },
  'team-fortress2': { template: /^team-fortress2server\.cfg$/, eggs: ['TF2'], actions: sourceActions },
  'team-fortress2-classified': { eggs: ['Team Fortress 2 Classic'], actions: sourceActions },
  teamspeak3: { eggs: ['Teamspeak3 Server', 'TeamSpeak'], connect: 'ts3server://{address}' },
  terraria: {
    eggs: ['Terraria Vanilla'],
    files: { 'terrariaserverconfig.txt': { path: 'serverconfig.txt', format: 'key-value' } },
    actions: terraria(),
  },
  tmodloader14: { name: 'tModLoader', eggs: ['tModloader'], query: null, connect: null, files: { 'tmodloader14serverconfig.txt': { path: 'serverconfig.txt', format: 'key-value' } }, actions: terraria() },
  tshock: { name: 'TShock', eggs: ['tshock', 'tshock legacy'], query: { protocol: 'tshock' }, connect: null, actions: { kick: '/kick {player}', ban: '/ban add "{player}"', say: '/say {text}', save: '/save' }, root: 'Settings' },
  'the-forest': {
    files: { 'the-forestserver.cfg': { path: 'TheForestDedicatedServer_Data/forest/config/config.cfg', format: 'cvar', quote: false } },
  },
  'theisle-evrima': { name: 'The Isle', eggs: ['The Isle'], template: /^theisle-evrimagame\.ini$/, exclusive: true },
  'the-front': { ignore: /./ },
  'tower-unite': { files: { 'Tower/Saved/Config/WindowsServer/TowerServer.ini': { path: ['Tower/Saved/Config/TowerServer.ini', 'Tower/Saved/Config/LinuxServer/TowerServer.ini'], format: 'ini' } } },
  unturned: { actions: { kick: 'kick {player}', ban: 'ban {player}', say: 'say {text}', save: 'save' } },
  'urban-terror': { query: 'quake3', actions: quakeActions },
  xonotic: { query: 'quake3', actions: quakeActions, files: { 'ServerData/data/server.cfg': { path: ['.xonotic/data/server.cfg', 'data/server.cfg'], format: 'cvar' } } },
  'v-rising': {
    eggs: ['V Rising BepInEx'],
    ignore: /doorstop|BepInEx/,
    pick: (key, place) => (place[0] === 'Rcon' || place[0] === 'API' || vRisingHost.has(key) ? 'serverhostsettings' : 'servergamesettings'),
    lists: [list('admins', 'save-data/Settings/adminlist.txt'), list('bans', 'save-data/Settings/banlist.txt')],
  },
  valheim: {
    eggs: ['Valheim  BepINex', 'Valheim Plus Mod', 'Valheim Plus', 'Valheim BepInEx'],
    ignore: /boot\.config/,
    files: { './BepInEx/config/org.bepinex.plugins.valheim_plus.cfg': { path: ['BepInEx/config/valheim_plus.cfg', 'BepInEx/config/org.bepinex.plugins.valheim_plus.cfg'], format: 'ini', optional: true } },
    template: /^valheimvalheim_plus\.cfg$/,
    lists: [
      list('admins', '.config/unity3d/IronGate/Valheim/adminlist.txt'),
      list('whitelist', '.config/unity3d/IronGate/Valheim/permittedlist.txt'),
      list('bans', '.config/unity3d/IronGate/Valheim/bannedlist.txt'),
    ],
    mods: [{ id: 'mods', source: 'thunderstore', folder: 'BepInEx/plugins', shared: true }],
    variables: {
      SERVER_NAME: serverName,
      PASSWORD: { label: ['Password to join', 'Passwort zum Beitreten'], help: ['At least five characters, and not part of the name.', 'Mindestens fünf Zeichen, und nicht Teil des Namens.'] },
      WORLD: { label: ['World', 'Welt'], help: ['A new name starts a new world. The old one stays and comes back with its name.', 'Ein neuer Name beginnt eine neue Welt. Die alte bleibt und kommt mit ihrem Namen zurück.'] },
      PUBLIC_SERVER: { label: ['Show in the server list', 'In der Serverliste zeigen'] },
      ENABLE_CROSSPLAY: { label: ['Crossplay with Xbox and the Microsoft Store', 'Crossplay mit Xbox und Microsoft Store'], help: ['Players then join with a code from the console.', 'Beigetreten wird dann mit einem Code aus der Konsole.'] },
      BACKUP_INTERVAL: { label: ['Save every', 'Speichern alle'], unit: ['s', 's'] },
      BACKUP_COUNT: { label: ['Automatic backups to keep', 'Aufgehobene automatische Sicherungen'] },
      BACKUP_SHORTTIME: { label: ['Time to the first backup', 'Abstand zur ersten Sicherung'], unit: ['s', 's'] },
      BACKUP_LONGTIME: { label: ['Time between further backups', 'Abstand weiterer Sicherungen'], unit: ['s', 's'] },
      ENABLE_PRESET: { label: ['Use a preset', 'Vorlage verwenden'] },
      PRESET: {
        label: ['Preset', 'Vorlage'],
        options: [
          ['normal', 'Normal'],
          ['casual', 'Casual', 'Gemütlich'],
          ['easy', 'Easy', 'Leicht'],
          ['hard', 'Hard', 'Schwer'],
          ['hardcore', 'Hardcore'],
          ['immersive', 'Immersive', 'Immersiv'],
          ['hammer', 'Hammer (building)', 'Hammer (Bauen)'],
        ],
      },
      MODIFIERS: { label: ['Use the rules below', 'Regeln darunter verwenden'] },
      COMBAT_MODIFIER: { label: ['Combat', 'Kämpfe'], options: [['veryeasy', 'Very easy', 'Sehr leicht'], ['easy', 'Easy', 'Leicht'], ['hard', 'Hard', 'Schwer'], ['veryhard', 'Very hard', 'Sehr schwer']] },
      DEATHPENALTY_MODIFIER: {
        label: ['Penalty for dying', 'Strafe beim Tod'],
        options: [['casual', 'Casual', 'Gemütlich'], ['veryeasy', 'Very easy', 'Sehr leicht'], ['easy', 'Easy', 'Leicht'], ['hard', 'Hard', 'Schwer'], ['hardcore', 'Hardcore']],
      },
      RESOURCES_MODIFIER: { label: ['Resources', 'Rohstoffe'], options: pressure },
      RAIDS_MODIFIER: { label: ['Raids', 'Überfälle'], options: [['none', 'None', 'Keine'], ...pressure] },
      PORTALS_MODIFIER: { label: ['Portals', 'Portale'], options: [['casual', 'Everything goes through', 'Alles darf durch'], ['hard', 'No portals during boss fights', 'Keine Portale im Bosskampf'], ['veryhard', 'No portals', 'Keine Portale']] },
      NOBUILDCOST: { label: ['Building costs nothing', 'Bauen kostet nichts'] },
      PLAYEREVENTS: { label: ['Raids follow the progress of each player', 'Überfälle nach Fortschritt jedes Spielers'] },
      PASSIVEMOBS: { label: ['Enemies only fight back', 'Gegner wehren sich nur'] },
      NOMAP: { label: ['No map', 'Keine Karte'] },
    },
  },
  'vintage-story-new': {
    name: 'Vintage Story',
    ignore: /stratum|nimbus/,
    exclusive: true,
    actions: { kick: '/kick {player} -', ban: '/ban {player} 1 year -', op: '/op {player}', say: '/announce {text}', save: '/autosavenow' },
  },
  'wurm-unlimited': {},
  'zombie-panic-source': { actions: sourceActions },

  // Games without a template. What the egg offers as variables is all there is to set.
  rust: {
    extra: true,
    name: 'Rust',
    eggs: ['Rust - DepotDownloader', 'Rust Autowipe', 'Rust Staging'],
    query: 'source',
    connect: 'steam://connect/{address}',
    actions: { kick: 'kick "{player}"', ban: 'ban "{player}"', say: 'say {text}', save: 'server.save' },
    mods: [{ id: 'plugins', source: 'umod', folder: 'oxide/plugins' }],
    resets: [
      {
        id: 'map',
        label: ['Map wipe', 'Map-Wipe'],
        text: ['The map with all bases and what players carry is deleted. Learned blueprints, plugins and settings stay.', 'Die Karte mit allen Basen und was Spieler bei sich tragen wird gelöscht. Gelernte Blaupausen, Plugins und Einstellungen bleiben.'],
        folder: 'server/rust',
        files: rustWipe,
        seed: 'WORLD_SEED',
      },
      {
        id: 'full',
        label: ['Full wipe', 'Kompletter Wipe'],
        text: ['The map, everything players carry and all learned blueprints are deleted. Plugins and settings stay.', 'Die Karte, alles, was Spieler bei sich tragen, und alle gelernten Blaupausen werden gelöscht. Plugins und Einstellungen bleiben.'],
        folder: 'server/rust',
        files: [...rustWipe, 'player.blueprints.*.db*'],
        seed: 'WORLD_SEED',
      },
    ],
    variables: {
      HOSTNAME: serverName,
      DESCRIPTION: { label: ['Description', 'Beschreibung'] },
      MAX_PLAYERS: slots,
      LEVEL: {
        label: ['Kind of map', 'Art der Karte'],
        free: true,
        options: [['Procedural Map', 'Procedural', 'Zufällig erzeugt'], ['Barren', 'Barren', 'Karg'], ['HapisIsland', 'Hapis Island'], ['SavasIsland', 'Savas Island'], ['SavasIsland_koth', 'Savas Island (king of the hill)', 'Savas Island (König des Hügels)']],
      },
      WORLD_SIZE: { label: ['Size of the map', 'Größe der Karte'], help: ['1000 to 6000. Larger needs more memory. A change makes a new map.', '1000 bis 6000. Größer braucht mehr Arbeitsspeicher. Eine Änderung erzeugt eine neue Karte.'], unit: ['m', 'm'] },
      WORLD_SEED: { label: ['Seed of the map', 'Seed der Karte'], help: ['The same number gives the same map. A change makes a new one.', 'Dieselbe Nummer ergibt dieselbe Karte. Eine Änderung erzeugt eine neue.'] },
      MAP_URL: { label: ['Address of an own map', 'Adresse einer eigenen Karte'], help: ['A file ending in .map. Wins over kind, size and seed.', 'Eine Datei mit der Endung .map. Gilt statt Art, Größe und Seed.'] },
      SERVER_IMG: { label: ['Picture in the server list', 'Bild in der Serverliste'], help: ['Address of a picture with 1024 × 512 pixels.', 'Adresse eines Bildes mit 1024 × 512 Pixeln.'] },
      SERVER_LOGO: { label: ['Logo', 'Logo'] },
      SERVER_URL: { label: ['Website', 'Webseite'] },
      SAVEINTERVAL: { label: ['Save every', 'Speichern alle'], unit: ['s', 's'] },
      FRAMEWORK: {
        label: ['Support for plugins', 'Unterstützung für Plugins'],
        help: ['Takes effect with the next start. Servers without plugins are found more often.', 'Gilt ab dem nächsten Start. Server ohne Plugins werden öfter gefunden.'],
        options: [['vanilla', 'None (vanilla)', 'Keine (Vanilla)'], ['oxide', 'Oxide'], ['carbon', 'Carbon']],
      },
      REGEN_SERVER: { label: ['Wipe at every start', 'Bei jedem Start wipen'], help: ['Deletes the progress whenever the server starts.', 'Löscht den Spielstand, sobald der Server startet.'] },
    },
    append: { files: { server: { path: 'server/rust/cfg/server.cfg', format: 'cvar', create: true } } },
  },
  'counter-strike-2': { extra: true, name: 'Counter-Strike 2', eggs: ['CS2'], query: 'source', connect: 'steam://connect/{address}', actions: sourceActions },
  'source-engine': {
    extra: true,
    name: 'Source Engine',
    eggs: ['Custom Source Engine Game', 'Open Fortress', 'Team Fortress 2 Classic', 'Source Engine Game', 'SRCDS'],
    query: 'source',
    connect: 'steam://connect/{address}',
    actions: sourceActions,
  },
  'myth-of-empires': { connect: 'steam://connect/{address}' },
  'medieval-engineers': { extra: true, name: 'Medieval Engineers', query: 'source' },
  'rising-world-java': { extra: true, name: 'Rising World Java', query: 'source' },
  onset: { extra: true, name: 'Onset', query: null },
  'risk-of-rain-2': { extra: true, name: 'Risk of Rain 2', query: 'source' },
  r5reloaded: { extra: true, name: 'R5Reloaded', query: 'source' },
  zandronum: { extra: true, name: 'Zandronum', actions: { say: 'say {text}', kick: 'kick "{player}"', map: { command: 'map {text}', label: ['Change map', 'Karte wechseln'] } } },
  'americas-army': { extra: true, name: "America's Army: Proving Grounds", query: 'source' },
  citadel: { extra: true, name: 'Citadel: Forged with Fire', query: 'source' },
};

const vRisingHost = new Set(
  `Name Description MaxConnectedUsers MaxConnectedAdmins ServerFps LowerFPSWhenEmpty LowerFPSWhenEmptyValue SaveName
  Password Secure ListOnSteam ListOnEOS AutoSaveCount AutoSaveInterval CompressSaveFiles GameSettingsPreset
  GameDifficultyPreset AdminOnlyDebugEvents DisableDebugEvents HideIPAddress EnableDangerousDebugEvents LanMode
  ResetDaysInterval DayOfReset lanMode`.split(/\s+/),
);

function plutonium(name, short) {
  return Object.fromEntries(
    ['dedicated', 'dedicated_sp', 'dedicated_zm'].map((file) => [
      `Plutonium/storage/${short}/${file}.cfg`,
      { path: [`plutonium/storage/${short}/${file}.cfg`, `game/main/${file}.cfg`, `Plutonium/storage/${short}/${file}.cfg`], format: 'cvar', prefix: name === 'T5' ? 'set' : undefined },
    ]),
  );
}

function palworld() {
  return {
    path: ['Pal/Saved/Config/LinuxServer/PalWorldSettings.ini', 'Pal/Saved/Config/WindowsServer/PalWorldSettings.ini'],
    format: 'palworld',
    create: true,
  };
}

function terraria() {
  return { kick: 'kick {player}', ban: 'ban {player}', say: 'say {text}', save: 'save' };
}
