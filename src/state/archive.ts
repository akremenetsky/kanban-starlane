import { Board, Item } from 'src/model/types';
import { moment } from 'src/shared/moment';

import { ArchiveRequest, archiveCards } from '../../packages/core/src/archive';
import type { StateManager } from './StateManager';

/** Apply the owning board's date settings without changing the stored checkbox mark. */
export function archiveSelection(
  manager: StateManager,
  board: Board,
  request: ArchiveRequest
): Board {
  const stamp = (item: Item) => {
    const parts = [moment().format(manager.getSetting('archive-date-format'))];
    const separator = manager.getSetting('archive-date-separator');
    if (separator) parts.push(separator);
    parts.push(item.data.titleRaw);
    if (manager.getSetting('append-archive-date')) parts.reverse();
    return manager.updateItemContent(item, parts.join(' '));
  };
  const result = archiveCards(
    board.children,
    board.data.archive,
    request,
    manager.getSetting('archive-with-date') ? stamp : undefined
  );
  return result
    ? { ...board, children: result.lanes, data: { ...board.data, archive: result.archive } }
    : board;
}
