/** A source lane is identified by its board path and title without a WIP limit. */
export interface LinkedLaneSource {
  file: string;
  lane: string;
}

/**
 * Stored per own lane title in the linked-lanes setting.
 * Each self token takes the next own card in file order. A path#^blockId token
 * identifies a specific card from a linked board.
 */
export interface LinkedLane {
  sources: LinkedLaneSource[];
  order?: string[];
}

export type LinkedLanes = Record<string, LinkedLane>;

interface Card {
  data: { blockId?: string };
}

interface LinkedSettings {
  'linked-lanes'?: unknown;
}

export interface LinkedBoard<T> {
  children: { data: { title: string }; children: T[] }[];
}

export interface HostBoard<T> extends LinkedBoard<T> {
  data: { settings: LinkedSettings };
}

export const SELF_TOKEN = 'self';

/** A card in a combined lane; `source` is the linked board's path, null for own cards. */
export interface LaneEntry<T> {
  source: string | null;
  item: T;
}

export interface LinkedItems<T> {
  file: string;
  items: T[];
}

/** The order token of a linked card. */
export function cardRef(file: string, blockId: string) {
  return `${file}#^${blockId}`;
}

const isString = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/** The board's linked lanes, skipping malformed entries (the setting is hand-editable JSON). */
export function readLinkedLanes(settings: LinkedSettings): LinkedLanes {
  const raw: unknown = settings?.['linked-lanes'];
  if (!isObject(raw)) return {};
  const result = new Map<string, LinkedLane>();

  for (const [lane, value] of Object.entries(raw)) {
    if (!isObject(value) || !Array.isArray(value.sources)) continue;

    const sources = value.sources.filter(
      (s): s is LinkedLaneSource => isObject(s) && isString(s.file) && isString(s.lane)
    );
    if (!sources.length) continue;

    const entry: LinkedLane = { sources: sources.map(({ file, lane }) => ({ file, lane })) };
    if (Array.isArray(value.order)) entry.order = value.order.filter(isString);
    result.set(lane, entry);
  }

  return Object.fromEntries(result);
}

/**
 * Build the combined card list of a lane. `order` places cards of each board; cards it does
 * not know (new, or never moved) go next to their neighbours in their own file.
 */
export function mergeLane<T extends Card>(
  own: T[],
  linked: LinkedItems<T>[],
  order?: string[],
  idOf: (item: T) => string | undefined = (item) => item.data.blockId
): LaneEntry<T>[] {
  const byRef = new Map<string, LaneEntry<T>>();
  for (const { file, items } of linked) {
    for (const item of items) {
      const id = idOf(item);
      if (id) byRef.set(cardRef(file, id), { source: file, item });
    }
  }

  // 1. Stored slots: own cards by count, linked cards by identity.
  const result: LaneEntry<T>[] = [];
  const placed = new Set<T>();
  let ownIndex = 0;

  for (const token of order ?? []) {
    if (token === SELF_TOKEN) {
      if (ownIndex < own.length) result.push({ source: null, item: own[ownIndex++] });
      continue;
    }
    const entry = byRef.get(token);
    if (entry && !placed.has(entry.item)) {
      placed.add(entry.item);
      result.push(entry);
    }
  }

  while (ownIndex < own.length)
    result.splice(ownEnd(result), 0, { source: null, item: own[ownIndex++] });

  // 2. Unplaced linked cards go after their predecessor (or before their successor) in their file.
  for (const { file, items } of linked) {
    items.forEach((item, i) => {
      if (placed.has(item)) return;

      const entry = { source: file, item };
      // All earlier cards of this source have a slot by now.
      const prev = items[i - 1];
      const next = !prev && items.find((it) => placed.has(it));

      if (prev) result.splice(indexOfItem(result, prev) + 1, 0, entry);
      else if (next) result.splice(indexOfItem(result, next), 0, entry);
      else result.push(entry);

      placed.add(item);
    });
  }

  // 3. Each linked lane's slots take its cards in file order, so reordering there shows up here.
  for (const { file, items } of linked) {
    const group = new Set(items);
    let i = 0;
    result.forEach((entry, pos) => {
      if (group.has(entry.item)) result[pos] = { source: file, item: items[i++] };
    });
  }

  return result;
}

/** Own cards without a slot go after the last own card, or at the end when no own slot exists. */
function ownEnd<T>(result: LaneEntry<T>[]) {
  for (let i = result.length - 1; i >= 0; i--) if (result[i].source === null) return i + 1;
  return result.length;
}

function indexOfItem<T>(entries: LaneEntry<T>[], item: T) {
  return entries.findIndex((e) => e.item === item);
}

/** Replace the sources of an own lane; drops the entry (and its order) when none are left. */
export function setLaneSources(
  linked: LinkedLanes,
  laneTitle: string,
  sources: LinkedLaneSource[]
): LinkedLanes {
  if (!sources.length) {
    const next = { ...linked };
    delete next[laneTitle];
    return next;
  }

  const files = new Set(sources.map((s) => s.file));
  const order = linked[laneTitle]?.order?.filter(
    (token) => token === SELF_TOKEN || files.has(refFile(token))
  );
  return { ...linked, [laneTitle]: order?.length ? { sources, order } : { sources } };
}

/** Apply only changed orders to existing links, preserving the input for a repeated drop. */
export function setLinkedOrders(
  linked: LinkedLanes,
  orders: Record<string, string[]>
): LinkedLanes {
  let next = linked;
  for (const [title, order] of Object.entries(orders)) {
    if (!Object.prototype.hasOwnProperty.call(linked, title)) continue;
    const previous = linked[title].order;
    if (previous?.length === order.length && order.every((token, i) => previous[i] === token))
      continue;
    if (next === linked) next = { ...linked };
    next[title] = { ...linked[title], order };
  }
  return next;
}

/** Remove the departing own card's slot, leaving linked references and other own slots intact. */
export function removeOwnSlot(linked: LinkedLanes, title: string, index: number): LinkedLanes {
  const order = linked[title]?.order;
  if (!order) return linked;
  let seen = 0;
  const slot = order.findIndex((token) => token === SELF_TOKEN && seen++ === index);
  if (slot < 0) return linked;
  return setLinkedOrders(linked, { [title]: order.filter((_, i) => i !== slot) });
}

/** Follow a rename of an own lane. */
export function renameLinkedLane(linked: LinkedLanes, from: string, to: string): LinkedLanes {
  if (
    from === to ||
    !Object.prototype.hasOwnProperty.call(linked, from) ||
    Object.prototype.hasOwnProperty.call(linked, to)
  )
    return linked;
  const next = { ...linked, [to]: linked[from] };
  delete next[from];
  return next;
}

/** The board path of an order token (`<path>#^<blockId>`). */
export function refFile(token: string) {
  const i = token.lastIndexOf('#^');
  return i < 0 ? '' : token.slice(0, i);
}

export interface ResolvedLaneSource<T> extends LinkedItems<T> {
  laneIndex: number;
}

/** The loaded lanes that `linked` points at; missing boards or lanes are skipped. */
export function resolveLaneSources<T>(
  linked: LinkedLane | undefined,
  boards: ReadonlyMap<string, LinkedBoard<T>>
): ResolvedLaneSource<T>[] {
  const result: ResolvedLaneSource<T>[] = [];

  for (const source of linked?.sources ?? []) {
    const board = boards.get(source.file);
    if (!board) continue;
    const laneIndex = board.children.findIndex((l) => l.data.title === source.lane);
    if (laneIndex < 0) continue;
    if (result.some((r) => r.file === source.file && r.laneIndex === laneIndex)) continue;

    result.push({ file: source.file, laneIndex, items: board.children[laneIndex].children });
  }

  return result;
}

/** The combined card list of an own lane, or null when it shows no linked lanes. */
export function laneEntries<T extends Card>(
  board: HostBoard<T>,
  laneIndex: number,
  boards: ReadonlyMap<string, LinkedBoard<T>>,
  idOf?: (item: T) => string | undefined
): LaneEntry<T>[] | null {
  const lane = board.children[laneIndex];
  if (!lane) return null;

  const linked = readLinkedLanes(board.data.settings)[lane.data.title];
  const sources = resolveLaneSources(linked, boards);
  if (!sources.length) return null;

  return mergeLane(lane.children, sources, linked.order, idOf);
}

/** Follow a rename or move of a linked board file. Returns `linked` itself if unaffected. */
export function retargetLinkedFile(linked: LinkedLanes, from: string, to: string): LinkedLanes {
  let changed = false;
  const next = new Map<string, LinkedLane>();

  for (const [title, entry] of Object.entries(linked)) {
    const sources = entry.sources.map((s) => (s.file === from ? { ...s, file: to } : s));
    const order = entry.order?.map((token) =>
      refFile(token) === from ? to + token.slice(from.length) : token
    );
    const touched = sources.some((s, i) => s !== entry.sources[i]);
    changed ||= touched;
    next.set(title, touched ? (order ? { sources, order } : { sources }) : entry);
  }

  return changed ? Object.fromEntries(next) : linked;
}

/** Follow a rename of a lane on a linked board. Returns `linked` itself if unaffected. */
export function renameLinkedSourceLane(
  linked: LinkedLanes,
  file: string,
  from: string,
  to: string
): LinkedLanes {
  let changed = false;
  const next = new Map<string, LinkedLane>();

  for (const [title, entry] of Object.entries(linked)) {
    const sources = entry.sources.map((s) =>
      s.file === file && s.lane === from ? { ...s, lane: to } : s
    );
    const touched = sources.some((s, i) => s !== entry.sources[i]);
    changed ||= touched;
    next.set(title, touched ? { ...entry, sources } : entry);
  }

  return changed ? Object.fromEntries(next) : linked;
}
