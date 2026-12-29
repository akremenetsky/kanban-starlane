import type { WeeklyOutcome } from './days.js';
import { cardKey } from './goals.js';

/** Add only unplanned originals. A goal can have several distinct weekly results. */
export function carryOutcome(current: readonly WeeklyOutcome[], source: WeeklyOutcome) {
  const seen = new Set(current.flatMap((o) => o.cards.map(cardKey)));
  const cards = source.cards.filter((card) => {
    const key = cardKey(card);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (!cards.length) return current;
  const existing = current.find((o) => o.result === source.result && o.goalId === source.goalId);
  if (!existing) return [...current, { ...source, cards }];
  return current.map((o) => (o === existing ? { ...o, cards: [...o.cards, ...cards] } : o));
}
