interface Card {
  id: string;
  data: { blockId?: string };
}
interface Lane {
  id: string;
  children: Card[];
}

function withoutBlockId<T extends Card>(item: T): T {
  const data = { ...item.data };
  delete data.blockId;
  return { ...item, data };
}

/** Insert parsed cards at a live slot. Only the first claimant of an unused block ID keeps it. */
export function insertCards<L extends Lane>(
  lanes: L[],
  lane: number,
  slot: number,
  items: L['children'],
  reserved: ReadonlySet<string>,
  allocate: (used: Set<string>) => string
): L[] {
  const current = lanes[lane];
  if (
    !current ||
    !Number.isInteger(slot) ||
    slot < 0 ||
    slot > current.children.length ||
    !items.length
  )
    return lanes;
  const claimed = new Set<string>();
  const used = new Set(reserved);
  for (const item of items) if (item.data.blockId) used.add(item.data.blockId);
  const added = items.map((item) => {
    const id = item.data.blockId;
    if (!id) return item;
    if (reserved.has(id) || claimed.has(id)) {
      const blockId = allocate(used);
      used.add(blockId);
      return { ...item, data: { ...item.data, blockId } };
    }
    claimed.add(id);
    return item;
  });
  const next = lanes.slice();
  next[lane] = {
    ...current,
    children: [...current.children.slice(0, slot), ...added, ...current.children.slice(slot)],
  };
  return next;
}

/** Copies precede the original. Persistent IDs and their history stay with the original. */
export function duplicateEntry<L extends Lane>(
  lanes: L[],
  path: readonly number[],
  allocate: () => string
): L[] {
  const [index, slot] = path;
  const lane = lanes[index];
  if (!lane) return lanes;
  const copy = (item: Card) => ({ ...withoutBlockId(item), id: allocate() });
  const next = lanes.slice();
  if (path.length === 1) {
    next.splice(index, 0, { ...lane, id: allocate(), children: lane.children.map(copy) });
  } else if (path.length === 2 && lane.children[slot]) {
    const children = lane.children.slice();
    children.splice(slot, 0, copy(children[slot]));
    next[index] = { ...lane, children };
  } else return lanes;
  return next;
}
