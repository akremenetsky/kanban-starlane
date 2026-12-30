interface TextCard {
  id: string;
  data: { titleRaw: string; blockId?: string; checkChar: string };
}

/** An unrelated action can assign the card its first persistent ID or change its mark. */
export function matchesCardText<T extends TextCard>(live: T | undefined, expected: T): boolean {
  return (
    !!live &&
    !!expected.id &&
    live.id === expected.id &&
    (expected.data.blockId === undefined || live.data.blockId === expected.data.blockId) &&
    live.data.titleRaw === expected.data.titleRaw
  );
}

/** Resolve host-dependent text only after verifying the editor's original card and content. */
export function editCardText<T extends TextCard, L extends { children: T[] }>(
  lanes: L[],
  path: readonly number[],
  expected: T,
  text: string | ((live: T) => string),
  parse: (live: T, text: string) => T
): L[] {
  if (path.length !== 2 || !path.every(Number.isInteger)) return lanes;
  const [index, slot] = path;
  const lane = lanes[index];
  const live = lane?.children[slot];
  if (!matchesCardText(live, expected)) return lanes;
  const content = typeof text === 'string' ? text : text(live);
  if (content === live.data.titleRaw) return lanes;
  const edited = parse(live, content);
  if (
    edited.id !== live.id ||
    edited.data.checkChar !== live.data.checkChar ||
    (live.data.blockId !== undefined && edited.data.blockId !== live.data.blockId) ||
    (edited.data.titleRaw === live.data.titleRaw && edited.data.blockId === live.data.blockId)
  )
    return lanes;
  const children = lane.children.slice();
  children[slot] = edited;
  const next = lanes.slice();
  next[index] = { ...lane, children };
  return next;
}
