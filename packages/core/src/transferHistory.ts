import { assignBlockIds } from './creation.js';
import type { CardHistory, HistoryData } from './history.js';

interface Card {
  data: { blockId?: string };
}

interface Move {
  board: string;
  from?: string;
  to?: string;
  at: string;
  recordHistory: boolean;
}

interface Source {
  children: { children: Card[] }[];
  data: { archive: Card[]; history?: CardHistory };
}

/** Check the entire source before moving any cards. Shared events have no unique owner. */
export function hasSharedCardHistory(source: Source, items: Card[]): boolean {
  const { history, archive } = source.data;
  if (!history) return false;
  const selected = new Set<string>();
  for (const { data } of items) {
    const id = data.blockId;
    if (id && Object.prototype.hasOwnProperty.call(history, id) && history[id].length) {
      selected.add(id);
    }
  }
  if (!selected.size) return false;
  const seen = new Set<string>();
  const repeated = ({ data }: Card) => {
    const id = data.blockId;
    if (!id || !selected.has(id)) return false;
    if (seen.has(id)) return true;
    seen.add(id);
    return false;
  };
  return source.children.some((lane) => lane.children.some(repeated)) || archive.some(repeated);
}

/** Keep a free incoming ID and assign a missing one only when required by the caller. */
export function withFreeBlockId<T extends Card>(
  item: T,
  reserved: ReadonlySet<string>,
  always: boolean,
  allocate: (used: Set<string>) => string
): T {
  return assignBlockIds([item], reserved, always, allocate)[0];
}

/** After checking hasSharedCardHistory, reserve destination card and metadata IDs for all arrivals. */
export function prepareCardTransfer<T extends Card>(
  items: T[],
  reserved: ReadonlySet<string>,
  sourceHistory: CardHistory | undefined,
  destination: HistoryData,
  move: Move,
  allocate: (used: Set<string>) => string
): { items: T[]; history: CardHistory | undefined } {
  const { board, from, to, at, recordHistory } = move;
  const moved = assignBlockIds(items, reserved, recordHistory, allocate);
  if (!recordHistory || destination.historyRaw !== undefined || !items.length) {
    return { items: moved, history: destination.history };
  }

  const incoming = new Map(Object.entries(sourceHistory ?? {}));
  const history = new Map(Object.entries(destination.history ?? {}));
  moved.forEach((item, index) => {
    const id = item.data.blockId;
    if (!id) return;
    const previous = items[index].data.blockId;
    const events = previous ? (incoming.get(previous) ?? []) : [];
    // A duplicate cannot inherit the same timer or operation receipts twice.
    if (previous) incoming.delete(previous);
    history.set(id, [...events, { at, type: 'moved', board, from, to }]);
  });
  return { items: moved, history: Object.fromEntries(history) };
}
