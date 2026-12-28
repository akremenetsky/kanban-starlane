import { ordinal } from './calendar.js';
import { type CardRef, cardKey } from './goals.js';

export type Quantity = { amount: number } & (
  { unit: 'points'; scale: string } | { unit: 'minutes' | 'cards' }
);
export interface PlannedCard {
  card: CardRef;
  title: string;
  focus: boolean;
  estimate?: Quantity;
  goalId?: string;
  carryOver?: boolean;
}
export interface DayPlan {
  day: string;
  cards: readonly PlannedCard[];
  capacity?: Quantity;
}
export type DayChange =
  { type: 'add'; item: PlannedCard } | { type: 'withdraw' | 'complete' | 'reopen'; card: CardRef };
export interface WeeklyOutcome {
  result: string;
  goalId?: string;
  cards: readonly CardRef[];
}
export interface WeeklyPlan {
  start: string;
  outcomes: readonly WeeklyOutcome[];
}

function measure(q: Quantity) {
  if (!Number.isFinite(q.amount) || q.amount < 0) throw new Error('Invalid quantity');
  if (q.unit === 'points') {
    if (!q.scale.trim()) throw new Error('Missing scale');
    return q.unit + '/' + q.scale;
  }
  return q.unit;
}

function unique(cards: readonly PlannedCard[]) {
  const seen = new Set<string>();
  return cards.filter((item) => {
    const key = cardKey(item.card);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function startDay(day: string, cards: readonly PlannedCard[], capacity?: Quantity): DayPlan {
  ordinal(day);
  if (capacity) measure(capacity);
  const baseline = unique(cards).map((item) => {
    if (item.estimate) measure(item.estimate);
    return {
      ...item,
      card: { ...item.card },
      ...(item.estimate ? { estimate: { ...item.estimate } } : {}),
    };
  });
  return { day, cards: baseline, ...(capacity ? { capacity: { ...capacity } } : {}) };
}

export function reviewDay(plan: DayPlan, changes: readonly DayChange[]) {
  const planned = new Set(plan.cards.map((i) => cardKey(i.card)));
  const added = new Set<string>(),
    done = new Set<string>(),
    withdrawn = new Set<string>(),
    reopened = new Set<string>();
  for (const change of changes) {
    if (change.type === 'add') {
      const id = cardKey(change.item.card);
      if (!planned.has(id)) added.add(id);
      withdrawn.delete(id);
      continue;
    }
    const id = cardKey(change.card);
    if (!planned.has(id) && !added.has(id)) throw new Error('Untracked card');
    if (change.type === 'withdraw') withdrawn.add(id);
    if (change.type === 'complete') done.add(id);
    if (change.type === 'reopen' && done.delete(id)) reopened.add(id);
  }
  const plannedDone = [...done].filter((id) => planned.has(id)).length;
  return {
    planned: planned.size,
    added: added.size,
    plannedDone,
    addedDone: done.size - plannedDone,
    totalDone: done.size,
    withdrawn: withdrawn.size,
    reopened: reopened.size,
  };
}

export function workload(cards: readonly PlannedCard[]) {
  const totals = new Map<string, Quantity>();
  let missing = 0;
  const items = unique(cards);
  for (const { estimate } of items) {
    if (!estimate) {
      missing++;
      continue;
    }
    const key = measure(estimate);
    const current = totals.get(key);
    if (current) current.amount += estimate.amount;
    else totals.set(key, { ...estimate });
  }
  return { cards: items.length, missing, totals: [...totals.values()] };
}

export function reserve(capacity: Quantity, pastInterruptions: readonly Quantity[]) {
  const unit = measure(capacity);
  const comparable = pastInterruptions.filter((sample) => measure(sample) === unit);
  if (!comparable.length) return undefined;
  const mean = comparable.reduce((s, q) => s + q.amount, 0) / comparable.length;
  return { samples: comparable.length, amount: Math.min(capacity.amount, Math.ceil(mean)) };
}

interface Interval {
  start: number;
  end: number;
}
function validateInterval({ start, end }: Interval) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start)
    throw new Error('Invalid interval');
}
export function trackedMinutes(intervals: readonly Interval[], window: Interval) {
  validateInterval(window);
  let cursor = window.start,
    elapsed = 0;
  for (const segment of [...intervals].sort((a, b) => a.start - b.start)) {
    validateInterval(segment);
    const end = Math.min(segment.end, window.end);
    elapsed += Math.max(0, end - Math.max(cursor, segment.start));
    cursor = Math.max(cursor, end);
  }
  return elapsed / 60000;
}
