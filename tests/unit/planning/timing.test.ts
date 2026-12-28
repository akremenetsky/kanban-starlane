import { expect, it } from 'vitest';

import { type PlanningData, reviewCards, reviewTiming } from '../../../packages/core/src/planning';

const card = { board: 'A.md', blockId: 'one' };
const item = { card, title: 'Release', focus: false };
const span = { start: '2026-12-01', end: '2026-12-31' };
const evidence = {
  done: true,
  archived: false,
  doneMarks: ['X'],
  events: [
    { type: 'created', day: '2026-11-29' },
    { type: 'checked', mark: 'X', day: '2026-12-01' },
    { type: 'unchecked', day: '2026-12-02' },
    { type: 'checked', mark: 'X', day: '2026-12-04' },
    { type: 'checked', mark: 'X', day: '2026-12-05' },
    { type: 'unchecked', day: '2027-01-01' },
  ],
};
it('counts a transferred carry-over once and respects the original board filter', () => {
  const moved = { ...card, board: 'B.md' };
  const days: PlanningData['days'] = [
    { day: '2026-12-02', cards: [item], changes: [], locations: [{ from: card, to: moved }] },
    {
      day: '2026-12-03',
      cards: [],
      changes: [{ type: 'add' as const, item: { ...item, card: moved } }],
    },
  ];
  expect(reviewCards(days, span, ['A.md'])).toEqual([{ ...item, card: moved }]);
  expect(reviewCards(days, span, ['A.md', 'B.md'])).toHaveLength(1);
  expect(reviewCards(days, span, [])).toEqual([]);
});
it('uses the last genuine transition to done within the period, with calendar days from creation', () => {
  const result = reviewTiming([item], span, '2027-01-02', () => evidence);
  expect(result.completed).toEqual([{ title: 'Release', days: 5 }]);
  expect(result.missing).toBe(0);
});
it('counts missing, incomplete and unordered history separately from same-day work', () => {
  const result = reviewTiming(
    [item, item, item, item],
    span,
    '2026-12-10',
    (() => {
      const rows = [
        undefined,
        { ...evidence, events: evidence.events.slice(1) },
        { ...evidence, events: [...evidence.events].reverse() },
        { ...evidence, events: [{ type: 'created', day: '2026-12-01' }, evidence.events[1]] },
      ];
      return () => rows.shift();
    })()
  );
  expect(result.missing).toBe(3);
  expect(result.completed).toEqual([{ title: 'Release', days: 0 }]);
});
it('flags only open unarchived work at seven calendar days, ignoring later events', () => {
  const rows = [
    {
      done: false,
      archived: false,
      events: [
        { type: 'created', day: '2026-12-01' },
        { type: 'edited', day: '2026-12-09' },
      ],
    },
    {
      done: false,
      archived: true,
      events: [
        { type: 'created', day: '2026-12-01' },
        { type: 'archived', day: '2026-12-01' },
      ],
    },
    { done: false, archived: false, events: [{ type: 'created', day: '2026-12-02' }] },
  ];
  const result = reviewTiming([item, item, item], span, '2026-12-08', () => ({
    ...evidence,
    ...rows.shift(),
  }));
  expect(result.inactive).toEqual([{ title: 'Release', days: 7, last: '2026-12-01' }]);
});
it('uses archive and reopen state at the end of an earlier period', () => {
  const result = reviewTiming([item], span, '2027-02-01', () => ({
    ...evidence,
    events: [
      ...evidence.events.slice(0, 3),
      { type: 'archived', day: '2026-12-06' },
      { type: 'restored', day: '2026-12-08' },
      { type: 'checked', mark: 'X', day: '2027-01-03' },
    ],
  }));
  expect(result.inactive).toEqual([{ title: 'Release', days: 23, last: '2026-12-08' }]);
});
