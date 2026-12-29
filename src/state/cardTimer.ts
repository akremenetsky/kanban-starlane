import { Board, CardEvent, Item } from 'src/model/types';

import { timerState } from '../../packages/core/src/planning';
import { historyTimestamp, placements, withBlockIds } from './cardHistory';

/** Apply an explicit intent to the live card, allocating its block ID in the same edit. */
export function setCardTimer(
  current: Board,
  item: Item,
  running: boolean,
  at = historyTimestamp()
): Board {
  if (current.data.historyRaw !== undefined) return current;
  const {
    board,
    ids: [id],
  } = withBlockIds(current, [item]);
  if (!id || placements(board).filter((p) => p.item.data.blockId === id).length !== 1)
    return current;
  const history = board.data.history ?? {};
  const events = Object.prototype.hasOwnProperty.call(history, id) ? history[id] : [];
  const previous = timerState(events).running;
  if (running === (previous !== undefined) || (previous !== undefined && Date.parse(at) < previous))
    return current;
  const event: CardEvent = { at, type: running ? 'timer-start' : 'timer-stop' };
  return { ...board, data: { ...board.data, history: { ...history, [id]: [...events, event] } } };
}
