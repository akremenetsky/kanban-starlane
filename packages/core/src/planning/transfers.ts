import type { DayPlan } from './days.js';
import { type CardRef, cardKey } from './goals.js';
import type { PlanningData } from './note.js';

export interface CardTransfer {
  from: CardRef;
  to: CardRef;
}

export function liveCard(day: DayPlan | undefined, original: CardRef): CardRef {
  return day?.locations?.find((pair) => cardKey(pair.from) === cardKey(original))?.to ?? original;
}

/** Follow a confirmed transfer without rewriting the baseline or its events. */
export function followTransfers(
  data: PlanningData,
  moves: readonly CardTransfer[],
  weekStart: string,
  today: string
): PlanningData {
  const byKey = new Map(moves.map((m) => [cardKey(m.from), m.to]));
  let changed = false;
  const follow = (card: CardRef) => {
    const next = byKey.get(cardKey(card));
    if (next) changed = true;
    return next ?? card;
  };
  const previous = data.days
    .filter((d) => d.day < today)
    .map((d) => d.day)
    .sort()
    .pop();
  const links = data.links.map((l) => ({ ...l, card: follow(l.card) }));
  const weeks = data.weeks.map((w) =>
    w.start < weekStart
      ? w
      : { ...w, outcomes: w.outcomes.map((o) => ({ ...o, cards: o.cards.map(follow) })) }
  );
  const days = data.days.map((d) => {
    if (d.day < today && d.day !== previous) return d;
    const items = [...d.cards, ...d.changes.flatMap((ch) => (ch.type === 'add' ? [ch.item] : []))];
    const originals = new Map(items.map((i) => [cardKey(i.card), i.card]));
    const locations: CardTransfer[] = [];
    let moved = false;
    for (const from of originals.values()) {
      const current = liveCard(d, from);
      const to = follow(current);
      if (to !== current) moved = true;
      if (cardKey(from) !== cardKey(to)) locations.push({ from, to });
    }
    return moved ? { ...d, locations } : d;
  });
  return changed ? { ...data, links, weeks, days } : data;
}

/** A board rename follows the same file, including references in historical snapshots. */
export function followRename(data: PlanningData, oldPath: string, path: string): PlanningData {
  let changed = false;
  const card = (ref: CardRef) => {
    if (ref.board !== oldPath) return ref;
    changed = true;
    return { ...ref, board: path };
  };
  const next = {
    ...data,
    links: data.links.map((l) => ({ ...l, card: card(l.card) })),
    weeks: data.weeks.map((w) => ({
      ...w,
      outcomes: w.outcomes.map((o) => ({ ...o, cards: o.cards.map(card) })),
    })),
    days: data.days.map((d) => ({
      ...d,
      ...(d.locations
        ? { locations: d.locations.map((pair) => ({ from: card(pair.from), to: card(pair.to) })) }
        : {}),
      cards: d.cards.map((i) => ({ ...i, card: card(i.card) })),
      changes: d.changes.map((ch) =>
        ch.type === 'add'
          ? { ...ch, item: { ...ch.item, card: card(ch.item.card) } }
          : { ...ch, card: card(ch.card) }
      ),
    })),
  };
  return changed ? next : data;
}
