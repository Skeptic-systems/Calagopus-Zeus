/**
 * How to write to the players of a game. `say` is the command for its console, `chat` is for games
 * that need more than that, see `Chat` in `games.rs`. What is not here is either in `map.mjs` or
 * has no way to do it.
 */
const lines = (text) => text.trim().split(/\s+/);

const plain = lines(`
  alien-swarm dino-d-day dystopia eye-dc goldeneye-source half-life-deathmatch-source insurgency
  military-conflict-vietnam nuclear-dawn pirates-vikings-knights2 pre-fortress2 synergy the-ship
  day-of-defeat deathmatch-classic half-life-opposing-force ricochet team-fortress-classic zombie-panic
  beammp call-of-duty4mw doom2 dr-robotniks-ring-racers fivem fivem-enhanced
  medal-of-honor-allied-assault open-mp openrct2 redm sonic-robo-blast2-kart
`);

export const say = {
  ...Object.fromEntries(plain.map((id) => [id, 'say {text}'])),
  brickadia: 'Chat.Broadcast "{text}"',
  cryofall: 'admin.notifyAll "{text}"',
  'empyrion-galactic-survival': "say '{text}'",
  hytale: '/say {text}',
  'jedi-academy': 'svsay {text}',
  'jedi-outcast': 'svsay {text}',
  'kerbal-space-program': '/say {text}',
  luanti: '{text}',
  mcgalaxy: '/say {text}',
  'space-station14': 'announce "{text}"',
  subnautica2: 'broadcast {text}',
};

const unreal = (folder) =>
  ['LinuxServer', 'WindowsServer'].map((system) => `${folder}/Saved/Config/${system}/Game.ini`);
const source = (command, remote) => ({ command, remote: { protocol: 'source', ...remote } });
const variables = { port: { variable: 'RCON_PORT' }, password: { variable: 'RCON_PASSWORD' } };
const battleye = {
  command: 'say -1 {text}',
  remote: {
    protocol: 'battleye',
    files: ['battleye/beserver_x64.cfg', 'beserver_x64.cfg', 'battleye/beserver.cfg'],
    port: { variable: 'RCON_PORT', key: 'RConPort' },
    password: { variable: 'RCON_PASSWORD', key: 'RConPassword' },
  },
};

export const chat = {
  // `say` shows a window over the whole screen.
  'ark-sa': { command: 'ServerChat {text}' },
  'ark-se': { command: 'ServerChat {text}' },
  // It drops everything after the first space.
  palworld: { command: 'Broadcast {text}', spaces: '_' },
  arma2: battleye,
  arma2oa: battleye,
  arma3: battleye,
  'dayz-original': battleye,
  humanitz: source('admin {text}', {
    files: ['HumanitZServer/GameServerSettings.ini'],
    port: { key: 'RCONPort' },
    password: { key: 'RCONPass' },
  }),
  insurgencysandstorm: source('say {text}', {
    files: unreal('Insurgency'),
    after: '[Rcon]',
    port: { key: 'ListenPort' },
    password: { key: 'Password' },
  }),
  mordhau: source('say {text}', {
    files: unreal('Mordhau'),
    port: { key: 'RconPort' },
    password: { key: 'RconPassword' },
  }),
  'operation-harsh-doorstop': source('AdminBroadcast {text}', variables),
  pixark: source('ServerChat {text}', {
    port: { variable: 'RCPORT' },
    password: { variable: 'ARK_ADMIN_PASSWORD' },
  }),
  'post-scriptum': source('AdminBroadcast {text}', variables),
  'squad-dedicated-server': source('AdminBroadcast {text}', {
    files: ['SquadGame/ServerConfig/Rcon.cfg'],
    port: { key: 'Port' },
    password: { key: 'Password' },
  }),
  'v-rising': source('announce {text}', {
    files: ['save-data/Settings/ServerHostSettings.json'],
    after: '"Rcon"',
    port: { key: 'Port' },
    password: { key: 'Password' },
  }),
};
