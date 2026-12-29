interface Card {
  id: string;
  data: { checkChar: string; blockId?: string };
}

interface Lane<T extends Card> {
  id: string;
  data: { shouldMarkItemsComplete?: boolean };
  children: T[];
}

export type ArchiveRequest =
  | { kind: 'card'; lane: number; index: number; id: string }
  | { kind: 'lane'; lane: number; id: string; remove: boolean }
  | { kind: 'completed'; isDone: (mark: string) => boolean };

/** Return only changed collections. A stale position or an empty selection has no effect. */
export function archiveCards<T extends Card, L extends Lane<T>>(
  lanes: L[],
  archive: T[],
  request: ArchiveRequest,
  stamp?: (item: T) => T
): { lanes: L[]; archive: T[] } | undefined {
  const next = lanes.slice();
  const selected: T[] = [];
  if (request.kind === 'completed') {
    lanes.forEach((lane, index) => {
      const children = lane.children.filter((item) => {
        if (!lane.data.shouldMarkItemsComplete && !request.isDone(item.data.checkChar)) return true;
        selected.push(item);
        return false;
      });
      if (children.length !== lane.children.length) next[index] = { ...lane, children };
    });
    if (!selected.length) return;
  } else {
    const lane = lanes[request.lane];
    if (!lane) return;
    if (request.kind === 'lane') {
      if (lane.id !== request.id) return;
      if (request.remove) next.splice(request.lane, 1);
      else if (lane.children.length) next[request.lane] = { ...lane, children: [] };
      else return;
      for (const child of lane.children) selected.push(child);
    } else {
      const item = lane.children[request.index];
      if (!item || item.id !== request.id) return;
      selected.push(item);
      const children = lane.children.slice();
      children.splice(request.index, 1);
      next[request.lane] = { ...lane, children };
    }
  }
  const cards = stamp ? selected.map(stamp) : selected;
  // Existing boards prepend whole lists and append single cards and completed batches.
  return {
    lanes: next,
    archive: request.kind === 'lane' ? [...cards, ...archive] : [...archive, ...cards],
  };
}
