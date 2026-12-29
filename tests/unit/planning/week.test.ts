import { expect, it } from 'vitest';

import {
  type Goal,
  type WeeklyOutcome,
  carryOutcome,
  inactiveSince,
  weekGaps,
} from '../../../packages/core/src/planning';

it('keeps different outcomes and owners separate and makes partial rollover idempotent', () => {
  const a = { board: 'A.md', blockId: 'same' },
    b = { ...a, board: 'B.md' };
  const current: WeeklyOutcome[] = [
    { result: 'Draft', cards: [a] },
    { result: 'Draft', goalId: 'g', cards: [] },
    { result: 'Review', goalId: 'g', cards: [] },
  ];
  const source = { result: 'Draft', goalId: 'g', cards: [a, b, b] };
  const next = carryOutcome(current, source);
  expect(next).toEqual([current[0], { ...current[1], cards: [b] }, current[2]]);
  expect(carryOutcome(next, source)).toBe(next);
  expect(current[1].cards).toEqual([]);
  expect(carryOutcome([], source)).toEqual([{ ...source, cards: [a, b] }]);
});

it('checks current goals separately for usable actions and seven-day reading gaps', () => {
  const goal: Goal = {
    id: 'a',
    areaId: 'work',
    outcome: 'Sales',
    period: { start: '2027-01-01' },
    metric: { kind: 'numeric', start: 0, target: 10, unit: 'units' },
    status: 'active',
    measurements: [
      { day: '2027-01-06', value: 1 },
      { day: '2027-01-14', value: 2 },
    ],
  };
  const cards = [{ board: 'A.md', blockId: 'task' }];
  const goals: Goal[] = [
    goal,
    { ...goal, id: 'b', status: 'maintenance', measurements: [{ day: '2027-01-07', value: 1 }] },
    { ...goal, id: 'c', measurements: [] },
    { ...goal, id: 'd', status: 'paused' },
    { ...goal, id: 'e', period: { start: '2027-01-14' } },
    { ...goal, id: 'f', period: { start: '2027-01-01', end: '2027-01-12' } },
  ];
  const week = [
    { result: 'Sell', goalId: 'a', cards },
    { result: 'Plan', goalId: 'c', cards: [] },
  ];
  const result = weekGaps(goals, week, '2027-01-13', () => ({ goalId: 'b' }));
  expect(result.unplanned).toEqual([goals[2]]);
  expect(result.stale).toEqual([
    { goal, last: '2027-01-06' },
    { goal: goals[2], last: undefined },
  ]);
  expect(weekGaps(goals, week, '2027-01-13', () => undefined).unplanned).toEqual(goals.slice(0, 3));
});
it('requires consistent history for an open epic and every member', () => {
  const row = {
    done: false,
    archived: false,
    doneMarks: ['x'],
    events: [{ type: 'created', day: '2027-01-01' }],
  };
  const member = { ...row, events: [...row.events, { type: 'edited', day: '2027-01-06' }] };
  expect(inactiveSince('2027-01-13', row, [member])).toBe('2027-01-06');
  expect(inactiveSince('2027-01-12', row, [member])).toBeUndefined();
  expect(inactiveSince('2027-01-13', row, [undefined])).toBeUndefined();
  expect(inactiveSince('2027-01-13', { ...row, archived: true }, [member])).toBeUndefined();
  expect(inactiveSince('2027-01-13', row, [{ ...member, done: true }])).toBeUndefined();
});
