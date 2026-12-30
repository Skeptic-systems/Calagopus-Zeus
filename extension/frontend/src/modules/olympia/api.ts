import { axiosInstance, httpErrorToHuman } from '@/api/axios.ts';
import translations from '../../translations.ts';

/** One text for everybody, or English and German. */
export type Label = string | [string, string];

export interface GameAction {
  id: string;
  label: Label | null;
  danger: boolean;
  /** Wants to know which player. */
  player: boolean;
  /** Wants a text. */
  text: boolean;
  /** Only works with the number of the player, the name is not enough. */
  numbered: boolean;
}

/** What a startup variable means in a game. */
export interface Meaning {
  label?: Label;
  help?: Label;
  unit?: Label;
  options?: string[][];
  /** Other values are fine as well. */
  free: boolean;
}

/** Starts the world over. */
export interface Reset {
  id: string;
  label: Label;
  text: Label;
  /** The variable that makes a new map. */
  seed: string | null;
}

export type ListId = 'admins' | 'whitelist' | 'bans';

export interface Game {
  id: string;
  name: string;
  query: boolean;
  settings: boolean;
  /** Opens the game and joins. */
  connect: string | null;
  address: string | null;
  /** What players enter to join. */
  code: { label: Label; value: string } | null;
  /** What to do so that the game tells who is playing. */
  hint: Label | null;
  mods: boolean;
  variables: Record<string, Meaning>;
  resets: Reset[];
  actions: GameAction[];
  lists: { id: ListId; hint: Label | null }[];
}

export interface GameInfo {
  enabled: boolean;
  game: Game | null;
}

export interface Player {
  name: string;
  id?: string;
  /** Seconds since the player joined. */
  time?: number;
  score?: number;
  ping?: number;
}

export interface GameStatus {
  name: string;
  players: number;
  max: number;
  bots: number;
  map: string;
  version: string;
  list: Player[];
}

export type FieldType = 'switch' | 'number' | 'text' | 'select' | 'password' | 'list';
export type FieldValue = string | string[];

export interface Field {
  key: string;
  type: FieldType;
  /** Where the value has to be changed. `fixed` ones belong to the panel. */
  source: 'file' | 'variable' | 'fixed';
  variable?: string;
  file?: string;
  value: FieldValue | null;
  label: Label;
  help?: Label;
  unit?: Label;
  /** How off and on are written. */
  bools?: [string, string];
  /** Value, English and maybe German. */
  options?: string[][];
  /** The options are only suggestions. */
  free?: boolean;
  min?: number;
  max?: number;
  lines?: number;
  default?: string;
}

export interface FieldGroup {
  label: Label;
  fields: Field[];
}

export interface GameFile {
  id: string;
  path: string;
  missing: boolean;
  create: boolean;
  /** The game writes it when it stops, which undoes every change made while it runs. */
  exclusive: boolean;
}

export interface GameConfig {
  groups: FieldGroup[];
  files: GameFile[];
}

export interface GameList {
  entries: string[];
  path: string | null;
  /** Works while the server is off. */
  editable: boolean;
}

/** A place for mods or plugins on a server. */
export interface Shelf {
  id: 'mods' | 'plugins';
  source: keyof typeof STORES;
  missing: 'variable' | 'framework' | 'bepinex' | 'install' | null;
  /** Rust can switch its support for plugins on. */
  switchable: boolean;
  /** The game downloads what is in this startup variable on its own. */
  variable: string | null;
  /** Everybody who joins needs the same. */
  shared: boolean;
  loader: string | null;
  version: string | null;
  /** Without a version of the game nothing fits. */
  versioned: boolean;
  searchable: boolean;
}

export const STORES = {
  modrinth: 'Modrinth',
  umod: 'uMod',
  thunderstore: 'Thunderstore',
  ficsit: 'ficsit.app',
  workshop: 'Steam Workshop',
  curseforge: 'CurseForge',
};

export interface Mod {
  id: string;
  name: string;
  summary: string;
  icon: string | null;
  author: string | null;
  downloads: number | null;
  page: string | null;
  version: string | null;
}

export interface InstalledMod extends Mod {
  key: string;
  newer: string | null;
}

export interface OlympiaSettings {
  enabled: boolean;
  /** Games picked by hand, `none` for eggs without one. */
  eggs: Record<string, string>;
  /** The default schedules may give a server more room for backups. */
  raise_backup_limit: boolean;
}

export interface OlympiaOverview {
  settings: OlympiaSettings;
  /** There is a key for CurseForge. */
  curseforge: boolean;
  eggs: { uuid: string; name: string; nest: string; detected: string | null }[];
  games: { id: string; name: string; settings: number; query: boolean; actions: number; lists: number }[];
}

export const queries = {
  game: (server: string) => ['zeus', 'olympia', server, 'game'],
  players: (server: string) => ['zeus', 'olympia', server, 'players'],
  config: (server: string) => ['zeus', 'olympia', server, 'config'],
  variables: (server: string) => ['zeus', 'olympia', server, 'variables'],
  shelves: (server: string) => ['zeus', 'olympia', server, 'shelves'],
  installed: (server: string, shelf: string) => ['zeus', 'olympia', server, 'installed', shelf],
  list: (server: string, list: string) => ['zeus', 'olympia', server, 'list', list],
  admin: ['zeus', 'olympia', 'admin'],
};

/** A mod may bring many others along. */
const INSTALL_PATIENCE = 900_000;

const at = (server: string) => `/api/client/servers/${server}/zeus/olympia`;
const get = async <T>(url: string, params?: object): Promise<T> => (await axiosInstance.get(url, { params })).data;

export const getGame = (server: string) => get<GameInfo>(at(server));
export const getPlayers = async (server: string) =>
  (await get<{ status: GameStatus | null }>(`${at(server)}/players`)).status;
export const getConfig = (server: string) => get<GameConfig>(`${at(server)}/settings`);
/** With `check` nothing is written, it only fails if saving would. */
export const saveConfig = (server: string, values: Record<string, FieldValue>, check = false) =>
  axiosInstance.put(`${at(server)}/settings`, { values, check });
export const runAction = (server: string, action: string, data: { player?: string; id?: string; text?: string }) =>
  axiosInstance.post(`${at(server)}/actions/${action}`, data);
export const getList = (server: string, list: string) => get<GameList>(`${at(server)}/lists/${list}`);
export const changeList = async (
  server: string,
  list: string,
  change: { add: string } | { remove: string },
): Promise<{ sent: boolean }> => (await axiosInstance.post(`${at(server)}/lists/${list}`, change)).data;
export const getShelves = async (server: string) => (await get<{ shelves: Shelf[] }>(`${at(server)}/mods`)).shelves;
export const getInstalled = async (server: string, shelf: string, version?: string) =>
  (await get<{ items: InstalledMod[] }>(`${at(server)}/mods/${shelf}`, { version })).items;
export const searchMods = (server: string, shelf: string, params: { q: string; page: number; version?: string }) =>
  get<{ items: Mod[]; more: boolean }>(`${at(server)}/mods/${shelf}/search`, params);
export const installMod = async (
  server: string,
  shelf: string,
  mod: { id: string; version?: string },
): Promise<{ installed: string[]; missing: string[] }> =>
  (await axiosInstance.post(`${at(server)}/mods/${shelf}`, mod, { timeout: INSTALL_PATIENCE })).data;
export const removeMod = (server: string, shelf: string, key: string) =>
  axiosInstance.post(`${at(server)}/mods/${shelf}/remove`, { key });
export const resetGame = async (server: string, reset: string): Promise<number> =>
  (await axiosInstance.post(`${at(server)}/resets/${reset}`)).data.removed;

const ADMIN = '/api/admin/zeus/olympia';
export const getOverview = () => get<OlympiaOverview>(ADMIN);
/** The key is only sent if it changes, and never comes back. */
export const updateSettings = async (
  settings: OlympiaSettings,
  curseforgeKey?: string,
): Promise<Pick<OlympiaOverview, 'settings' | 'curseforge'>> =>
  (await axiosInstance.put(ADMIN, { ...settings, curseforge_key: curseforgeKey })).data;

/** The reasons the panel gives for single settings, by their key. */
export function fieldProblems(err: unknown): Record<string, string> {
  const fields = (err as { response?: { data?: { fields?: Record<string, string> } } })?.response?.data?.fields;
  const { t } = translations.getTranslations();
  const known: Record<string, string> = {
    'this value is not allowed': t('olympia.errors.value', {}),
    'the file cannot hold this value': t('olympia.errors.value', {}),
    'the file does not exist yet': t('olympia.errors.missing', {}),
    'the file has no place for this setting yet': t('olympia.errors.place', {}),
    'this setting is not in the file': t('olympia.errors.place', {}),
    'this setting is set by the panel': t('olympia.settings.fixed', {}),
  };
  return Object.fromEntries(Object.entries(fields ?? {}).map(([key, text]) => [key, known[text] ?? text]));
}

export function problem(err: unknown): string {
  const text = httpErrorToHuman(err);
  const { t } = translations.getTranslations();
  if (/has to run for this/i.test(text)) return t('olympia.errors.offline', {});
  if (/cannot be used in a command|entry is not allowed/i.test(text)) return t('olympia.errors.text', {});
  if (/some settings could not be saved/i.test(text)) return t('olympia.errors.fields', {});
  if (/has to be off for this/i.test(text)) return t('olympia.errors.online', {});
  if (/store does not answer/i.test(text)) return t('olympia.errors.store', {});
  if (/store does not know this mod/i.test(text)) return t('olympia.errors.unknownMod', {});
  if (/no version for this server/i.test(text)) return t('olympia.errors.noFit', {});
  if (/store wants a key/i.test(text)) return t('olympia.errors.key', {});
  if (/needs too many others/i.test(text)) return t('olympia.errors.tooMany', {});
  if (/still being installed/i.test(text)) return t('olympia.errors.busy', {});
  if (/may not replace files/i.test(text)) return t('olympia.errors.replace', {});
  return text;
}
