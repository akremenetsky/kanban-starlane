/**
 * Epics of one board: an epic is a card that groups other cards of the board. Stored by the
 * epic card's block id with its colour and members' block ids. A card belongs to at most one
 * epic, an epic never belongs to one, and an epic has no size of its own.
 */
import type { Board, CardSize, EpicColor, Item } from 'src/model/types';

import { countsAsDone } from '../../packages/core/src/cards';
import type { CrossMembership } from '../../packages/core/src/crossBoardCards';
import {
  type EpicAction,
  type EpicProgress,
  nextEpicColor as chooseColor,
  editEpics,
  epicProgress as progress,
  resolveEpics,
} from '../../packages/core/src/epics';
import { currentCard, placements, withBlockIds } from './cardHistory';
import { crossView } from './crossBoardIndex';

export type { CrossMembership } from '../../packages/core/src/crossBoardCards';

export { type EpicProgress, epicSizes, isEpicColor } from '../../packages/core/src/epics';

/** A card of an epic, where it is now. */
export interface EpicMember {
  board?: string;
  cross?: CrossMembership;
  item: Item;
  archived: boolean;
  separateArchive?: boolean;
  doneMarks?: readonly string[];
  laneTitle?: string;
}

export interface ResolvedEpic {
  weights?: Record<CardSize, number>;
  board?: string;
  cross?: CrossMembership;
  /** Block id of the epic card. */
  id: string;
  item: Item;
  color: EpicColor;
  archived: boolean;
  members: EpicMember[];
}

interface EpicIndex {
  /** By the epic card's block id. */
  epics: Map<string, ResolvedEpic>;
  /** Epic block id by member block id. */
  memberOf: Map<string, string>;
}

const indexCache = new WeakMap<Board, EpicIndex>();

/**
 * Epics resolved against the cards on the board, once per board state. Dangling ids are
 * skipped; a card listed in two epics belongs to the first; an epic listed as a member is not.
 */
function epicIndex(board: Board): EpicIndex {
  const cached = indexCache.get(board);
  if (cached) return cached;

  const index = resolveEpics(
    board.data.epics ?? {},
    placements(board).map(({ item, laneIndex, laneTitle }) => ({
      item,
      archived: laneIndex < 0,
      laneTitle,
      doneMarks: board.data.doneMarks,
      separateArchive: board.data.settings['separate-archive'] === true,
    }))
  );
  indexCache.set(board, index);
  return index;
}

/** The epic this card is, or undefined. */
export function epicOfCard(board: Board, item: Item): ResolvedEpic | undefined {
  const id = item.data.blockId;
  if (!id || !board.data.epics) return;
  const local = epicIndex(board).epics.get(id);
  const remote = crossView(board)?.members.get(id);
  return local && remote ? { ...local, members: local.members.concat(remote) } : local;
}

export function isEpic(board: Board, item: Item): boolean {
  return !!epicOfCard(board, item);
}

/** The epic the card belongs to, or undefined. */
export function epicOfMember(board: Board, item: Item): ResolvedEpic | undefined {
  const id = item.data.blockId;
  if (!id) return;
  const parent = crossView(board)?.parents.get(id);
  if (parent) {
    const owner = epicOfCard(parent.board, parent.item);
    if (owner)
      return {
        ...owner,
        board: parent.board === board ? undefined : parent.edge.epic.board,
        cross: parent.edge,
        weights: parent.weights,
      };
  }
  if (!board.data.epics) return;
  const { epics, memberOf } = epicIndex(board);
  const epicId = memberOf.get(id);
  return epicId ? epicOfCard(board, epics.get(epicId).item) : undefined;
}

/** The board's epics in file order (lanes, then the archive). */
export function boardEpics(board: Board): ResolvedEpic[] {
  if (!board.data.epics) return [];
  return placements(board)
    .map((p) => epicOfCard(board, p.item))
    .filter((e): e is ResolvedEpic => !!e);
}

/**
 * The cards whose size counts in a total: epics are left out (their cards are counted). Each
 * card is checked on its own board (a linked lane mixes boards; block ids are only unique per
 * board); `board` is undefined when that board has epics switched off.
 */
export function sizedCards(cards: { item: Item; board: Board | undefined }[]): Item[] {
  return cards.filter(({ item, board }) => !board || !isEpic(board, item)).map((c) => c.item);
}

/** Archive semantics belong to the owning board. */
export function isMemberDone(m: EpicMember): boolean {
  return countsAsDone(
    m.doneMarks?.includes(m.item.data.checkChar) ?? m.item.data.checked,
    m.archived,
    !!m.separateArchive
  );
}

/** Resolve the owner's Tasks statuses before counting members and weights. */
export function epicProgress(epic: ResolvedEpic, weights: Record<CardSize, number>): EpicProgress {
  return progress(
    epic.members.map((member) => ({
      done: isMemberDone(member),
      size: member.item.data.metadata.size,
    })),
    weights
  );
}

/** The palette colour used by the fewest live epics, the earliest one on a tie. */
export function nextEpicColor(board: Board): EpicColor {
  return chooseColor(boardEpics(board).map((epic) => epic.color));
}

function applyEpic(board: Board, action: EpicAction): Board {
  const ids = placements(board).flatMap(({ item }) =>
    item.data.blockId ? [item.data.blockId] : []
  );
  const epics = editEpics(board.data, ids, action);
  return epics ? { ...board, data: { ...board.data, epics } } : board;
}

// Only a successful promotion or membership change may assign a new persistent ID.
function assignEpic(board: Board, card: Item, action: (id: string) => EpicAction): Board {
  if (board.data.epicsRaw !== undefined || crossView(board)?.claimed.has(card.data.blockId))
    return board;
  const {
    board: next,
    ids: [id],
  } = withBlockIds(board, [card]);
  if (!id) return board;
  const result = applyEpic(next, action(id));
  return result === next ? board : result;
}

/** Promote a live card. The caller removes its size tag as part of the same edit. */
export function markEpic(board: Board, card: Item, expectedEpic?: string | null): Board {
  return assignEpic(board, card, (id) => ({ kind: 'mark', id, expectedEpic }));
}

/** Turn an epic back into a plain card and release its members. */
export function unmarkEpic(board: Board, card: Item): Board {
  const id = currentCard(board, card)?.data.blockId;
  return id ? applyEpic(board, { kind: 'unmark', id }) : board;
}

/** Move an ordinary card into an existing epic on the owning board. */
export function addToEpic(
  board: Board,
  epicCard: Item,
  card: Item,
  expectedEpic?: string | null
): Board {
  const epic = currentCard(board, epicCard)?.data.blockId;
  return epic ? assignEpic(board, card, (id) => ({ kind: 'join', id, expectedEpic, epic })) : board;
}

/** Remove a live member from its epic. */
export function removeFromEpic(board: Board, card: Item, expectedEpic?: string | null): Board {
  const id = currentCard(board, card)?.data.blockId;
  return id ? applyEpic(board, { kind: 'leave', id, expectedEpic }) : board;
}

/** Change only the selected epic's palette color. */
export function setEpicColor(board: Board, epicCard: Item, color: EpicColor): Board {
  const id = currentCard(board, epicCard)?.data.blockId;
  return id ? applyEpic(board, { kind: 'color', id, color }) : board;
}
