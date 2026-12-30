import type { Board } from 'src/model/types';

import { boardEpics } from './cardEpics';
import { isActiveBlocker, resolveRelations } from './cardRelations';

/** Compare the two policies without modifying settings or recording a board edit. */
export function archiveImpact(board: Board) {
  const open = new Set(
    board.data.archive.filter(
      (item) => !(board.data.doneMarks?.includes(item.data.checkChar) ?? item.data.checked)
    )
  );
  const result = { unfinished: open.size, epics: 0, blocked: 0 };
  if (!open.size) return result;
  for (const epic of boardEpics(board)) {
    if (epic.members.some((m) => open.has(m.item))) result.epics++;
  }
  for (const lane of board.children) {
    for (const item of lane.children) {
      const relations = resolveRelations(board, item);
      // Show how many cards gain a blocked indicator, even if several blockers return.
      if (
        relations.some((r) => !r.otherBoard && isActiveBlocker({ ...r, separateArchive: true })) &&
        !relations.some((r) => isActiveBlocker(r.otherBoard ? r : { ...r, separateArchive: false }))
      )
        result.blocked++;
    }
  }
  return result;
}
