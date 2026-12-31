import type { Board, CardEvent, Item } from 'src/model/types';

import { setCardTimer as changeTimer } from '../../packages/core/src/planning/timers';
import { historyTimestamp, newBlockId, placements, withBlockId } from './cardHistory';

/** Apply the timer event and any first block ID together on the owning board. */
export function setCardTimer(
  current: Board,
  item: Item,
  running: boolean,
  at = historyTimestamp(),
  options: { enabled?: boolean; expectedTimer?: CardEvent | null } = {}
): Board {
  const { enabled = current.data.settings['card-history'] !== false, expectedTimer } = options;
  const result = changeTimer(
    placements(current),
    item,
    current.data,
    { running, at, enabled, expectedTimer },
    newBlockId
  );
  if (!result) return current;
  const { placement, blockId, history } = result;
  const board =
    placement.item.data.blockId === blockId ? current : withBlockId(current, placement, blockId);
  return { ...board, data: { ...board.data, history } };
}
