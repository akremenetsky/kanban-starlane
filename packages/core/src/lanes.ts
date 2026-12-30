interface LaneFields {
  title: string;
  maxItems?: number;
  description?: string;
  shouldMarkItemsComplete?: boolean;
}

interface Lane {
  id: string;
  data: LaneFields & { sorted?: string | number };
  children: unknown[];
}

function liveLane<L extends Lane>(lanes: L[], path: readonly number[], id: string): L | undefined {
  if (!id || path.length !== 1 || !Number.isInteger(path[0])) return;
  const current = lanes[path[0]];
  return current?.id === id ? current : undefined;
}

function insert<L extends Lane>(lanes: L[], slot: number, lane: L) {
  if (!lane.id || lanes.some((l) => l.id === lane.id)) return lanes;
  return [...lanes.slice(0, slot), lane, ...lanes.slice(slot)];
}

/** Append to the live end, independently of the list count when the form opened. */
export function addLane<L extends Lane>(lanes: L[], lane: L): L[] {
  return insert(lanes, lanes.length, lane);
}

/** Insert only if the original anchor still occupies the selected position. */
export function insertLane<L extends Lane>(
  lanes: L[],
  path: readonly number[],
  anchor: L,
  side: 'before' | 'after',
  lane: L
): L[] {
  if (liveLane(lanes, path, anchor.id)?.data.title !== anchor.data.title) return lanes;
  return insert(lanes, path[0] + (side === 'after' ? 1 : 0), lane);
}

const fields = ['title', 'maxItems', 'description', 'shouldMarkItemsComplete'] as const;

/** Undefined signals a conflict. Matching edits keep the original array and skip persistence. */
export function updateLane<L extends Lane>(
  lanes: L[],
  path: readonly number[],
  expected: L,
  patch: Partial<LaneFields>
): L[] | undefined {
  const live = liveLane(lanes, path, expected.id);
  if (!live) return;
  const touched = fields.filter((key) => Object.prototype.hasOwnProperty.call(patch, key));
  if (touched.every((key) => patch[key] === live.data[key])) return lanes;
  // The Markdown diff can retain an ID at a slot now occupied by a different list.
  // Also check the heading when editing other fields, and its WIP limit on rename.
  if (
    live.data.title !== expected.data.title ||
    touched.some((key) => live.data[key] !== expected.data[key]) ||
    (touched.includes('title') && live.data.maxItems !== expected.data.maxItems)
  )
    return;
  const data = { ...live.data };
  for (const key of touched) Object.assign(data, { [key]: patch[key] });
  const next = lanes.slice();
  next[path[0]] = { ...live, data };
  return next;
}

/** Host comparators may reorder current cards but cannot replace, duplicate or drop one. */
export function sortLane<L extends Lane>(
  lanes: L[],
  path: readonly number[],
  expected: L,
  sort: (live: L) => Pick<L, 'children'> & { sorted: string | number }
): L[] {
  const live = liveLane(lanes, path, expected.id);
  if (!live || live.data.title !== expected.data.title) return lanes;
  // Give the host a working array for in-place Array.sort while preserving card identity.
  const { children, sorted } = sort({ ...live, children: live.children.slice() });
  const remaining = new Set(live.children);
  if (
    children.length !== live.children.length ||
    children.some((child) => !remaining.delete(child)) ||
    remaining.size
  )
    return lanes;
  const unchanged = children.every((child, i) => child === live.children[i]);
  if (unchanged && sorted === live.data.sorted) return lanes;
  const next = lanes.slice();
  next[path[0]] = {
    ...live,
    children: unchanged ? live.children : children,
    data: { ...live.data, sorted },
  };
  return next;
}

function validSlot(path: readonly number[], length: number) {
  return path.length === 1 && Number.isInteger(path[0]) && path[0] >= 0 && path[0] <= length;
}

/** Drop a prepared incoming list at a position in the destination. */
export function insertLaneAt<L extends Lane>(lanes: L[], to: readonly number[], lane: L): L[] {
  return validSlot(to, lanes.length) ? insert(lanes, to[0], lane) : lanes;
}

/** Drop slots count the dragged list. A replacement may reuse its ID after a reload. */
export function moveLane<L extends Lane>(
  lanes: L[],
  from: readonly number[],
  expected: L,
  to: readonly number[]
): L[] {
  if (liveLane(lanes, from, expected.id) !== expected || !validSlot(to, lanes.length)) return lanes;
  const slot = to[0] > from[0] ? to[0] - 1 : to[0];
  if (slot === from[0]) return lanes;
  const next = lanes.slice();
  next.splice(from[0], 1);
  next.splice(slot, 0, expected);
  return next;
}
