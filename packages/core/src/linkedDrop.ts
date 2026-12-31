import {
  HostBoard,
  LaneEntry,
  LinkedBoard,
  SELF_TOKEN,
  cardRef,
  laneEntries,
  mergeLane,
  readLinkedLanes,
  resolveLaneSources,
} from './linkedLanes.js';
import { moveCard } from './movement.js';

interface Card {
  id: string;
  data: { blockId?: string };
}
type Boards = ReadonlyMap<string, LinkedBoard<Card>>;
type Entry = LaneEntry<Card>;
type Path = number[];

export interface FileMove {
  /** null denotes the board being viewed. */
  file: string | null;
  from: Path;
  /** Insertion slot before removal. */
  to: Path;
}

export interface LinkedDropPlan {
  move: FileMove | null;
  /** Simulated post-move path and the runtime identity to check after completion rules. */
  blockIds: Array<{ file: string; path: Path; itemId: string; id: string }>;
  orders: Record<string, string[]>;
}

function entriesOf(board: HostBoard<Card>, lane: number, boards: Boards): Entry[] | undefined {
  return (
    laneEntries(board, lane, boards) ??
    board.children[lane]?.children.map((item): Entry => ({ source: null, item }))
  );
}

function ownIndex(entries: Entry[], index: number) {
  return entries.slice(0, index).filter((entry) => entry.source === null).length;
}

function itemPath(board: LinkedBoard<Card>, item: Card): Path | null {
  const lane = board.children.findIndex((l) => l.children.includes(item));
  return lane < 0 ? null : [lane, board.children[lane].children.indexOf(item)];
}

/** Resolve a visible card back to its owning file and index. */
export function resolveDisplayPath(board: HostBoard<Card>, path: Path, boards: Boards) {
  if (path.length !== 2 || !path.every(Number.isInteger)) return null;
  const [lane, index] = path;
  const entries = entriesOf(board, lane, boards);
  const entry = entries?.[index];
  if (!entries || !entry) return null;
  const file = entry.source;
  if (file === null) return { file, path: [lane, ownIndex(entries, index)] };
  const owner = boards.get(file);
  const actual = owner && itemPath(owner, entry.item);
  return actual ? { file, path: actual } : null;
}

/** A collapsed lane has no explicit slot. Invalid slots cannot become append operations. */
export function toOwnSlot(board: HostBoard<Card>, path: Path, boards: Boards): Path | null {
  const [lane, slot] = path;
  if (!path.every(Number.isInteger) || !board.children[lane]) return null;
  if (path.length === 1) return path;
  const entries = entriesOf(board, lane, boards);
  if (path.length !== 2 || !entries || slot < 0 || slot > entries.length) return null;
  return [lane, ownIndex(entries, slot)];
}

function fileMove(file: string | null, from: Path, to: Path): FileMove | null {
  if (from[0] === to[0]) {
    if (from[1] === to[1]) return null;
    if (from[1] < to[1]) return { file, from, to: [to[0], to[1] + 1] };
  }
  return { file, from, to };
}

/** Plan a single owner-file move and combined orders using a snapshot of available boards. */
export function planLinkedDrop(
  board: HostBoard<Card>,
  boards: Boards,
  drag: Path,
  drop: Path,
  reserved: (file: string) => ReadonlySet<string>,
  allocate: (used: Set<string>) => string
): LinkedDropPlan | null {
  if (
    drag.length !== 2 ||
    !drag.every(Number.isInteger) ||
    (drop.length !== 1 && drop.length !== 2) ||
    !drop.every(Number.isInteger)
  )
    return null;
  const [source, index] = drag;
  const [target] = drop;
  const before = entriesOf(board, source, boards);
  const other = source === target ? before : entriesOf(board, target, boards);
  const entry = before?.[index];
  if (!before || !entry || !other) return null;
  // One lane may be visible twice. The same card cannot leave just one projection.
  if (source !== target && other.some((e) => e.item === entry.item)) return null;
  const slot = drop[1] ?? other.length;
  if (slot < 0 || slot > other.length) return null;
  const remaining = before.filter((_, i) => i !== index);
  const wanted = source === target ? remaining : other.slice();
  const position = source === target && slot > index ? slot - 1 : slot;
  wanted.splice(position, 0, entry);

  const linked = readLinkedLanes(board.data.settings);
  let move: FileMove | null;
  const file = entry.source;
  if (file === null) {
    move = fileMove(null, [source, ownIndex(before, index)], [target, ownIndex(wanted, position)]);
  } else {
    const owner = boards.get(file);
    const from = owner && itemPath(owner, entry.item);
    if (!owner || !from) return null;
    const candidates = resolveLaneSources(linked[board.children[target].data.title], boards).filter(
      (s) => s.file === file
    );
    const dest = candidates.find((s) => s.laneIndex === from[0]) ?? candidates[0];
    if (!dest) return null;
    const items = new Set(dest.items);
    const count = wanted
      .slice(0, position)
      .filter((e) => e.source === file && items.has(e.item)).length;
    move = fileMove(file, from, [dest.laneIndex, count]);
  }

  // moveCard preserves item references. Runtime IDs alone can coincide across files.
  const own = move?.file === null ? moveCard(board.children, move.from, move.to) : board.children;
  const after = new Map(boards);
  if (move?.file) {
    const owner = boards.get(move.file);
    if (!owner) return null;
    after.set(move.file, { children: moveCard(owner.children, move.from, move.to) });
  }

  const assigned = new Map<Card, string>();
  const used = new Map<string, Set<string>>();
  const idOf = (item: Card) => item.data.blockId ?? assigned.get(item);
  const blockIds: LinkedDropPlan['blockIds'] = [];
  const orders = new Map<string, string[]>();
  for (const lane of new Set([source, target])) {
    const title = board.children[lane].data.title;
    const setting = linked[title];
    if (!setting?.sources) continue;
    const sources = resolveLaneSources(setting, after);
    // Rewriting an incomplete list would lose the slots of unloaded cards.
    if (
      !setting.sources.every((s) =>
        sources.some(
          (r) => r.file === s.file && after.get(r.file)?.children[r.laneIndex].data.title === s.lane
        )
      )
    )
      continue;
    const entries = lane === target ? wanted : remaining;
    const tokens = () =>
      entries.flatMap((e) => {
        if (e.source === null) return [SELF_TOKEN];
        const id = idOf(e.item);
        return id ? [cardRef(e.source, id)] : [];
      });
    const reproduces = (order: string[]) => {
      const simulated = mergeLane(own[lane].children, sources, order, idOf);
      return (
        simulated.length === entries.length && simulated.every((e, i) => e.item === entries[i].item)
      );
    };
    let order = tokens();
    if (!reproduces(order)) {
      for (const { source: file, item } of entries) {
        if (file === null || idOf(item)) continue;
        const owner = after.get(file);
        const path = owner && itemPath(owner, item);
        if (!path) return null;
        const ids = used.get(file) ?? new Set(reserved(file));
        const id = allocate(ids);
        ids.add(id);
        used.set(file, ids);
        assigned.set(item, id);
        blockIds.push({ file, path, itemId: item.id, id });
      }
      order = tokens();
      if (!reproduces(order)) return null;
    }
    orders.set(title, order);
  }
  return { move, blockIds, orders: Object.fromEntries(orders) };
}
