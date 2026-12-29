/** Move within a board using insertion slots measured before removal. Resolve a lane change once. */
export function moveCard<L extends { children: unknown[] }>(
  lanes: L[],
  from: readonly number[],
  to: readonly number[],
  resolve?: (card: L['children'][number]) => {
    next: L['children'][number];
    replacement?: L['children'][number];
  }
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
  const { next, replacement } = !same && resolve ? resolve(original) : { next: original };
  const remaining = lanes[source].children.slice();
  remaining.splice(index, 1, ...(replacement === undefined ? [] : [replacement]));
  const destination = same ? remaining : lanes[target].children.slice();
  destination.splice(insert, 0, next);
  const result = lanes.slice();
  result[source] = { ...lanes[source], children: remaining };
  if (!same) result[target] = { ...lanes[target], children: destination };
  return result;
}
