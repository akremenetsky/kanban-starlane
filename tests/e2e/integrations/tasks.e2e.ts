import { browser, expect } from '@wdio/globals';

import { card, dragCardUntil, readFile, waitForFile } from '../helpers';
import { holdTransfer, resumeTransfer } from '../transfer';

it('restores the next occurrence after Tasks completes a cross-board move', async () => {
  await browser.executeObsidian(async ({ app }) => {
    if (!(app as any).plugins.plugins['obsidian-tasks-plugin']?.apiV1)
      throw Error('Run with E2E_TASKS_DIR');
    await app.vault.process(app.vault.getFileByPath('Boards/Work.md'), (s) =>
      s.replace('## A', '## A\n\n**Complete**')
    );
  });
  const title = 'First card 🔁 every day 📅 2030-01-15';
  const { source, destination, original } = await holdTransfer(title);
  await dragCardUntil(
    () => card(0, title),
    () => card(3, 'D2_A_0'),
    'above',
    async () => (await readFile(destination)).includes('^inter1')
  );
  const saved = await readFile(destination);
  expect(saved).toContain('[x] First card');
  await resumeTransfer(source, destination, original);
  const next = await waitForFile(source, (s) => s.includes('2030-01-16'));
  expect(next).toContain('[ ] First card');
  expect(next.match(/First card/g)).toHaveLength(1);
  expect(next).not.toContain('^inter1');
});
