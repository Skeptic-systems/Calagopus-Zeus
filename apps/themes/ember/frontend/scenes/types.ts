import type { Kit } from './kit.ts';

/** What the air around an island looks like while the server is running. */
export type Sky =
  | 'glow'
  | 'beam'
  | 'fog'
  | 'smoke'
  | 'aurora'
  | 'rays'
  | 'rings'
  | 'halo'
  | 'storm'
  | 'rain'
  | 'snow'
  | 'embers'
  | 'moon'
  | 'sun'
  | 'grid'
  | 'speed'
  | 'nebula'
  | 'deep'
  | 'toxic';

export interface Scene {
  /** Stable id. It is stored in the panel settings, so never rename one. */
  id: string;
  label: string;
  /** Light colour as #RRGGBB. */
  tone: string;
  sky: Sky;
  /** Names of the eggs that show this scene, see `match.ts` for how they are compared. */
  eggs: string[];
  build(kit: Kit): void;
}

export const scene = (
  id: string,
  label: string,
  tone: string,
  sky: Sky,
  eggs: string[],
  build: (k: Kit) => void,
): Scene => ({
  id,
  label,
  tone,
  sky,
  eggs,
  build,
});
