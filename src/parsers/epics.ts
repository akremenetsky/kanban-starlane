import { EPICS_BLOCK_MARKER } from 'src/constants';
import { Board, CardEpics } from 'src/model/types';

import { isEpics } from '../../packages/core/src/metadata';
import { jsonBlock } from './helpers/jsonBlock';

const epicsBlock = jsonBlock(EPICS_BLOCK_MARKER, (v): v is CardEpics => isEpics(v));

/** Read the epics block. Unreadable JSON is kept as `raw` so saving does not lose it. */
export function extractEpics(md: string): { epics?: CardEpics; raw?: string } {
  const { value, raw } = epicsBlock.extract(md);
  return value ? { epics: value } : { raw };
}

/** The markdown without the epics block (so it is never mistaken for the settings). */
export function withoutEpicsBlock(md: string) {
  return epicsBlock.strip(md);
}

export function isEpicsBlockStart(text: string) {
  return epicsBlock.isStart(text);
}

/** The epics block with a leading blank line, or '' when the board has no epics. */
export function epicsToCodeblock(board: Board): string {
  return epicsBlock.toCodeblock(board.data.epics, board.data.epicsRaw);
}
