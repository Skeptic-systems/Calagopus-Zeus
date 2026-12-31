import type { Scene } from '../scenes/types.ts';
import { type Library, useLibrary } from '../scenes/ui/library.ts';
import { type EggCard, usePanelAppearance } from './look.ts';
import { usePanelPicture } from './pictures.ts';

export interface EggLook {
  scene: Scene;
  tone: string;
  picture: string | null;
}

/** What an admin picked wins, then the name of the egg decides, then the scene for everything else. */
export function resolveEgg(library: Library, name: string, card: EggCard | undefined): Omit<EggLook, 'picture'> {
  const scene =
    (card?.scene ? library.sceneById(card.scene) : null) ?? library.matchScene(name) ?? library.FALLBACK_SCENE;
  return { scene, tone: card?.tone ?? scene.tone };
}

/** `null` until the scenes are loaded. */
export function useEggLook(egg: { uuid: string; name: string } | null | undefined): EggLook | null {
  const library = useLibrary();
  const { eggs } = usePanelAppearance();
  const picture = usePanelPicture(egg?.uuid ?? null);

  if (!library || !egg) return null;
  return { ...resolveEgg(library, egg.name, eggs[egg.uuid]), picture };
}
