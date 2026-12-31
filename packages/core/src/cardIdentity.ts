interface CardIdentity {
  id: string;
  data: { blockId?: string };
}

/** The first persistent ID may have been assigned while the card was selected. */
export function matchesIdentity(live: CardIdentity | undefined, expected: CardIdentity): boolean {
  return (
    !!live &&
    !!expected.id &&
    live.id === expected.id &&
    (expected.data.blockId === undefined || live.data.blockId === expected.data.blockId)
  );
}

/**
 * Resolve a selection across lanes and the archive. A reused block ID alone cannot identify
 * a replacement card, and ambiguous IDs must never receive shared metadata.
 */
export function currentPlacement<P extends { item: CardIdentity }>(
  placements: readonly P[],
  expected: CardIdentity
): P | undefined {
  const matches = placements.filter(({ item }) => item.id === expected.id);
  if (matches.length !== 1 || !matchesIdentity(matches[0].item, expected)) return;
  const [match] = matches;
  const id = match.item.data.blockId;
  if (id && placements.some((p) => p !== match && p.item.data.blockId === id)) return;
  return match;
}

/** References in relations and epics must name exactly one card, counting the archive. */
export function isUniqueBlockId(ids: readonly (string | undefined)[], id: string): boolean {
  const first = ids.indexOf(id);
  return !!id && first >= 0 && first === ids.lastIndexOf(id);
}
