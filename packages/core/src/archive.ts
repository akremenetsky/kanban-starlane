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

export interface RestoreRequest {
  boardId: string;
  card: { blockId: string } | { instanceId: string };
  laneId: string;
  slot: number;
}

/** Restore an unambiguous archived card on its owner without applying move completion rules. */
export function restoreCard<T extends Card, L extends Lane<T>>(
  board: { id: string; children: L[]; data: { archive: T[] } },
  request: RestoreRequest
): { lanes: L[]; archive: T[] } | undefined {
  const { card, laneId, slot, boardId } = request;
  if (!boardId || board.id !== boardId || !laneId || !Number.isInteger(slot) || slot < 0) return;
  if ('blockId' in card === 'instanceId' in card) return;
  const lanes = board.children;
  const target = lanes.findIndex((l) => l.id === laneId);
  if (
    target < 0 ||
    slot > lanes[target].children.length ||
    lanes.some((l, i) => i !== target && l.id === laneId)
  )
    return;
  const archive = board.data.archive;
  const index = archive.findIndex((item) =>
    'blockId' in card
      ? !!card.blockId && item.data.blockId === card.blockId
      : !!card.instanceId && item.id === card.instanceId
  );
  if (index < 0) return;
  const original = archive[index];
  const { blockId } = original.data;
  // A conflicting ID could attach this card's history or relations to a different card.
  const conflicts = (item: T) =>
    item.id === original.id || (!!blockId && item.data.blockId === blockId);
  if (
    archive.some((item, i) => i !== index && conflicts(item)) ||
    lanes.some((lane) => lane.children.some(conflicts))
  )
    return;
  const remaining = archive.slice();
  remaining.splice(index, 1);
  const children = lanes[target].children.slice();
  children.splice(slot, 0, original);
  const next = lanes.slice();
  next[target] = { ...lanes[target], children };
  return { lanes: next, archive: remaining };
}

/** Keep the existing tail order. In older boards a zero limit also kept every card. */
export function limitArchive<T>(archive: T[], limit: number | undefined): T[] {
  return limit !== undefined && Number.isSafeInteger(limit) && limit > 0 && archive.length > limit
    ? archive.slice(-limit)
    : archive;
}
