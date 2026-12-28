import { expect, it } from 'vitest';

import { periodReport, startDay } from '../../../packages/core/src/planning';

it('keeps overlapping tag counts out of totals and filters both added and planned work by owner', () => {
  const a = { board: 'A.md', blockId: 'one' },
    b = { board: 'B.md', blockId: 'one' },
    c = { board: 'A.md', blockId: 'two' };
  const tags = ['#work', '#draft'];
  const item = { card: a, title: 'First', tags, focus: true, lane: 'Todo' };
  const day = startDay('2026-12-28', [item, { ...item, card: b }]);
  tags.push('#later');
  const data = [
    {
      ...day,
      changes: [
        { type: 'complete' as const, card: a },
        { type: 'reopen' as const, card: a },
        { type: 'add' as const, item: { title: 'Incoming', card: c, focus: false } },
        { type: 'complete' as const, card: c },
      ],
    },
  ];
  const span = { start: '2026-12-28', end: '2027-01-03' };
  const result = periodReport(data, span, 'tags', ['A.md']);
  expect(result.days[0]).toMatchObject({
    planned: 1,
    added: 1,
    plannedDone: 0,
    totalDone: 1,
    reopened: 1,
  });
  expect(result.groups.map((g) => g.name)).toEqual(['#work', '#draft', undefined]);
  expect(result.missingDays).toBe(6);
  expect(periodReport(data, span, 'lane', ['B.md']).days[0].added).toBe(0);
  expect(periodReport(data, { start: '2027-01-01', end: '2027-01-02' }, 'goalId').groups).toEqual(
    []
  );
});
