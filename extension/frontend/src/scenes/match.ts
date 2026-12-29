import type { Scene } from './types.ts';

/** "Valheim  BepINex" and "valheim-bepinex" are the same egg. */
export const normalize = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9#+]+/g, ' ')
    .trim();

/** Words that say how something is run, not what it is. */
const NOISE =
  /\b(arm64|arm|amd64|x64|x86|wine|proton|docker|dedicated|server|servers|egg|generic|linux|windows|legacy|beta|experimental|latest|by|the)\b/g;

const reduce = (name: string) => normalize(name).replace(NOISE, ' ').replace(/\s+/g, ' ').trim();

export type Matcher = (eggName: string) => Scene | null;

/**
 * Finds the scene of an egg by its name:
 * the exact name first, then the name without words such as "server" or "arm64",
 * then the longest known name that the egg name contains as whole words.
 */
export function createMatcher(scenes: readonly Scene[]): Matcher {
  const exact = new Map<string, Scene>();
  const reduced = new Map<string, Scene>();

  for (const scene of scenes) {
    for (const name of [...scene.eggs, scene.label]) {
      const full = normalize(name);
      if (!exact.has(full)) exact.set(full, scene);
      const short = reduce(name);
      if (short && !reduced.has(short)) reduced.set(short, scene);
    }
  }

  const byLength = [...reduced.entries()].filter(([name]) => name.length > 3).sort((a, b) => b[0].length - a[0].length);

  return (eggName) => {
    const full = normalize(eggName);
    const short = reduce(eggName);
    const direct = exact.get(full) ?? reduced.get(short);
    if (direct) return direct;

    const padded = ` ${short} `;
    return byLength.find(([name]) => padded.includes(` ${name} `))?.[1] ?? null;
  };
}
