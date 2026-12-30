import type { ZeusModule } from '../core/types.ts';
import { ai } from './ai/index.tsx';
import { appearance } from './appearance/index.tsx';
import { avatars } from './avatars/index.tsx';
import { hypnos } from './hypnos/index.tsx';
import { olympia } from './olympia/index.tsx';
import { roles } from './roles/index.tsx';
import { updates } from './updates/index.tsx';

/** The features of Zeus. Add a folder next to `appearance` and list it here. */
export const modules: readonly ZeusModule[] = [appearance, avatars, ai, olympia, hypnos, roles, updates];
