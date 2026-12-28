import { type Period, ordinal } from './calendar.js';
import {
  type DayChange,
  type DayPlan,
  type PlannedCard,
  type WeeklyPlan,
  reviewDay,
  startDay,
  workload,
} from './days.js';
import { type Area, type CardRef, type Goal, cardKey, validateGoals } from './goals.js';

export interface PlanningData {
  version: 1;
  areas: Area[];
  goals: Goal[];
  weeks: WeeklyPlan[];
  links: { card: CardRef; goalId: string; qualifies?: boolean }[];
  days: (DayPlan & { changes: DayChange[] })[];
  reviews: { period: Period; conclusion: string; next: string }[];
}

export function emptyPlanning(): PlanningData {
  return { version: 1, links: [], areas: [], goals: [], weeks: [], days: [], reviews: [] };
}

function requireValid(ok: unknown): asserts ok {
  if (!ok) throw new Error('Invalid Starlane planning data');
}
function text(value: string) {
  requireValid(typeof value === 'string' && value.trim().length);
}
function bounds(p: Period) {
  text(p.start);
  const start = ordinal(p.start);
  if (p.end !== undefined) requireValid(ordinal(p.end) >= start);
}
function reference(card: CardRef) {
  text(card.board);
  text(card.blockId);
  requireValid(
    !/[\\:\0]/.test(card.board) && card.board.split('/').every((s) => s && s !== '.' && s !== '..')
  );
  requireValid(!/[\s\0]/.test(card.blockId));
}
function uniqueDays(days: string[]) {
  days.forEach(ordinal);
  requireValid(new Set(days).size === days.length);
}
function checkCard(item: PlannedCard) {
  reference(item.card);
  if (item.lane !== undefined) requireValid(typeof item.lane === 'string');
  if (item.tags !== undefined) {
    requireList(item.tags);
    item.tags.forEach(text);
  }
  text(item.title);
  requireValid(typeof item.focus === 'boolean');
  if (item.carryOver !== undefined) requireValid(typeof item.carryOver === 'boolean');
  if (item.goalId !== undefined) text(item.goalId);
  if (item.estimate !== undefined)
    requireValid(['points', 'minutes', 'cards'].includes(item.estimate.unit));
  workload([item]);
}

function requireList(value: unknown) {
  requireValid(Array.isArray(value));
}

function validate(data: PlanningData) {
  requireValid(data.version === 1);
  for (const list of [data.areas, data.goals, data.links, data.weeks, data.days, data.reviews])
    requireValid(Array.isArray(list));
  for (const area of data.areas) {
    text(area.id);
    text(area.name);
    text(area.icon);
    text(area.color);
  }
  for (const g of data.goals) {
    text(g.id);
    text(g.areaId);
    text(g.outcome);
    bounds(g.period);
    requireValid(['active', 'maintenance', 'paused', 'achieved', 'dropped'].includes(g.status));
    if (g.owner !== undefined) text(g.owner);
    if (g.confidence !== undefined) requireValid(['low', 'medium', 'high'].includes(g.confidence));
    if (g.review !== undefined) text(g.review.reason);
    requireValid(Array.isArray(g.measurements));
    const m = g.metric;
    requireValid(['numeric', 'milestone', 'weekly', 'cumulative', 'maintenance'].includes(m.kind));
    if (m.kind === 'numeric') {
      text(m.unit);
      requireValid(Number.isFinite(m.start) && Number.isFinite(m.target));
      if (m.linear !== undefined) requireValid(typeof m.linear === 'boolean');
    }
    if (m.kind === 'maintenance' && m.unit !== undefined) text(m.unit);
  }
  validateGoals(data.goals, data.areas);
  const goals = new Set(data.goals.map((g) => g.id));
  const linked = new Set<string>();
  requireValid(Array.isArray(data.links));
  for (const link of data.links) {
    reference(link.card);
    const id = cardKey(link.card);
    requireValid(!linked.has(id) && goals.has(link.goalId));
    if (link.qualifies !== undefined) requireValid(typeof link.qualifies === 'boolean');
    linked.add(id);
  }
  uniqueDays(data.weeks.map((w) => w.start));
  for (const week of data.weeks) {
    requireList(week.outcomes);
    for (const outcome of week.outcomes) {
      text(outcome.result);
      if (outcome.goalId !== undefined) text(outcome.goalId);
      requireValid(Array.isArray(outcome.cards));
      outcome.cards.forEach(reference);
    }
  }
  uniqueDays(data.days.map((d) => d.day));
  for (const day of data.days) {
    requireList(day.cards);
    requireList(day.changes);
    if (day.capacity !== undefined)
      requireValid(['points', 'minutes', 'cards'].includes(day.capacity.unit));
    day.cards.forEach(checkCard);
    requireValid(new Set(day.cards.map((c) => cardKey(c.card))).size === day.cards.length);
    startDay(day.day, day.cards, day.capacity);
    for (const change of day.changes) {
      if (change.type === 'add') checkCard(change.item);
      else {
        requireValid(['complete', 'withdraw', 'reopen'].includes(change.type));
        reference(change.card);
      }
    }
    if (day.locations !== undefined) {
      requireList(day.locations);
      const refs = [
        ...day.cards,
        ...day.changes.flatMap((ch) => (ch.type === 'add' ? [ch.item] : [])),
      ];
      const live = new Map(refs.map((i) => [cardKey(i.card), cardKey(i.card)]));
      const seen = new Set<string>();
      for (const pair of day.locations) {
        reference(pair.from);
        reference(pair.to);
        const key = cardKey(pair.from);
        requireValid(live.has(key) && !seen.has(key));
        seen.add(key);
        live.set(key, cardKey(pair.to));
      }
      requireValid(new Set(live.values()).size === live.size);
    }
    reviewDay(day, day.changes);
  }
  for (const r of data.reviews) {
    bounds(r.period);
    requireValid(typeof r.conclusion === 'string' && typeof r.next === 'string');
  }
}

const marker = '```starlane-planning';
function locate(markdown: string) {
  const markers = Array.from(
    markdown.replace(/^\uFEFF/, '').matchAll(/^[ \t]*`{3,}[ \t]*starlane-planning[^\r\n]*/gim)
  );
  if (!markers.length) return undefined;
  const first = markers[0];
  requireValid(markers.length === 1 && first[0].trimEnd() === marker);
  const start = (markdown.startsWith('\uFEFF') ? 1 : 0) + (first.index ?? 0) + first[0].length;
  const endFence = /^```[ \t]*\r?$/gm;
  endFence.lastIndex = start;
  const end = endFence.exec(markdown)?.index;
  requireValid(end !== undefined);
  const data = JSON.parse(markdown.slice(start, end)) as PlanningData;
  validate(data);
  return { data, start, end };
}

export function readPlanning(markdown: string, required = false): PlanningData {
  const block = locate(markdown);
  if (required && !block) throw Error('Missing planning block');
  return block?.data ?? emptyPlanning();
}

export function writePlanning(original: string, data: PlanningData): string {
  validate(data);
  const block = locate(original);
  const newline = original.includes('\r\n') ? '\r\n' : '\n';
  const json = JSON.stringify(data, null, 2).replace(/\n/g, newline);
  if (block) {
    if (JSON.stringify(data) === JSON.stringify(block.data)) return original;
    return original.slice(0, block.start) + newline + json + newline + original.slice(block.end);
  }
  return (
    (original || '# Starlane') +
    newline +
    newline +
    marker +
    newline +
    json +
    newline +
    '```' +
    newline
  );
}
