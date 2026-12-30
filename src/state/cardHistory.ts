/**
 * Card history: events are derived by comparing the board before and after a change made in
 * the plugin, so every edit path (menus, drag and drop, linked lanes, background boards)
 * is covered without instrumenting each one. Cards are identified by block ids (`^id`),
 * which a card gets on its first event.
 */
import update from 'immutability-helper';
import { Board, CardEvent, CardHistory, Item } from 'src/model/types';
import { generateInstanceId } from 'src/shared/ids';
import { moment } from 'src/shared/moment';

import { currentPlacement } from '../../packages/core/src/cardIdentity';
import { reservedBlockIds as reserveIds } from '../../packages/core/src/creation';
import { appendCardEvent, cardEvents } from '../../packages/core/src/history';

export { EDIT_MERGE_MS } from '../../packages/core/src/history';

function snapshot({ laneId, laneTitle, item }: Placement) {
  return { laneId, laneTitle, mark: item.data.checkChar, text: item.data.titleRaw };
}

const TIME_FORMAT = 'YYYY-MM-DDTHH:mm:ssZ';

export function historyTimestamp(now = moment()) {
  return now.format(TIME_FORMAT);
}

export interface Placement {
  item: Item;
  /** Lane index, or -1 for the archive. */
  laneIndex: number;
  laneId?: string;
  laneTitle?: string;
}

/** Every card of the board with where it is, lanes first, then the archive. */
export function placements(board: Board): Placement[] {
  const result: Placement[] = [];
  board.children.forEach((lane, laneIndex) =>
    lane.children.forEach((item) =>
      result.push({ item, laneIndex, laneId: lane.id, laneTitle: lane.data.title })
    )
  );
  board.data.archive.forEach((item) => result.push({ item, laneIndex: -1 }));
  return result;
}

/** Block ids of all cards of the board. */
export function usedBlockIds(board: Board) {
  return new Set(
    placements(board)
      .map((p) => p.item.data.blockId)
      .filter(Boolean)
  );
}

/**
 * Block ids a new id must not take: those of the board's cards, and those its history,
 * relations and epics name. A card that leaves by a hand edit leaves its id in those blocks;
 * a new card with that id would inherit its history, relations or epic.
 */
export function reservedBlockIds(board: Board): Set<string> {
  const { history, relations, epics } = board.data;
  return reserveIds(usedBlockIds(board), history, relations, epics);
}

/** A block id not in `used` (see `reservedBlockIds`); it is added to `used`. */
export function newBlockId(used: Set<string>) {
  let id: string;
  do {
    id = generateInstanceId(6);
  } while (used.has(id) || !/[a-z]/.test(id));
  used.add(id);
  return id;
}

/** The board with the card at `p` given block id `id`. */
export function withBlockId(board: Board, p: Placement, id: string): Board {
  if (p.laneIndex < 0) {
    const index = board.data.archive.indexOf(p.item);
    return update(board, { data: { archive: { [index]: { data: { blockId: { $set: id } } } } } });
  }
  const index = board.children[p.laneIndex].children.indexOf(p.item);
  return update(board, {
    children: {
      [p.laneIndex]: { children: { [index]: { data: { blockId: { $set: id } } } } },
    },
  });
}

/** Find a selected card only while both its runtime and persistent IDs are unambiguous. */
export function currentCard(board: Board, item: Item): Item | undefined {
  return currentPlacement(placements(board), item)?.item;
}

/** Resolve all selections before allocating IDs so a stale endpoint leaves no partial edit. */
export function withBlockIds(
  board: Board,
  items: Item[]
): { board: Board; ids: (string | undefined)[] } {
  const all = placements(board);
  const selected: Placement[] = [];
  for (const item of items) {
    const p = currentPlacement(all, item);
    if (!p) return { board, ids: items.map((): undefined => undefined) };
    selected.push(p);
  }
  const used = reservedBlockIds(board);
  const assigned = new Map<Placement, string>();
  let next = board;
  const ids = selected.map((p) => {
    const existing = p.item.data.blockId ?? assigned.get(p);
    if (existing) return existing;
    const id = newBlockId(used);
    assigned.set(p, id);
    next = withBlockId(next, p, id);
    return id;
  });
  return { board: next, ids };
}

/**
 * Record what happened to cards between `prev` and `next` in `next`'s history.
 * Returns `next` itself when nothing was recorded.
 */
export function recordCardHistory(prev: Board, next: Board, at = historyTimestamp()): Board {
  if (next.data.historyRaw !== undefined) return next;

  const before = placements(prev);
  const after = placements(next);
  const byId = new Map(before.map((p) => [p.item.id, p]));
  const byBlockId = new Map(
    before.filter((p) => p.item.data.blockId).map((p) => [p.item.data.blockId, p])
  );
  const matched = new Map<Placement, Placement>();
  const used = new Set<Placement>();

  for (const p of after) {
    const old = byId.get(p.item.id);
    if (old && !used.has(old)) {
      matched.set(p, old);
      used.add(old);
    }
  }
  for (const p of after) {
    if (matched.has(p) || !p.item.data.blockId) continue;
    const old = byBlockId.get(p.item.data.blockId);
    if (old && !used.has(old)) {
      matched.set(p, old);
      used.add(old);
    }
  }

  const prevHistory = prev.data.history ?? {};
  const history: CardHistory = { ...(next.data.history ?? {}) };
  const blockIds = reservedBlockIds(next);
  let board = next;
  let changed = false;

  // A copied card (duplicate, split) must not share the original's id and history: the
  // card that had the id before keeps it.
  // A card rebuilt from its text (e.g. by the Tasks plugin) may have lost its block id.
  const blockIdOf = (p: Placement) => p.item.data.blockId ?? matched.get(p)?.item.data.blockId;
  const owners = new Map<string, Placement>();
  for (const p of after) {
    const id = blockIdOf(p);
    if (id && (!owners.has(id) || matched.get(p)?.item.data.blockId === id)) owners.set(id, p);
  }

  for (const p of after) {
    const old = matched.get(p);
    let blockId = blockIdOf(p);
    if (blockId && owners.get(blockId) !== p) blockId = undefined;

    // Cross-board transfers bring their existing history.
    const arrived = Boolean(blockId && history[blockId] && !prevHistory[blockId]);
    const events = cardEvents(old && snapshot(old), snapshot(p), at, arrived);

    if (events.length) {
      if (!blockId) blockId = newBlockId(blockIds);
      for (const event of events) {
        history[blockId] = appendCardEvent(history[blockId] ?? [], event);
      }
      changed = true;
    }

    if (blockId !== p.item.data.blockId) {
      board = withBlockId(board, p, blockId);
      changed = true;
    }
  }

  return changed ? update(board, { data: { history: { $set: history } } }) : next;
}

/**
 * A card moved to `destination` with a block id it may keep there: its own unless the
 * destination's cards or blocks already use it (the card would take over another card's
 * relations or epic), a new one otherwise. A card without an id gets one only with `always`.
 */
export function withFreeBlockId(destination: Board, item: Item, always = false): Item {
  const used = reservedBlockIds(destination);
  let blockId = item.data.blockId;
  if (blockId ? used.has(blockId) : always) blockId = newBlockId(used);
  return blockId === item.data.blockId
    ? item
    : update(item, { data: { blockId: { $set: blockId } } });
}

/**
 * Prepare a card that is moved to another board: give it a block id free on `destination`
 * and copy its history there, with the move. The destination's `recordCardHistory` then
 * treats it as arrived, not created; the source drops the history as the card leaves.
 */
export function carryCardHistory(
  source: Board,
  destination: Board,
  item: Item,
  move: { from?: string; to?: string },
  at = historyTimestamp()
): { item: Item; destination: Board } {
  const moved = withFreeBlockId(destination, item, true);
  const blockId = moved.data.blockId;
  if (!blockId || destination.data.historyRaw !== undefined) return { item: moved, destination };

  const events: CardEvent[] = [
    ...((item.data.blockId && source.data.history?.[item.data.blockId]) || []),
    { at, type: 'moved', board: source.id, from: move.from, to: move.to },
  ];

  return {
    item: moved,
    destination: update(destination, {
      data: { history: { $set: { ...(destination.data.history ?? {}), [blockId]: events } } },
    }),
  };
}

/** A card's events (oldest first). */
export function getCardHistory(board: Board, item: Item): CardEvent[] {
  return (item.data.blockId && board.data.history?.[item.data.blockId]) || [];
}

/** The event that put the card in its current lane, if it was recorded. */
export function enteredLaneEvent(events: CardEvent[]): CardEvent | undefined {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.type === 'created' || e.type === 'moved' || e.type === 'restored') return e;
    if (e.type === 'archived') return undefined;
  }
  return undefined;
}
