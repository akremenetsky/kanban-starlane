const priority: Record<string, number> = {
  blocked: 5,
  date: 4,
  timer: 4,
  'epic-progress': 3,
  size: 2,
  relations: 1,
};

/** Collapse by visibility priority without changing the row's display order. */
export function collapsedChipIds(
  ids: string[],
  widths: number[],
  available: number,
  gap: number,
  more: number
): string[] {
  // A lone goal can ellipsize in place, even with fractional width rounding.
  if (ids.length === 1 && ids[0] === 'goal') return [];
  let total = widths.reduce((sum, w) => sum + w, 0) + gap * (ids.length - 1);
  if (total <= available) return [];
  const order = ids
    .map((id, i) => ({ id, i, rank: priority[id] ?? 0 }))
    .sort((a, b) => a.rank - b.rank || b.i - a.i);
  const hidden: string[] = [];
  total += more + gap;
  for (const { id, i } of order) {
    total -= widths[i] + gap;
    hidden.push(id);
    if (total <= available) break;
  }
  return hidden;
}
