interface Placement {
  item: { id: string; data: { blockId?: string } };
}

interface Match<P> {
  current: P;
  previous?: P;
  blockId?: string;
}

/** Match cards in their new order and determine which IDs survive before allocating new ones. */
export function matchHistoryCards<P extends Placement>(
  before: readonly P[],
  after: readonly P[]
): Match<P>[] {
  const byInstance = new Map<string, P>();
  const byBlock = new Map<string, P>();
  for (const placement of before) {
    const { id, data } = placement.item;
    byInstance.set(id, placement);
    if (data.blockId) byBlock.set(data.blockId, placement);
  }

  const used = new Set<P>();
  function take(previous: P | undefined) {
    if (!previous || used.has(previous)) return;
    used.add(previous);
    return previous;
  }

  // All surviving instances claim their history before a copy can match by block ID.
  const matches: Match<P>[] = after.map((current) => ({
    current,
    previous: take(byInstance.get(current.item.id)),
  }));

  const owners = new Map<string, Match<P>>();
  for (const match of matches) {
    const supplied = match.current.item.data.blockId;
    if (!match.previous && supplied) match.previous = take(byBlock.get(supplied));
    // Tasks can rebuild a card without its ID. A prior owner outranks an earlier copy.
    const original = match.previous?.item.data.blockId;
    const id = supplied ?? original;
    if (!id) continue;
    const owner = owners.get(id);
    if (owner && original !== id) continue;
    if (owner) owner.blockId = undefined;
    match.blockId = id;
    owners.set(id, match);
  }
  return matches;
}
