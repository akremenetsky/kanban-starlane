interface TextCard {
  id: string;
  data: { titleRaw: string; blockId?: string; checkChar: string };
}

export type TextEditResult = 'applied' | 'unchanged' | 'conflict';

function matchesIdentity(live: TextCard | undefined, expected: TextCard): boolean {
  return (
    !!live &&
    !!expected.id &&
    live.id === expected.id &&
    (expected.data.blockId === undefined || live.data.blockId === expected.data.blockId)
  );
}

/** An unrelated action can assign the card its first persistent ID or change its mark. */
export function matchesCardText<T extends TextCard>(live: T | undefined, expected: T): boolean {
  return matchesIdentity(live, expected) && live?.data.titleRaw === expected.data.titleRaw;
}

/** Resolve host-dependent text only after verifying the editor's original card and content. */
export function editCardText<T extends TextCard, L extends { children: T[] }>(
  lanes: L[],
  path: readonly number[],
  expected: T,
  text: string | ((live: T) => string),
  parse: (live: T, text: string) => T
): { status: TextEditResult; lanes: L[] } {
  if (path.length !== 2 || !path.every(Number.isInteger)) return { status: 'conflict', lanes };
  const [index, slot] = path;
  const lane = lanes[index];
  const live = lane?.children[slot];
  if (!matchesIdentity(live, expected)) return { status: 'conflict', lanes };
  // Another editor may have saved exactly this draft since the card was opened.
  if (text === live.data.titleRaw) return { status: 'unchanged', lanes };
  if (live.data.titleRaw !== expected.data.titleRaw) return { status: 'conflict', lanes };
  const content = typeof text === 'string' ? text : text(live);
  if (content === live.data.titleRaw) return { status: 'unchanged', lanes };
  const edited = parse(live, content);
  if (!matchesIdentity(edited, live) || edited.data.checkChar !== live.data.checkChar)
    return { status: 'conflict', lanes };
  if (edited.data.titleRaw === live.data.titleRaw && edited.data.blockId === live.data.blockId)
    return { status: 'unchanged', lanes };
  const children = lane.children.slice();
  children[slot] = edited;
  const next = lanes.slice();
  next[index] = { ...lane, children };
  return { status: 'applied', lanes: next };
}
