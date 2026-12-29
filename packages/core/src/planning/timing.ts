import { ordinal } from './calendar.js';
import type { PlannedCard } from './days.js';
import { type CardRef, cardKey } from './goals.js';
import type { PlanningData } from './note.js';
import { liveCard } from './transfers.js';

type Span = { start: string; end: string };
export interface TimingHistory {
  done: boolean;
  archived: boolean;
  doneMarks: readonly string[];
  events: readonly { day: string; type: string; mark?: string }[];
}

// Filter by the same snapshot owner as the daily totals, then resolve the current identity.
export function reviewCards(days: PlanningData['days'], span: Span, boards: readonly string[]) {
  const selected = new Set(boards);
  const unique = new Map<string, PlannedCard>();
  for (const day of days) {
    if (day.day < span.start || day.day > span.end) continue;
    for (const item of [
      ...day.cards,
      ...day.changes.flatMap((ch) => (ch.type === 'add' ? [ch.item] : [])),
    ]) {
      if (!selected.has(item.card.board)) continue;
      const card = liveCard(day, item.card);
      unique.set(cardKey(card), { ...item, card });
    }
  }
  return [...unique.values()];
}

function timeline(history: TimingHistory, cutoff: string, today: string) {
  const events = history.events.filter((e) => e.day <= cutoff);
  const first = events[0];
  if (first?.type !== 'created') return;
  let archived = false;
  let last = first.day;
  let completed: string | undefined;
  for (const event of events.slice(1)) {
    if (event.day < last || event.type === 'created') return;
    last = event.day;
    if (event.type === 'archived') archived = true;
    if (event.type === 'restored') archived = false;
    if (event.type === 'checked' && !event.mark) return;
    if (event.type === 'checked' && event.mark && history.doneMarks.includes(event.mark))
      completed ??= event.day;
    else if (event.type === 'unchecked' || event.type === 'checked') completed = undefined;
  }
  if (cutoff === today && (Boolean(completed) !== history.done || archived !== history.archived))
    return;
  return { created: first.day, completed, last, archived };
}

export function reviewTiming(
  items: readonly PlannedCard[],
  span: Span,
  today: string,
  lookup: (card: CardRef) => TimingHistory | undefined
) {
  const cutoff = span.end < today ? span.end : today;
  const completed: { title: string; days: number }[] = [];
  const inactive: { title: string; days: number; last: string }[] = [];
  let missing = 0;
  for (const item of items) {
    const history = lookup(item.card);
    const row = history && timeline(history, cutoff, today);
    if (!row) {
      missing++;
      continue;
    }
    if (row.completed && row.completed >= span.start)
      completed.push({ title: item.title, days: ordinal(row.completed) - ordinal(row.created) });
    if (!row.completed && !row.archived) {
      const days = ordinal(cutoff) - ordinal(row.last);
      if (days >= 7) inactive.push({ title: item.title, days, last: row.last });
    }
  }
  inactive.sort((a, b) => b.days - a.days);
  const sorted = completed.map((row) => row.days).sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length
    ? (sorted[mid] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2
    : undefined;
  return { completed, missing, median, inactive };
}

/** Report a quiet open epic only with consistent evidence for the whole group. */
export function inactiveSince(
  today: string,
  epic: TimingHistory | undefined,
  members: readonly (TimingHistory | undefined)[]
) {
  if (!epic || epic.done || epic.archived) return;
  let last = timeline(epic, today, today)?.last;
  if (!last) return;
  for (const member of members) {
    const row = member && timeline(member, today, today);
    if (!row) return;
    if (row.last > last) last = row.last;
  }
  return ordinal(today) - ordinal(last) >= 7 ? last : undefined;
}
