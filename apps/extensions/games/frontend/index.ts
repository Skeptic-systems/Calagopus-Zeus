import { ZeusExtension } from '../../../../core/frontend/extension.ts';
import { olympia } from './olympia/index.tsx';
import { schedules } from './schedules/index.tsx';

/** What Zeus knows about games. */
export default new ZeusExtension([olympia, schedules]);
