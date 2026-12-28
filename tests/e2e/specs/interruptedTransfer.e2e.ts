import { card, dragCardUntil, readFile, waitForFile } from '../helpers';
import { holdTransfer, resumeTransfer } from '../transfer';

it('resumes only the source removal after a reload between board writes', async () => {
  const { source, destination, original } = await holdTransfer();
  await dragCardUntil(
    () => card(0, 'First card'),
    () => card(3, 'D2_A_0'),
    'above',
    async () => (await readFile(destination)).includes('First card ^inter1')
  );
  await resumeTransfer(source, destination, original);
  await waitForFile(source, (s) => !s.includes('First card'));
});
