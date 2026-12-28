/** Card sizes (estimation), smallest first. Written as a tag such as `#size/M`. */
export const CARD_SIZES = ['XS', 'S', 'M', 'L', 'XL'] as const;
export type CardSize = (typeof CARD_SIZES)[number];

/** The size a tag stands for, e.g. `#size/M` with the word `size` (any case), or null. */
export function parseSizeTag(tag: string, word: string): CardSize | null {
  const prefix = `#${word}/`.toLowerCase();
  if (!tag.toLowerCase().startsWith(prefix)) return null;
  const size = tag.slice(prefix.length).toUpperCase();
  return (CARD_SIZES as readonly string[]).includes(size) ? (size as CardSize) : null;
}

/** The tag written for a size. */
export function sizeTag(size: CardSize, word: string) {
  return `#${word}/${size}`;
}

export function sizeTotals(
  sizes: Iterable<CardSize | undefined>,
  weights: Record<CardSize, number>
) {
  const counts: Partial<Record<CardSize, number>> = {};
  let total = 0;
  for (const size of sizes) {
    if (!size) continue;
    counts[size] = (counts[size] ?? 0) + 1;
    total += weights[size];
  }
  return CARD_SIZES.some((size) => counts[size]) ? { total, counts } : null;
}

/** Only entering or leaving a completing lane can change completion on a move. */
export function completionChange(
  from: boolean | undefined,
  to: boolean | undefined,
  done: boolean
): boolean | undefined {
  if ((!from && !to) || Boolean(to) === done) return undefined;
  return Boolean(to);
}

/** Legacy boards count archived items as finished until the owner explicitly opts out. */
export function countsAsDone(checked: boolean, archived: boolean, separateArchive: boolean) {
  return checked || (archived && !separateArchive);
}

/** A configured destination must still exist, be unique and mark cards complete. */
export function completionDestination(
  lanes: readonly { title: string; shouldMarkItemsComplete?: boolean }[],
  name?: string
) {
  if (!name) return -1;
  const index = lanes.findIndex((l) => l.title === name);
  return index >= 0 &&
    lanes[index].shouldMarkItemsComplete &&
    !lanes.slice(index + 1).some((l) => l.title === name)
    ? index
    : -1;
}
