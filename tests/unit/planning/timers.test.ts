import { expect, it } from 'vitest';

import { elapsedClock, reviewTimers } from '../../../packages/core/src/planning';

const stamp = (hour: number) => '2026-01-01T' + String(hour).padStart(2, '0') + ':00:00Z';
const window = { start: Date.parse(stamp(8)), end: Date.parse(stamp(12)) };
const pair = (start: number, end: number) => [
  { type: 'timer-start', at: stamp(start) },
  { type: 'timer-stop', at: stamp(end) },
];
it('clips to the period and counts intersecting time only once across cards', () => {
  const result = reviewTimers(
    [pair(7, 10), pair(9, 14), pair(7, 10), undefined, [{ type: 'moved', at: stamp(10) }]],
    window
  );
  expect(result).toEqual({ minutes: 240, missing: 2, unfinished: 0, invalid: 0 });
});
it('distinguishes missing evidence from zero duration and ignores pending or broken pairs', () => {
  expect(reviewTimers([pair(9, 9)], window).minutes).toBe(0);
  expect(
    reviewTimers(
      [pair(6, 8), pair(12, 13), pair(10, 9), pair(11, 12).slice(0, 1), pair(12, 13).slice(0, 1)],
      window
    )
  ).toEqual({ minutes: undefined, missing: 5, unfinished: 1, invalid: 1 });
});

it('uses absolute instants across an offset change and keeps durations beyond a day', () => {
  const events = [
    { type: 'timer-start', at: '2026-10-25T02:30:00+02:00' },
    { type: 'timer-stop', at: '2026-10-25T02:30:00+01:00' },
  ];
  expect(reviewTimers([events], { start: 0, end: Date.parse('2026-11-01') }).minutes).toBe(60);
  expect(elapsedClock(90061000)).toBe('25:01:01');
});
