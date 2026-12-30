import update from 'immutability-helper';
import type { Board, Item, LinkedLane } from 'src/model/types';

import * as core from '../../packages/core/src/linkedLanes';

export {
  SELF_TOKEN,
  cardRef,
  readLinkedLanes,
  refFile,
  renameLinkedLane,
  renameLinkedSourceLane,
  retargetLinkedFile,
  setLaneSources,
} from '../../packages/core/src/linkedLanes';

export type LaneEntry = core.LaneEntry<Item>;
export type LinkedItems = core.LinkedItems<Item>;
export type ResolvedLaneSource = core.ResolvedLaneSource<Item>;
export const mergeLane = core.mergeLane<Item>;

/** Keep the `linked-lanes` entry of an own lane when the lane is renamed. */
export function followLaneRename(board: Board, from: string, to: string): Board {
  if (from && from !== to && board.data.settings['completion-destination'] === from) {
    board = update(board, { data: { settings: { 'completion-destination': { $set: to } } } });
  }
  const linked = board.data.settings['linked-lanes'];
  if (!linked || from === undefined || from === to) return board;

  const next = core.renameLinkedLane(linked, from, to);
  if (next === linked) return board;
  return update(board, { data: { settings: { 'linked-lanes': { $set: next } } } });
}

export type GetBoard = (file: string) => Board | undefined;

function loadedBoards(entries: (LinkedLane | undefined)[], getBoard: GetBoard) {
  const files = new Set(
    entries.flatMap((entry) => entry?.sources?.map((source) => source.file) ?? [])
  );
  const result = new Map<string, Board>();
  for (const file of files) {
    const board = getBoard(file);
    if (board) result.set(file, board);
  }
  return result;
}

/** Snapshot each loaded source once for the requested lanes. */
export function linkedBoards(
  board: Board,
  getBoard: GetBoard,
  indices?: number[]
): Map<string, Board> {
  const linked = core.readLinkedLanes(board.data.settings);
  const lanes = indices ? indices.map((index) => board.children[index]) : board.children;
  return loadedBoards(
    lanes.map((lane) => lane && linked[lane.data.title]),
    getBoard
  );
}

/** The loaded lanes that the setting points at, skipping missing boards and lanes. */
export function resolveLaneSources(
  linked: LinkedLane | undefined,
  getBoard: GetBoard
): ResolvedLaneSource[] {
  return core.resolveLaneSources(linked, loadedBoards([linked], getBoard));
}

/** The combined list for a visible lane, or null when no linked source resolves. */
export function laneEntries(
  board: Board,
  laneIndex: number,
  getBoard: GetBoard,
  idOf?: (item: Item) => string | undefined
): LaneEntry[] | null {
  return core.laneEntries(board, laneIndex, linkedBoards(board, getBoard, [laneIndex]), idOf);
}
