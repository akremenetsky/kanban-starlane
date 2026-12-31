interface Lane {
  id: string;
  children: { id: string }[];
}

/** Remove a card or list only when its position still holds the requested instance. */
export function deleteEntry<L extends Lane>(
  lanes: L[],
  path: readonly number[],
  id: string,
  replacement?: L['children'][number]
): L[] {
  const [index, slot] = path;
  const lane = lanes[index];
  if (!id || !lane || !path.every(Number.isInteger)) return lanes;
  if (path.length === 1 && !replacement && lane.id === id) {
    const next = lanes.slice();
    next.splice(index, 1);
    return next;
  }
  if (path.length !== 2 || lane.children[slot]?.id !== id) return lanes;
  const children = lane.children.slice();
  if (replacement) children[slot] = replacement;
  else children.splice(slot, 1);
  const next = lanes.slice();
  next[index] = { ...lane, children };
  return next;
}

interface Card {
  data: { blockId?: string };
}

interface Board {
  children: { children: Card[] }[];
  data: {
    archive: Card[];
    history?: Record<string, unknown[]>;
    historyRaw?: string;
    relations?: Record<string, { card: string }[]>;
    relationsRaw?: string;
    epics?: Record<string, { cards: string[] }>;
    epicsRaw?: string;
  };
}

function* blockIds(board: Board) {
  for (const lane of board.children) {
    for (const item of lane.children) if (item.data.blockId) yield item.data.blockId;
  }
  for (const item of board.data.archive) if (item.data.blockId) yield item.data.blockId;
}

// Preserve unknown fields, empty unrelated records and the map identity on a no-op.
function pruneMap<T>(
  entries: Record<string, T>,
  gone: ReadonlySet<string>,
  clean?: (entry: T) => T | undefined
) {
  let result: Record<string, T> | undefined;
  for (const [id, entry] of Object.entries(entries)) {
    const next = gone.has(id) ? undefined : clean ? clean(entry) : entry;
    if (next === entry) continue;
    result ??= { ...entries };
    if (next === undefined) delete result[id];
    else result[id] = next;
  }
  return result ?? entries;
}

/** On a plugin edit only, clean references to IDs that actually left the owning board. */
export function pruneCardReferences<B extends Board>(
  before: Board,
  after: B,
  recordHistory: boolean
): B {
  const data = after.data;
  const { history, relations, epics } = data;
  if (!(recordHistory && history) && !relations && !epics) return after;

  // A reference already absent before this edit may come from a hand-edited file.
  const gone = new Set(blockIds(before));
  for (const id of blockIds(after)) gone.delete(id);
  if (!gone.size) return after;

  const next = { ...data };
  if (recordHistory && history && data.historyRaw === undefined)
    next.history = pruneMap(history, gone);
  if (relations && data.relationsRaw === undefined) {
    next.relations = pruneMap(relations, gone, (list) => {
      const kept = list.filter((relation) => !gone.has(relation.card));
      if (kept.length === list.length) return list;
      return kept.length ? kept : undefined;
    });
  }
  if (epics && data.epicsRaw === undefined) {
    next.epics = pruneMap(epics, gone, (epic) => {
      const cards = epic.cards.filter((id) => !gone.has(id));
      return cards.length === epic.cards.length ? epic : { ...epic, cards };
    });
  }
  if (history === next.history && relations === next.relations && epics === next.epics)
    return after;
  return { ...after, data: next };
}
