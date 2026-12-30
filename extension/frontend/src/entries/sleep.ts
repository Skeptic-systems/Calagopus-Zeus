import { ZeusExtension } from '../core/extension.ts';
import { hypnos } from '../modules/hypnos/index.tsx';

/** Puts servers without players to sleep. */
export default new ZeusExtension([hypnos]);
