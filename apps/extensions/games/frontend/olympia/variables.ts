import type { z } from 'zod';
import type { serverVariableSchema } from '@/lib/schemas/server/startup.ts';
import type { Field, Label, Meaning } from './api.ts';

export type Variable = z.infer<typeof serverVariableSchema>;

/** German names for the variables that many eggs share. English ones come from the egg. */
const GERMAN: Record<string, string> = {
  SERVER_NAME: 'Servername',
  SRV_NAME: 'Servername',
  HOSTNAME: 'Servername',
  SERVER_HOSTNAME: 'Servername',
  SESSION_NAME: 'Servername',
  SERVER_DESCRIPTION: 'Beschreibung',
  DESCRIPTION: 'Beschreibung',
  MOTD: 'Willkommensnachricht',
  SERVER_MOTD: 'Willkommensnachricht',
  MAX_PLAYERS: 'Spielerplätze',
  MAXPLAYERS: 'Spielerplätze',
  SRV_MAX_PLAYERS: 'Spielerplätze',
  SERVER_MAXPLAYERS: 'Spielerplätze',
  PLAYERS: 'Spielerplätze',
  SLOTS: 'Spielerplätze',
  SERVER_PASSWORD: 'Passwort',
  SERVER_PASS: 'Passwort',
  SRV_PASSWORD: 'Passwort',
  SRV_PW: 'Passwort',
  PASSWORD: 'Passwort',
  ADMIN_PASSWORD: 'Admin-Passwort',
  SERVER_ADMIN_PASSWORD: 'Admin-Passwort',
  ARK_ADMIN_PASSWORD: 'Admin-Passwort',
  ADMIN_PASS: 'Admin-Passwort',
  RCON_PASS: 'RCON-Passwort',
  RCON_PASSWORD: 'RCON-Passwort',
  WORLD: 'Welt',
  WORLD_NAME: 'Name der Welt',
  LEVEL: 'Karte',
  MAP: 'Karte',
  MAP_NAME: 'Karte',
  SERVER_MAP: 'Karte',
  SRCDS_MAP: 'Karte',
  DEFAULT_MAP: 'Startkarte',
  WORLD_SEED: 'Seed der Welt',
  SEED: 'Seed',
  WORLD_SIZE: 'Größe der Welt',
  GAMEMODE: 'Spielmodus',
  GAME_MODE: 'Spielmodus',
  GAME_TYPE: 'Spieltyp',
  DIFFICULTY: 'Schwierigkeit',
  TICKRATE: 'Tickrate',
  PVP: 'PvP',
  ENABLE_RCON: 'RCON',
  BATTLE_EYE: 'BattlEye',
  BATTLEYE: 'BattlEye',
  PUBLIC: 'In der Serverliste',
  PUBLIC_SERVER: 'In der Serverliste',
  CROSSPLAY: 'Crossplay',
  MINECRAFT_VERSION: 'Minecraft-Version',
  MC_VERSION: 'Minecraft-Version',
  VANILLA_VERSION: 'Minecraft-Version',
  BEDROCK_VERSION: 'Bedrock-Version',
  SERVER_REGION: 'Region',
  REGION: 'Region',
  STEAM_ACC: 'Steam-Token des Servers',
  GSLT: 'Steam-Token des Servers',
  SAVE_NAME: 'Name des Spielstands',
  SAVE_INTERVAL: 'Speicherintervall',
  AUTOSAVE_INTERVAL: 'Speicherintervall',
};

/** How the server is installed, which nobody changes while playing. */
const TECHNICAL =
  /APPID|APP_ID|^AUTO_UPDATE$|BETA|WINE|PROTON|LD_LIBRARY|LD_PRELOAD|JARFILE|DL_|DOWNLOAD|VALIDATE|HASH|BUILD_NUMBER|BUILD_TYPE|LOADER|_FLAGS$|EXTRA_|ADDITIONAL|ADD_ARGS|ARGS$|PARAMS|STEAM_(USER|PASS|AUTH|SDK)|XVFB|DISPLAY|GITHUB|REPO|BRANCH|PACKAGE|_PORT$|^PORT|PORT$|_VERSION$|^VERSION$|CONFIG_FILE|FRAMEWORK|MODE_?ID|^MOD_IDS?$|UPDATE/;

export const isTechnical = (variable: Variable) => TECHNICAL.test(variable.envVariable);

const rule = (rules: string[], name: string) => {
  const found = rules.find((entry) => entry.startsWith(`${name}:`));
  return found?.slice(name.length + 1);
};

/** Makes a setting out of a startup variable. What it accepts is in its rules. */
export function fieldOf(variable: Variable, language: string, meaning?: Meaning): Field {
  const field = plainField(variable, language);
  if (!meaning) return field;
  const known = meaning.options && field.type !== 'switch' ? fitting(meaning.options, field) : undefined;
  return {
    ...field,
    // The words of an egg only help if there are no better ones.
    label: variable.nameTranslations?.[language] ?? meaning.label ?? field.label,
    help: meaning.help ?? (meaning.label ? undefined : field.help),
    unit: meaning.unit,
    ...(known && { options: known, type: 'select', free: meaning.free }),
  };
}

/** The options a game has names for, and those only the egg knows. */
function fitting(options: string[][], field: Field) {
  if (!field.options) return options;
  const allowed = field.options.map(([value]) => value);
  const named = options.filter(([value]) => allowed.includes(value));
  return [...named, ...field.options.filter(([value]) => !named.some(([known]) => known === value))];
}

function plainField(variable: Variable, language: string): Field {
  const { rules, envVariable: name } = variable;
  const german = variable.nameTranslations?.de ?? GERMAN[name];
  const own = variable.nameTranslations?.[language];
  const label: Label = own ?? (german ? [variable.name, german] : variable.name);
  const field: Field = {
    key: `env:${name}`,
    type: 'text',
    source: variable.isEditable ? 'variable' : 'fixed',
    variable: name,
    value: variable.value,
    label,
    help: variable.descriptionTranslations?.[language] || variable.description || undefined,
    default: variable.defaultValue ?? undefined,
  };

  const options = rule(rules, 'in')
    ?.split(',')
    .map((option) => option.replace(/^"|"$/g, ''));
  const pair = options?.length === 2 ? [...options].sort().join() : null;
  if (rules.includes('boolean') || rules.includes('bool'))
    return { ...field, type: 'switch', bools: boolsOf(variable) };
  if (pair === '0,1') return { ...field, type: 'switch', bools: ['0', '1'] };
  if (pair === 'false,true') return { ...field, type: 'switch', bools: ['false', 'true'] };
  if (options) return { ...field, type: 'select', options: options.map((option) => [option, option || '–']) };
  if (rules.some((entry) => /^(integer|int|numeric|num)$/.test(entry))) {
    const between = rule(rules, 'between')?.split(',').map(Number);
    const limit = (name: string, at: number) =>
      between?.[at] ?? (rule(rules, name) ? Number(rule(rules, name)) : undefined);
    return { ...field, type: 'number', min: limit('min', 0), max: limit('max', 1) };
  }
  if (variable.isSecret || /PASS|TOKEN|SECRET|GSLT|STEAM_ACC/.test(name)) return { ...field, type: 'password' };
  return field;
}

/** `boolean` accepts both ways to write it, so the one that is already used stays. */
const boolsOf = (variable: Variable): [string, string] =>
  /^(true|false)$/.test(variable.value || (variable.defaultValue ?? '')) ? ['false', 'true'] : ['0', '1'];
