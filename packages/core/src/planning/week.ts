import { ordinal } from './calendar.js';
import type { WeeklyOutcome } from './days.js';
import { type CardRef, type Goal, cardKey, goalProgress } from './goals.js';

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

/** Separate the weekly plan from the freshness of measurements on current goals. */
export function weekGaps(
  goals: readonly Goal[],
  outcomes: readonly WeeklyOutcome[],
  today: string,
  resolve: (card: CardRef) => { goalId?: string } | undefined
) {
  const planned = new Set<string>();
  for (const outcome of outcomes)
    for (const card of outcome.cards) {
      const action = resolve(card);
      if (!action) continue;
      if (action.goalId) planned.add(action.goalId);
      if (outcome.goalId) planned.add(outcome.goalId);
    }
  const unplanned: Goal[] = [];
  const stale: { goal: Goal; last?: string }[] = [];
  const now = ordinal(today);
  for (const goal of goals) {
    if (goal.status !== 'active' && goal.status !== 'maintenance') continue;
    if (goal.period.start > today || (goal.period.end && goal.period.end < today)) continue;
    if (!planned.has(goal.id)) unplanned.push(goal);
    if (goal.metric.kind !== 'numeric' && goal.metric.kind !== 'maintenance') continue;
    const last = goalProgress(goal, today, []).lastMeasurement;
    if (now - ordinal(last ?? goal.period.start) >= 7) stale.push({ goal, last });
  }
  return { unplanned, stale };
}
