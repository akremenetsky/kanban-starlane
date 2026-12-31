import type { EntityData, Path } from 'src/dnd/types';
import { DataTypes, Item } from 'src/model/types';

import { insertCards } from '../../packages/core/src/creation';
import { toOwnSlot } from '../../packages/core/src/linkedDrop';
import { laneEntries } from '../../packages/core/src/linkedLanes';
import { statusOccurrences } from '../../packages/core/src/statusRouting';
import type { StateManager } from './StateManager';
import { newBlockId, reservedBlockIds } from './cardHistory';
import { resolveToggle } from './completion';
import { GetBoard, linkedBoards } from './linkedLanes';

/** Insert externally dropped content into the displayed board in a single revision. */
export function insertExternalCards(
  manager: StateManager,
  path: Path,
  target: EntityData,
  content: string[],
  getBoard: GetBoard
): boolean {
  const board = manager.state;
  const revision = manager.data;
  const [index, displaySlot] = path;
  const lane = board?.children[index];
  if (
    !lane ||
    manager.loadingBoard ||
    manager.hasError() ||
    !content?.length ||
    content.some((title) => typeof title !== 'string' || !title.trim())
  )
    return false;

  const sources = linkedBoards(board, getBoard, [index]);
  const own = toOwnSlot(board, path, sources);
  if (!own) return false;
  let slot = own[1];
  if (path.length === 1) {
    if (
      target.type !== DataTypes.Lane ||
      !target.accepts.includes(DataTypes.Item) ||
      target.id !== lane.id ||
      !('data' in target) ||
      target.data !== lane.data
    )
      return false;
    const method = manager.getSetting('new-card-insertion-method');
    slot = method === 'prepend' || method === 'prepend-compact' ? 0 : lane.children.length;
  } else {
    const entries = laneEntries(board, index, sources);
    if (target.type === DataTypes.Item) {
      const item = entries ? entries[displaySlot]?.item : lane.children[slot];
      if (!item || item.id !== target.id || !('data' in target) || item.data !== target.data)
        return false;
    } else if (target.type !== 'placeholder' || displaySlot !== (entries ?? lane.children).length)
      return false;
  }

  const current = () =>
    manager.state === board &&
    manager.data === revision &&
    !manager.loadingBoard &&
    !manager.hasError();
  const items: Item[] = [];
  for (const title of content) {
    let item = manager.getNewItem(title, ' ');
    if (!current()) return false;
    if (lane.data.shouldMarkItemsComplete) {
      const result = resolveToggle(manager, item, true);
      if (!result || !current()) return false;
      // External content creates one card per title. There is no source lane for a successor.
      const occurrences = statusOccurrences(item, result, board.children);
      if (!occurrences) return false;
      item = occurrences[result.original];
    }
    items.push(item);
  }
  const children = insertCards(
    board.children,
    index,
    slot,
    items,
    reservedBlockIds(board),
    newBlockId
  );
  if (children === board.children || !current()) return false;
  for (const [file, source] of sources) if (getBoard(file) !== source) return false;
  manager.setState({ ...board, children });
  return !manager.hasError();
}
