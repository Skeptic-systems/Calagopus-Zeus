import { ZeusExtension } from '../core/extension.ts';
import { olympia } from '../modules/olympia/index.tsx';
import { schedules } from '../modules/schedules/index.tsx';

/** What Zeus knows about games. */
export default new ZeusExtension([olympia, schedules]);
