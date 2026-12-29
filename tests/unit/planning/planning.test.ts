import { describe, expect, it } from 'vitest';

import {
  type Activity,
  type Goal,
  type PlannedCard,
  effectiveGoal,
  goalHierarchy,
  goalProgress,
  localDay,
  period,
  reserve,
  reviewDay,
  startDay,
  trackedMinutes,
  unfinishedCards,
  validateGoals,
  workload,
} from '../../../packages/core/src/planning/index.js';

const day = '2027-01-04';
const area = { id: 'work', name: 'Work', icon: 'case', color: '#123456' };
const goal: Goal = {
  id: 'a',
  areaId: 'work',
  outcome: 'Test',
  status: 'active',
  period: { start: day, end: '2027-01-17' },
  metric: { kind: 'numeric', start: 10, target: 0, unit: 'bugs', linear: true },
  measurements: [],
};
const ref = (id: number) => ({ board: 'A.md', blockId: String(id) });
const event = (id: number, on = day): Activity => ({
  card: ref(id),
  goalId: 'a',
  day: on,
  qualifies: true,
});

describe('calendar and hierarchy', () => {
  it.each([
    ['month', '2024-02-19', '2024-02-01', '2024-02-29'],
    ['quarter', '2027-12-29', '2027-10-01', '2027-12-31'],
    ['half-year', '2027-07-01', '2027-07-01', '2027-12-31'],
    ['year', '2026-08-02', '2026-01-01', '2026-12-31'],
    ['week', '2027-01-02', '2026-12-28', '2027-01-03'],
  ] as const)('%s boundaries', (kind, anchor, start, end) =>
    expect(period(kind, anchor)).toEqual({ start, end })
  );
  it('supports open, custom and alternate week starts', () => {
    expect(period('open', day)).toEqual({ start: day });
    expect(period('week', day, { weekStart: 0 }).start).toBe('2027-01-03');
    expect(period('custom', day, { end: day })).toEqual({ start: day, end: day });
    expect(() => period('custom', day)).toThrow();
    expect(() => period('custom', day, { end: '2026-01-01' })).toThrow();
    expect(() => period('year', '2025-02-29')).toThrow();
  });
  it('uses local calendar days across DST boundaries', () => {
    expect(localDay(Date.parse('2027-03-14T05:30:00Z'), 'America/Chicago')).toBe('2027-03-13');
    expect(localDay(Date.parse('2027-03-15T05:30:00Z'), 'America/Chicago')).toBe('2027-03-15');
  });
  it('keeps siblings eligible and excludes descendants regardless of note order', () => {
    const child = { ...goal, id: 'b', parentId: 'a' };
    const leaf = { ...goal, id: 'c', parentId: 'b' };
    const sibling = { ...child, id: 'd' };
    const goals = [leaf, child, sibling, goal];
    const tree = goalHierarchy(goals);
    expect(tree.children.get('a')).toEqual([child, sibling]);
    expect(tree.parentsFor('a')).toEqual([]);
    expect(tree.parentsFor('b')).toEqual([sibling, goal]);
    expect(tree.parentsFor()).toEqual(goals);
  });
  it('rejects missing references, duplicate keys, cycles and malformed reviews', () => {
    const child = { ...goal, id: 'b', parentId: 'a' };
    validateGoals([child, goal], [area]);
    for (const list of [
      [child],
      [goal, goal],
      [child, { ...goal, parentId: 'b' }],
      [{ ...goal, parentId: 'a' }],
      [{ ...goal, areaId: 'other' }],
      [{ ...goal, review: { score: 1.1, reason: 'no' } }],
    ]) {
      expect(() => validateGoals(list, [area])).toThrow();
    }
    expect(() => validateGoals([{ ...goal, status: 'dropped' }], [area])).toThrow();
  });
  it('prefers direct targets, exposes inherited context', () => {
    expect(effectiveGoal('primary', 'secondary')).toEqual({ id: 'primary', source: 'direct' });
    expect(effectiveGoal(undefined, 'parent')).toEqual({ id: 'parent', source: 'epic' });
    expect(effectiveGoal()).toBeUndefined();
  });
});
describe('goal progress', () => {
  it('tracks declining metrics, preserves overshoot, separates activity and measurement', () => {
    const measurements = [
      { day: '2027-01-10', value: 6.5 },
      { day, value: 8 },
      { day: '2027-01-14', value: -1 },
    ];
    expect(goalProgress({ ...goal, measurements }, '2027-01-10', [event(2)])).toMatchObject({
      value: 6.5,
      progress: 0.35,
      pace: 'near',
      lastMeasurement: '2027-01-10',
      lastActivity: day,
    });
    expect(goalProgress({ ...goal, measurements }, '2027-01-18')).toMatchObject({
      value: -1,
      progress: 1.1,
      bar: 1,
      needsReview: true,
    });
    expect(goalProgress(goal, '2027-01-11').pace).toBe('behind');
  });
  it('does not infer numeric outcome from completing work', () => {
    const metric = { kind: 'numeric', start: 1, target: 3, unit: 'teams', linear: true } as const;
    expect(
      goalProgress({ ...goal, metric, period: period('open', day) }, day, [event(1)])
    ).toMatchObject({ value: 1, progress: 0 });
    expect(
      goalProgress({ ...goal, metric, period: period('open', day) }, day).pace
    ).toBeUndefined();
    expect(() => goalProgress({ ...goal, metric: { ...metric, target: 1 } }, day)).toThrow();
  });
  it('counts qualifying completions once per owning board and original card', () => {
    const events = [
      event(1),
      event(1, '2027-01-05'),
      { ...event(1), card: { ...ref(1), board: 'B.md' } },
      { ...event(2), qualifies: false },
      event(3, '2027-01-03'),
      event(4, '2027-01-10'),
      { ...event(5), goalId: 'b' },
    ];
    expect(
      goalProgress({ ...goal, metric: { kind: 'cumulative', target: 4 } }, '2027-01-06', events)
    ).toMatchObject({ value: 2, progress: 0.5, activityCount: 3 });
  });
  it('does not bank extra sessions toward following weeks', () => {
    const sessions = Array.from({ length: 6 }, (_, i) => event(i));
    const weekly: Goal = { ...goal, metric: { kind: 'weekly', threshold: 3 } };
    expect(goalProgress(weekly, '2027-01-17', sessions)).toMatchObject({
      value: 1,
      weeks: 2,
      thisWeek: 0,
      progress: 0.5,
    });
    expect(goalProgress(weekly, day, sessions).thisWeek).toBe(6);
  });
  it('counts partial Sunday weeks across the year boundary without lowering the threshold', () => {
    const weekly: Goal = {
      ...goal,
      period: { start: '2026-12-31', end: '2027-01-03' },
      metric: { kind: 'weekly', threshold: 2, weekStart: 0 },
    };
    const sessions = [
      event(1, '2026-12-30'),
      event(2, '2026-12-31'),
      event(3, '2027-01-02'),
      event(4, '2027-01-03'),
      event(5, '2027-01-04'),
    ];
    expect(goalProgress(weekly, '2027-01-04', sessions)).toMatchObject({
      value: 1,
      weeks: 2,
      thisWeek: 1,
      activityCount: 3,
      lastActivity: '2027-01-03',
    });
    const open = { ...weekly, period: { start: '2026-12-31' } };
    expect(goalProgress(open, '2027-01-02', sessions)).toMatchObject({
      weeks: 1,
      value: 1,
      thisWeek: 2,
    });
    expect(goalProgress(open, '2027-01-04', sessions)).toMatchObject({
      weeks: 2,
      value: 2,
      thisWeek: 2,
    });
  });
  it('uses inclusive bounds and ignores future or out-of-period readings and milestones', () => {
    const range: Goal = {
      ...goal,
      metric: { kind: 'maintenance', min: 3, max: 5 },
      measurements: [
        { day: '2027-01-03', value: 4 },
        { day: '2027-01-05', value: 3 },
        { day: '2027-01-18', value: 6 },
      ],
    };
    expect(goalProgress(range, day).inRange).toBeUndefined();
    const final = goalProgress(range, '2027-01-18');
    expect(final).toMatchObject({ value: 3, inRange: true, lastMeasurement: '2027-01-05' });
    expect(final.pace).toBeUndefined();
    const milestone = (achievedOn: string) =>
      goalProgress({ ...goal, metric: { kind: 'milestone', achievedOn } }, '2027-01-18');
    expect(milestone('2027-01-17').progress).toBe(1);
    expect(milestone('2027-01-17').pace).toBeUndefined();
    expect(milestone('2027-01-18').progress).toBe(0);
  });
  it('handles maintenance and milestones without pace', () => {
    expect(
      goalProgress(
        {
          ...goal,
          metric: { kind: 'maintenance', min: 4, max: 5 },
          measurements: [{ day, value: 5 }],
        },
        day
      ).inRange
    ).toBe(true);
    expect(
      goalProgress({ ...goal, metric: { kind: 'milestone', achievedOn: '2027-01-10' } }, day)
        .progress
    ).toBe(0);
  });
});
describe('planning snapshot', () => {
  const card = (id: number): PlannedCard => ({ card: ref(id), title: 'Task', focus: true });
  it('retains the morning baseline and distinguishes work added later', () => {
    const cards = Array.from({ length: 14 }, (_, i) => card(i));
    const snapshot = startDay(day, [...cards.slice(0, 8), cards[0]], { unit: 'cards', amount: 8 });
    cards[0].title = 'changed';
    cards[0].card.board = 'B.md';
    expect(snapshot.cards[0]).toEqual(card(0));
    const result = reviewDay(snapshot, [
      ...cards.slice(8).map((item) => ({ type: 'add' as const, item })),
      ...[0, 1, 2, 3, 8, 9, 10, 11, 12].map((i) => ({ type: 'complete' as const, card: ref(i) })),
    ]);
    expect(result).toMatchObject({
      planned: 8,
      added: 6,
      plannedDone: 4,
      addedDone: 5,
      totalDone: 9,
    });
  });
  it('accounts for reopening and withdrawal without losing the baseline', () => {
    const a = card(1);
    expect(
      reviewDay(startDay(day, [a]), [
        { type: 'complete', card: a.card },
        { type: 'reopen', card: a.card },
        { type: 'withdraw', card: a.card },
      ])
    ).toMatchObject({ planned: 1, totalDone: 0, withdrawn: 1, reopened: 1 });
  });
  it('reports missing estimates and never combines incompatible weights', () => {
    const one = { ...card(1), estimate: { unit: 'points' as const, amount: 3, scale: 'A' } };
    expect(workload([one, one, card(2)])).toMatchObject({ cards: 2, missing: 1 });
    expect(
      workload([one, { ...card(2), estimate: { ...one.estimate, scale: 'B' } }]).totals
    ).toHaveLength(2);
  });
  it('reserves capacity only from comparable periods', () => {
    const cap = { unit: 'minutes' as const, amount: 120 };
    expect(
      reserve(cap, [
        { ...cap, amount: 10 },
        { ...cap, amount: 20 },
        { unit: 'cards', amount: 1 },
      ])
    ).toEqual({ samples: 2, amount: 15 });
    expect(reserve(cap, [])).toBeUndefined();
  });
  it('unions overlapping intervals and clips the report window', () => {
    expect(
      trackedMinutes(
        [
          { start: 120000, end: 300000 },
          { start: 0, end: 180000 },
        ],
        { start: 60000, end: 240000 }
      )
    ).toBe(3);
  });
});

it('offers unfinished planned and added work, never withdrawn or finished work', () => {
  const item = (i: number) => ({ card: ref(i), focus: false, title: 'Task' });
  const day = startDay('2026-12-26', [item(1), item(2), item(3)]);
  expect(
    unfinishedCards({
      ...day,
      changes: [
        { type: 'add', item: item(4) },
        { type: 'complete', card: ref(1) },
        { type: 'reopen', card: ref(1) },
        { type: 'withdraw', card: ref(2) },
        { type: 'complete', card: ref(3) },
      ],
    }).map((i) => i.card)
  ).toEqual([ref(1), ref(4)]);
});

it('reports carried commitments without removing them from the original plan', () => {
  const planned = { card: ref(1), focus: false, title: 'Review', carryOver: true };
  const snapshot = startDay(day, [planned]);
  const incoming = { ...planned, card: ref(2) };
  expect(
    reviewDay(snapshot, [
      { type: 'add', item: incoming },
      { type: 'withdraw', card: incoming.card },
    ])
  ).toMatchObject({ carried: 2, planned: 1, added: 1, withdrawn: 1 });
});
