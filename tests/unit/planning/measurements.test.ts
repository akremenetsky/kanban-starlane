import { expect, it } from 'vitest';

import { type Goal, measurementChanges } from '../../../packages/core/src/planning';

const range = { start: '2026-10-01', end: '2026-10-31' };
const goal: Goal = {
  id: 'g',
  areaId: 'a',
  status: 'active',
  period: { start: '2026-09-01' },
  outcome: 'Fewer defects',
  metric: { kind: 'numeric', start: 50, target: 2, unit: 'bugs' },
  measurements: [],
};
const sample = (day: string, value: number) => ({ day, value });

it('compares the previous observation with the last one in range, excluding future edits', () => {
  const before = sample('2026-09-30', 12);
  const after = sample('2026-10-08', 4);
  const data = {
    ...goal,
    measurements: [sample('2026-10-08', 5), before, sample('2026-10-22', 1), after],
  };
  expect(measurementChanges([data], range, '2026-10-10')[0]).toMatchObject({
    before,
    after,
    delta: -8,
  });
});

it('uses a baseline only when the goal starts in the period and never treats missing observations as zero', () => {
  const after = sample('2026-10-06', 2);
  const data = { ...goal, measurements: [after] };
  expect(measurementChanges([data], range, range.end)[0].delta).toBeUndefined();
  expect(measurementChanges([{ ...data, period: range }], range, range.end)[0]).toMatchObject({
    baseline: true,
    after,
    delta: -48,
  });
  expect(measurementChanges([goal], range, range.end)[0].after).toBeUndefined();
  expect(measurementChanges([goal], range, '2026-08-01')).toEqual([]);
});

it('compares actual measurements within goal bounds and keeps a recorded zero change', () => {
  const data: Goal = {
    ...goal,
    period: { start: '2026-10-07', end: '2026-10-17' },
    metric: { kind: 'maintenance', min: 2, max: 3 },
    measurements: [
      sample('2026-10-06', 9),
      sample('2026-10-08', 2),
      sample('2026-10-12', 2),
      sample('2026-10-19', 3),
    ],
  };
  expect(measurementChanges([data], range, range.end)[0]).toMatchObject({
    before: sample('2026-10-08', 2),
    after: sample('2026-10-12', 2),
    delta: 0,
  });
});
