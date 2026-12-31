import { ZeusExtension } from '../../../../core/frontend/extension.ts';
import { hypnos } from './hypnos/index.tsx';

/** Puts servers without players to sleep. */
export default new ZeusExtension([hypnos]);
