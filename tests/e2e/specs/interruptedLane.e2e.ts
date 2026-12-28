import { expect } from '@wdio/globals';

import { cls, dragCardUntil, lane, readFile, waitForFile } from '../helpers';
import { holdTransfer, resumeTransfer } from '../transfer';

it('recovers an entire lane after interruption between board writes', async () => {
  const { source, destination, original } = await holdTransfer();
  await dragCardUntil(
    async () => {
      // On the minimum installer the grip can still be empty after both lists render.
      const grip = lane(0).$(cls('lane-grip'));
      await grip.$('svg').waitForDisplayed();
      return grip;
    },
    async () => lane(3).$(cls('lane-header-wrapper')),
    'above',
    async () => (await readFile(destination)).includes('First card ^inter1')
  );
  await resumeTransfer(source, destination, original);
  const remaining = await waitForFile(source, (s) => !s.includes('First card'));
  expect(remaining).not.toContain('## Todo');
  expect(remaining).toContain('## Doing');
  const moved = await readFile(destination);
  expect(moved).toContain('## Todo');
  expect(moved).toContain('Second card');
});
