import type { Scene } from '../types.ts';
import { createMatcher } from '../match.ts';
import { machines } from './machines.ts';
import { minecraft } from './minecraft.ts';
import { shooters } from './shooters.ts';
import { fallback, software, temple } from './software.ts';
import { survival } from './survival.ts';

export interface SceneGroup {
  id: string;
  label: string;
  scenes: readonly Scene[];
}

export const GROUPS: readonly SceneGroup[] = [
  { id: 'minecraft', label: 'Minecraft', scenes: minecraft },
  { id: 'survival', label: 'Survival and adventure', scenes: survival },
  { id: 'shooters', label: 'Shooters and battles', scenes: shooters },
  { id: 'machines', label: 'Driving, factories, space and arcade', scenes: machines },
  { id: 'software', label: 'Software, bots and languages', scenes: software },
];

/** Order matters for the matcher: "Rust" is the game unless the egg says otherwise. */
export const SCENES: readonly Scene[] = [...GROUPS.flatMap((group) => group.scenes), fallback];

const byId = new Map(SCENES.map((scene) => [scene.id, scene]));

export const sceneById = (id: string): Scene | null => byId.get(id) ?? null;

export const matchScene = createMatcher(SCENES.filter((scene) => scene !== fallback));

export const FALLBACK_SCENE = fallback;
export const TEMPLE_SCENE = temple;
