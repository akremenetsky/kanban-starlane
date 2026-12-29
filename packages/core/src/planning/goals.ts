import { type Period, ordinal, weekOf } from './calendar.js';

export interface CardRef {
  board: string;
  blockId: string;
}
export function cardKey({ board, blockId }: CardRef) {
  if (!board.trim() || !blockId.trim()) throw new Error('Missing owner or block ID');
  return JSON.stringify([board, blockId]);
}

export interface Area {
  id: string;
  name: string;
  icon: string;
  color: string;
}
export type Metric =
  | { kind: 'numeric'; start: number; target: number; unit: string; linear?: boolean }
  | { kind: 'maintenance'; min: number; max: number; unit?: string }
  | { kind: 'milestone'; achievedOn?: string }
  | { kind: 'cumulative'; target: number }
  | { kind: 'weekly'; threshold: number; weekStart?: number };
export interface Goal {
  id: string;
  areaId: string;
  parentId?: string;
  outcome: string;
  period: Period;
  status: 'active' | 'maintenance' | 'paused' | 'achieved' | 'dropped';
  owner?: string;
  confidence?: 'low' | 'medium' | 'high';
  metric: Metric;
  measurements: readonly { day: string; value: number }[];
  review?: { score?: number; reason: string };
}
export interface Activity {
  goalId: string;
  card: CardRef;
  day: string;
  qualifies: boolean;
}
export interface Progress {
  lastMeasurement?: string;
  lastActivity?: string;
  activityCount: number;
  needsReview: boolean;
  value?: number;
  progress?: number;
  bar?: number;
  pace?: 'on-track' | 'near' | 'behind';
  thisWeek?: number;
  weeks?: number;
  inRange?: boolean;
}

function validateGoal(goal: Goal) {
  const {
    metric: m,
    review,
    period: { start, end },
  } = goal;
  const from = ordinal(start);
  if (!goal.id.trim() || !goal.outcome.trim() || (end !== undefined && ordinal(end) < from))
    throw new Error('Invalid goal');
  if (goal.status === 'dropped' && !review?.reason.trim())
    throw new Error('Missing reason for dropping goal');
  if (
    review &&
    (!review.reason.trim() ||
      (review.score !== undefined &&
        !(Number.isFinite(review.score) && review.score >= 0 && review.score <= 1)))
  )
    throw new Error('Invalid review');
  for (const sample of goal.measurements) {
    ordinal(sample.day);
    if (!Number.isFinite(sample.value)) throw new Error('Invalid measurement');
  }
  switch (m.kind) {
    case 'numeric':
      if (!Number.isFinite(m.target - m.start) || m.target === m.start)
        throw new Error('Invalid target');
      break;
    case 'milestone':
      if (m.achievedOn !== undefined) ordinal(m.achievedOn);
      break;
    case 'maintenance':
      if (!Number.isFinite(m.min) || !Number.isFinite(m.max) || m.min > m.max)
        throw new Error('Invalid range');
      break;
    case 'weekly':
    case 'cumulative': {
      const count = m.kind === 'weekly' ? m.threshold : m.target;
      if (!Number.isSafeInteger(count) || count < 1) throw new Error('Invalid threshold');
      if (m.kind === 'weekly') weekOf(from, m.weekStart ?? 1);
      break;
    }
  }
}

/** Index direct children in note order and exclude the edited subtree from parent choices. */
export function goalHierarchy(goals: readonly Goal[]) {
  const children = new Map<string, Goal[]>();
  for (const goal of goals) {
    if (goal.parentId === undefined) continue;
    const siblings = children.get(goal.parentId);
    if (siblings) siblings.push(goal);
    else children.set(goal.parentId, [goal]);
  }
  function parentsFor(id?: string) {
    if (id === undefined) return goals;
    // Set iteration visits newly discovered descendants without recursion.
    const excluded = new Set([id]);
    for (const parent of excluded) {
      for (const child of children.get(parent) ?? []) excluded.add(child.id);
    }
    return goals.filter((goal) => !excluded.has(goal.id));
  }
  return { children, parentsFor };
}

export function validateGoals(goals: readonly Goal[], areas: readonly Area[]) {
  const keys = new Set(areas.map((a) => a.id));
  if (keys.size !== areas.length || areas.some((a) => !a.id.trim() || !a.name.trim()))
    throw new Error('Invalid areas');
  const index = new Map(goals.map((g) => [g.id, g]));
  if (index.size !== goals.length) throw new Error('Duplicate goal');
  const known = new Set<string>();
  for (const g of goals) {
    validateGoal(g);
    if (!keys.has(g.areaId)) throw new Error('Unknown area');
    const path = new Set<string>();
    let id: string | undefined = g.id;
    while (id !== undefined && !known.has(id)) {
      if (path.has(id)) throw new Error('Goal cycle');
      const item: Goal | undefined = index.get(id);
      if (!item) throw new Error('Missing parent');
      path.add(id);
      id = item.parentId;
    }
    for (const seen of path) known.add(seen);
  }
}

export function effectiveGoal(direct?: string, epic?: string) {
  if (direct) return { id: direct, source: 'direct' as const };
  if (epic) return { id: epic, source: 'epic' as const };
  return undefined;
}

function ratio(progress: number) {
  return { progress, bar: Math.min(1, Math.max(0, progress)) };
}

export function goalProgress(
  goal: Goal,
  today: string,
  activities: readonly Activity[] = []
): Progress {
  validateGoal(goal);
  const {
    metric: m,
    period: { start, end },
  } = goal;
  const now = ordinal(today),
    from = ordinal(start);
  const through = end && end < today ? end : today;
  const occurred = (day: string) => day >= start && day <= through;
  const base: Progress = {
    activityCount: 0,
    needsReview: Boolean(end && end < today && !goal.review),
  };
  let value: number | undefined;
  for (const sample of goal.measurements) {
    if (occurred(sample.day) && (!base.lastMeasurement || sample.day >= base.lastMeasurement)) {
      value = sample.value;
      base.lastMeasurement = sample.day;
    }
  }
  const related = new Set<string>();
  const qualifying = new Map<string, string>();
  for (const a of activities) {
    if (a.goalId !== goal.id) continue;
    ordinal(a.day);
    if (!occurred(a.day)) continue;
    const key = cardKey(a.card);
    related.add(key);
    if (!base.lastActivity || a.day > base.lastActivity) base.lastActivity = a.day;
    const first = qualifying.get(key);
    if (a.qualifies && (!first || first > a.day)) qualifying.set(key, a.day);
  }
  base.activityCount = related.size;
  switch (m.kind) {
    case 'numeric': {
      value ??= m.start;
      const result = ratio((value - m.start) / (m.target - m.start) || 0);
      if (m.linear && end && now >= from) {
        const elapsed = Math.min(1, (now - from + 1) / (ordinal(end) - from + 1));
        const gap = elapsed - result.progress;
        base.pace = gap <= 1e-12 ? 'on-track' : gap <= 0.15 + 1e-12 ? 'near' : 'behind';
      }
      return { ...base, ...result, value };
    }
    case 'maintenance':
      return value === undefined
        ? base
        : { ...base, value, inRange: value >= m.min && value <= m.max };
    case 'milestone':
      return { ...base, ...ratio(m.achievedOn && occurred(m.achievedOn) ? 1 : 0) };
    case 'cumulative':
      return { ...base, value: qualifying.size, ...ratio(qualifying.size / m.target) };
    case 'weekly': {
      const week = (day: number) => weekOf(day, m.weekStart ?? 1);
      const counts = new Map<number, number>();
      for (const date of qualifying.values()) {
        const w = week(ordinal(date));
        counts.set(w, (counts.get(w) ?? 0) + 1);
      }
      const weeks = Math.max(0, 1 + (week(ordinal(end ?? today)) - week(from)) / 7);
      const met = [...counts.values()].filter((n) => n >= m.threshold).length;
      return {
        ...base,
        weeks,
        thisWeek: counts.get(week(now)) ?? 0,
        value: met,
        ...(weeks ? ratio(met / weeks) : {}),
      };
    }
  }
}
