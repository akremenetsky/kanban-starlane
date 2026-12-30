interface Card {
  id: string;
  data: { blockId?: string };
}
interface Lane {
  id: string;
  children: Card[];
}

/** An absent card can still own history, relations or epic membership after a Markdown edit. */
export function reservedBlockIds(
  used: ReadonlySet<string>,
  history?: object,
  relations?: Record<string, { card: string }[]>,
  epics?: Record<string, { cards: string[] }>
): Set<string> {
  const ids = new Set(used);
  for (const id of Object.keys(history ?? {})) ids.add(id);
  for (const [id, list] of Object.entries(relations ?? {})) {
    ids.add(id);
    for (const relation of list) ids.add(relation.card);
  }
  for (const [id, epic] of Object.entries(epics ?? {})) {
    ids.add(id);
    for (const card of epic.cards) ids.add(card);
  }
  return ids;
}

function withoutBlockId<T extends Card>(item: T): T {
  const data = { ...item.data };
  delete data.blockId;
  return { ...item, data };
}

/** Reserve the entire incoming batch before assigning IDs so later cards keep their own. */
export function assignBlockIds<T extends { data: { blockId?: string } }>(
  items: T[],
  reserved: ReadonlySet<string>,
  always: boolean,
  allocate: (used: Set<string>) => string
): T[] {
  const claimed = new Set<string>();
  const used = new Set(reserved);
  for (const item of items) if (item.data.blockId) used.add(item.data.blockId);
  return items.map((item) => {
    const id = item.data.blockId;
    if (id ? reserved.has(id) || claimed.has(id) : always) {
      const blockId = allocate(used);
      used.add(blockId);
      return { ...item, data: { ...item.data, blockId } };
    }
    if (id) claimed.add(id);
    return item;
  });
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
  return insertAt(lanes, [lane, slot], () => assignBlockIds(items, reserved, false, allocate));
}

/** Transfer history has already reserved the incoming cards' block IDs. */
export function insertPreparedCards<L extends Lane>(
  lanes: L[],
  path: readonly number[],
  items: L['children']
): L[] {
  return insertAt(lanes, path, () => items);
}

function insertAt<L extends Lane>(
  lanes: L[],
  path: readonly number[],
  prepare: () => L['children']
): L[] {
  const [lane, slot] = path;
  const current = lanes[lane];
  if (
    path.length !== 2 ||
    !Number.isInteger(lane) ||
    !current ||
    !Number.isInteger(slot) ||
    slot < 0 ||
    slot > current.children.length
  )
    return lanes;
  const items = prepare();
  if (!items.length) return lanes;
  const next = lanes.slice();
  next[lane] = {
    ...current,
    children: [...current.children.slice(0, slot), ...items, ...current.children.slice(slot)],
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

interface TextCard extends Card {
  data: Card['data'] & { titleRaw: string; checkChar: string };
}

/** The first part edits the original in place. Only the remaining lines create new work. */
export function splitCard<T extends TextCard, L extends { id: string; children: T[] }>(
  lanes: L[],
  path: readonly number[],
  id: string,
  host: {
    edit: (original: T, text: string) => T;
    create: (text: string, mark: string) => T;
    reserved: ReadonlySet<string>;
    allocate: (used: Set<string>) => string;
  }
): L[] {
  const [lane, index] = path;
  const source = lanes[lane]?.children[index];
  if (path.length !== 2 || !source || source.id !== id) return lanes;
  const [first, ...rest] = source.data.titleRaw.split(/[\r\n]+/).map((line) => line.trim());
  if (!rest.length) return lanes;
  const children = lanes[lane].children.slice();
  children[index] = host.edit(source, first);
  const next = lanes.slice();
  next[lane] = { ...lanes[lane], children };
  return insertCards(
    next,
    lane,
    index + 1,
    rest.map((text) => host.create(text, ' ')),
    host.reserved,
    host.allocate
  );
}
