import update from 'immutability-helper';
import { Path } from 'src/dnd/types';
import { Board } from 'src/model/types';

import {
  LinkedDropPlan,
  toOwnSlot as ownSlot,
  planLinkedDrop as plan,
  resolveDisplayPath as resolvePath,
} from '../../packages/core/src/linkedDrop';
import { setLinkedOrders } from '../../packages/core/src/linkedLanes';
import { newBlockId, placements, reservedBlockIds, withBlockId } from './cardHistory';
import { GetBoard, laneEntries, linkedBoards, readLinkedLanes } from './linkedLanes';

export type { FileMove, LinkedDropPlan } from '../../packages/core/src/linkedDrop';

/** Whether the lane at `laneIndex` shows cards of other boards. */
export function isMixedLane(board: Board, laneIndex: number, getBoard: GetBoard) {
  return !!laneEntries(board, laneIndex, getBoard);
}

/** The visible card addressed in its owning file, or null for a stale path. */
export function resolveDisplayPath(board: Board, path: Path, getBoard: GetBoard) {
  return resolvePath(board, path, linkedBoards(board, getBoard, [path[0]]));
}

/** Convert a visible drop slot to a position among own cards. */
export function toOwnSlot(board: Board, path: Path, getBoard: GetBoard) {
  return ownSlot(board, path, linkedBoards(board, getBoard, [path[0]]));
}

/** Plan a drop against one snapshot of each source and its reserved block IDs. */
export function planLinkedDrop(
  board: Board,
  getBoard: GetBoard,
  drag: Path,
  drop: Path,
  allocate: (used: Set<string>) => string = newBlockId
): LinkedDropPlan | null {
  const boards = linkedBoards(board, getBoard, [drag[0], drop[0]]);
  return plan(board, boards, drag, drop, (file) => reservedBlockIds(boards.get(file)), allocate);
}

/** Tasks can insert a successor during completion, shifting the simulated paths. */
export function applyBlockIds(board: Board, ids: LinkedDropPlan['blockIds']): Board {
  if (!ids.length) return board;
  const all = placements(board);
  const used = reservedBlockIds(board);
  let next = board;
  for (const { itemId, id } of ids) {
    const found = all.filter((p) => p.item.id === itemId);
    const [p] = found;
    if (found.length !== 1 || p.laneIndex < 0 || p.item.data.blockId || used.has(id)) continue;
    next = withBlockId(next, p, id);
    used.add(id);
  }
  return next;
}

/** Store new combined orders in the board's `linked-lanes` setting. */
export function applyOrders(board: Board, orders: Record<string, string[]>): Board {
  const linked = readLinkedLanes(board.data.settings);
  const next = setLinkedOrders(linked, orders);
  return next === linked
    ? board
    : update(board, { data: { settings: { 'linked-lanes': { $set: next } } } });
}
