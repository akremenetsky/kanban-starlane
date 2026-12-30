import { matchesCardText } from './editing.js';
import type { LinkedLaneSource } from './linkedLanes.js';

interface MoveResult<T> {
  next: T;
  replacement?: T;
}

/** Move within a board using insertion slots measured before removal. Resolve a lane change once. */
export function moveCard<L extends { children: unknown[] }>(
  lanes: L[],
  from: readonly number[],
  to: readonly number[],
  resolve?: (card: L['children'][number]) => MoveResult<L['children'][number]> | undefined
): L[] {
  const [source, index] = from;
  const [target, slot] = to;
  if (
    from.length !== 2 ||
    to.length !== 2 ||
    !from.every(Number.isInteger) ||
    !to.every(Number.isInteger) ||
    !lanes[source] ||
    !lanes[target] ||
    index < 0 ||
    index >= lanes[source].children.length ||
    slot < 0 ||
    slot > lanes[target].children.length
  )
    return lanes;
  const same = source === target;
  const insert = same && slot > index ? slot - 1 : slot;
  if (same && insert === index) return lanes;
  const original = lanes[source].children[index];
  const resolved: MoveResult<L['children'][number]> | undefined =
    !same && resolve ? resolve(original) : { next: original };
  if (!resolved) return lanes;
  const { next, replacement } = resolved;
  const remaining = lanes[source].children.slice();
  remaining.splice(index, 1, ...(replacement === undefined ? [] : [replacement]));
  const destination = same ? remaining : lanes[target].children.slice();
  destination.splice(insert, 0, next);
  const result = lanes.slice();
  result[source] = { ...lanes[source], children: remaining };
  if (!same) result[target] = { ...lanes[target], children: destination };
  return result;
}

interface MenuCard {
  id: string;
  data: { blockId?: string; titleRaw: string; checkChar: string };
}

interface MenuLane {
  id: string;
  data: { title: string };
  children: MenuCard[];
}

/** A menu can survive a re-render that puts a different card in its slot. */
export function selectedMoveCard<T extends MenuCard>(
  lanes: readonly { children: T[] }[],
  path: readonly number[],
  expected: T
): T | undefined {
  if (path.length !== 2 || !path.every(Number.isInteger)) return;
  const item = lanes[path[0]]?.children[path[1]];
  if (matchesCardText(item, expected) && item.data.checkChar === expected.data.checkChar)
    return item;
}

/** Resolve a menu action against live lane lengths, following a reordered destination by ID. */
export function menuMoveSlot(
  lanes: readonly MenuLane[],
  path: readonly number[],
  expected: MenuCard,
  edge: 'top' | 'bottom',
  destination?: MenuLane
): number[] | undefined {
  if (!selectedMoveCard(lanes, path, expected)) return;
  const target = destination ? lanes.findIndex((l) => l.id === destination.id) : path[0];
  if (destination && (target === path[0] || lanes[target]?.data.title !== destination.data.title))
    return;
  return [target, edge === 'top' ? 0 : lanes[target].children.length];
}

/** A link identifies a lane by title. Its menu selection also captures the loaded lane ID. */
export function linkedMenuLane(
  sources: readonly LinkedLaneSource[] | undefined,
  lanes: readonly MenuLane[],
  file: string,
  target: LinkedLaneSource & { laneId: string }
): number {
  if (file !== target.file || !sources?.some((s) => s.file === file && s.lane === target.lane))
    return -1;
  const index = lanes.findIndex((lane) => lane.data.title === target.lane);
  if (
    index < 0 ||
    lanes[index].id !== target.laneId ||
    lanes.some((lane, i) => i !== index && lane.data.title === target.lane)
  )
    return -1;
  return index;
}
