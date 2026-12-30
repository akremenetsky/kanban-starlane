import { matchesIdentity } from './cardIdentity.js';
import { statusTransition } from './cards.js';
import { moveCard } from './movement.js';

interface Card {
  id: string;
  data: { blockId?: string; checkChar: string; titleRaw?: string };
}

interface Lane<T> {
  data: { title: string; shouldMarkItemsComplete?: boolean };
  children: T[];
}

interface Occurrences<T> {
  items: T[];
  original: number;
}

interface StatusOptions<T> {
  doneMarks: readonly string[];
  destination?: string;
  resolve: (live: T) => Occurrences<T> | undefined;
}

/** Keep the original identity even when history is disabled. New occurrences cannot inherit links. */
export function statusOccurrences<T extends Card>(
  live: T,
  result: Occurrences<T> | undefined,
  lanes: readonly Lane<T>[] = []
): T[] | undefined {
  if (!result || !Array.isArray(result.items)) return;
  const { items, original } = result;
  if (!Number.isInteger(original) || original < 0 || original >= items.length) return;
  const ids = new Set([live.id]);
  if (items.length > 1) {
    for (const list of lanes) for (const item of list.children) ids.add(item.id);
  }
  for (const [index, item] of items.entries()) {
    const mark = item?.data?.checkChar;
    if (
      typeof item?.id !== 'string' ||
      !item.id ||
      typeof mark !== 'string' ||
      !/^[^\]\r\n]$/u.test(mark)
    )
      return;
    if (index === original) continue;
    if (ids.has(item.id)) return;
    ids.add(item.id);
  }

  return items.map((item, index) => {
    const id = index === original ? live.id : item.id;
    const blockId = index === original ? live.data.blockId : undefined;
    if (item.id === id && item.data.blockId === blockId) return item;
    const data = { ...item.data };
    if (blockId === undefined) delete data.blockId;
    else data.blockId = blockId;
    return { ...item, id, data };
  });
}

/** Resolve the current occurrence once, then route only that occurrence on entry into DONE. */
export function applyCardStatus<T extends Card, L extends Lane<T>>(
  lanes: L[],
  path: readonly number[],
  expected: T,
  options: StatusOptions<T>
): L[] {
  if (path.length !== 2 || !path.every(Number.isInteger)) return lanes;
  const [source, slot] = path;
  const lane = lanes[source];
  const live = lane?.children[slot];
  if (!matchesIdentity(live, expected) || live.data.checkChar !== expected.data.checkChar)
    return lanes;

  const result = options.resolve(live);
  if (!result) return lanes;
  const replacements = statusOccurrences(live, result, lanes);
  if (!replacements) return lanes;
  const { original } = result;
  const edited = replacements[original];
  const transition = statusTransition({
    previous: live.data.checkChar,
    mark: edited.data.checkChar,
    doneMarks: options.doneMarks,
    lanes: lanes.map((list) => list.data),
    destination: options.destination,
  });
  // Tasks can update a timestamp without advancing the status, but cannot repeat that occurrence.
  if (
    !transition.changed &&
    (replacements.length !== 1 || edited.data.titleRaw === live.data.titleRaw)
  )
    return lanes;

  const children = lane.children.slice();
  children.splice(slot, 1, ...replacements);
  const next = lanes.slice();
  next[source] = { ...lane, children };
  if (!transition.changed || transition.destination < 0 || transition.destination === source)
    return next;
  return moveCard(next, [source, slot + original], [transition.destination, 0]);
}
