import { statusEvent } from './cards.js';
import { reservedBlockIds } from './creation.js';
import { matchHistoryCards } from './historyMatching.js';

/** What happened to a card. Lane titles are stored as they were at that moment. */
export type CardEventType =
  | 'created'
  | 'edited'
  | 'moved'
  | 'checked'
  | 'unchecked'
  | 'archived'
  | 'restored'
  | 'timer-start'
  | 'timer-stop';

export interface CardEvent {
  /** Local time with UTC offset, e.g. `2026-09-26T10:31:05+03:00`. */
  at: string;
  type: CardEventType;
  /** Optional attribution and retry identity from the standalone adapter. */
  actor?: string;
  operationId?: string;
  /** `created`, `archived`, `restored`: the lane of the card. */
  lane?: string;
  /** `moved`: the lanes it moved between. */
  from?: string;
  to?: string;
  /** `moved` from another board: that board's path. */
  board?: string;
  /** `checked`: the status character (`x`, `/`, ...). */
  mark?: string;
}

export const EDIT_MERGE_MS = 2 * 60 * 1000;

/** Require an explicit offset and reject calendar days that JavaScript silently normalizes. */
export function eventTimestamp(timestamp: string): number {
  const at = Date.parse(timestamp);
  if (
    !Number.isFinite(at) ||
    new Date(timestamp.slice(0, 10) + 'T00:00:00Z').toJSON()?.slice(0, 10) !==
      timestamp.slice(0, 10) ||
    timestamp.slice(11, 13) > '23' ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(timestamp)
  ) {
    return NaN;
  }
  return at;
}

/** Collapse adjacent edits by the same actor while keeping retry receipts independent. */
export function appendCardEvent(events: readonly CardEvent[], event: CardEvent): CardEvent[] {
  const last = events[events.length - 1];
  if (
    event.type === 'edited' &&
    last?.type === 'edited' &&
    event.actor === last.actor &&
    event.operationId === undefined &&
    last.operationId === undefined
  ) {
    const gap = eventTimestamp(event.at) - eventTimestamp(last.at);
    if (gap >= 0 && gap < EDIT_MERGE_MS) return [...events.slice(0, -1), { ...last, ...event }];
  }
  return [...events, event];
}

interface Snapshot {
  laneId?: string;
  laneTitle?: string;
  mark: string;
  text: string;
}

/** Compare one matched card. An absent lane denotes the archive. */
export function cardEvents(
  before: Snapshot | undefined,
  after: Snapshot,
  at: string,
  arrived = false
): CardEvent[] {
  if (!before)
    return arrived || after.laneId === undefined
      ? []
      : [{ at, type: 'created', lane: after.laneTitle }];
  const events: CardEvent[] = [];
  const archived = before.laneId !== undefined && after.laneId === undefined;
  if (archived) events.push({ at, type: 'archived', lane: before.laneTitle });
  else if (before.laneId === undefined && after.laneId !== undefined)
    events.push({ at, type: 'restored', lane: after.laneTitle });
  else if (before.laneId !== after.laneId)
    events.push({ at, type: 'moved', from: before.laneTitle, to: after.laneTitle });

  // Archiving and Tasks completion can add dates to the text.
  if (before.mark !== after.mark) events.push(statusEvent(at, after.mark));
  else if (!archived && before.text !== after.text) events.push({ at, type: 'edited' });
  return events;
}

export type CardHistory = Record<string, CardEvent[]>;

export interface HistoryPlacement {
  item: {
    id: string;
    data: { blockId?: string; titleRaw: string; checkChar: string };
  };
  laneId?: string;
  laneTitle?: string;
}

export interface HistoryData {
  history?: CardHistory;
  historyRaw?: string;
  relations?: Record<string, { card: string }[]>;
  epics?: Record<string, { cards: string[] }>;
}

function snapshot({ laneId, laneTitle, item }: HistoryPlacement): Snapshot {
  return { laneId, laneTitle, mark: item.data.checkChar, text: item.data.titleRaw };
}

/** Derive the owning board's history and only the ID repairs needed in its current placements. */
export function recordCardHistory<P extends HistoryPlacement>(
  before: readonly P[],
  after: readonly P[],
  previousHistory: CardHistory | undefined,
  data: HistoryData,
  at: string,
  allocate: (used: Set<string>) => string
): { history: CardHistory; changes: Map<P, string | undefined> } | undefined {
  if (data.historyRaw !== undefined) return;
  const matches = matchHistoryCards(before, after);
  // A Tasks rebuild can restore an ID that appears nowhere else, even in history.
  const ids = new Set<string>();
  for (const { current, blockId } of matches) {
    if (current.item.data.blockId) ids.add(current.item.data.blockId);
    if (blockId) ids.add(blockId);
  }
  const used = reservedBlockIds(ids, data.history, data.relations, data.epics);
  // A Markdown block ID can name an inherited property, including "constructor".
  const history = new Map(Object.entries(data.history ?? {}));
  const changes = new Map<P, string | undefined>();
  let recorded = false;
  for (const match of matches) {
    const { current, previous } = match;
    let { blockId } = match;
    // A transferred card brings its history. Its arrival does not create another card.
    const arrived =
      !!blockId &&
      history.has(blockId) &&
      !(previousHistory && Object.prototype.hasOwnProperty.call(previousHistory, blockId));
    const events = cardEvents(previous && snapshot(previous), snapshot(current), at, arrived);
    if (events.length) {
      if (!blockId) {
        blockId = allocate(used);
        used.add(blockId);
      }
      for (const event of events) {
        history.set(blockId, appendCardEvent(history.get(blockId) ?? [], event));
      }
      recorded = true;
    }
    if (blockId !== current.item.data.blockId) changes.set(current, blockId);
  }
  if (!recorded && !changes.size) return;
  return { history: Object.fromEntries(history), changes };
}
