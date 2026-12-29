import { expect, it } from 'vitest';

import { type WeeklyOutcome, carryOutcome } from '../../../packages/core/src/planning';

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
