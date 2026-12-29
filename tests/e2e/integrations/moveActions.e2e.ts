import { browser, expect } from '@wdio/globals';

import { card, openBoard, resetWorkspace, waitForFile } from '../helpers';

it('keeps the original ID on completion and one successor in the source list with Tasks', async () => {
  await resetWorkspace();
  const path = 'Boards/Basic.md';
  const title = 'First card 🔁 every day 📅 2030-01-15';
  await browser.executeObsidian(
    async ({ app }, p, text) => {
      await app.vault.process(app.vault.getFileByPath(p), (md) =>
        md.replace('First card', text + ' ^orig01').replace(/## Doing[\s\S]*?## Done/, '## Shipped')
      );
    },
    path,
    title
  );
  await openBoard(path);
  const first = await card(0, title);
  await first.moveTo();
  await first.$('[data-action="next-lane"]').click();
  const saved = await waitForFile(path, (md) => md.includes('2030-01-16'));
  const [source, target] = saved.split('## Shipped');
  expect(source).toContain('[ ] First card');
  expect(source).toContain('2030-01-16');
  expect(source).not.toContain('^orig01');
  expect(target).toContain('[x] First card');
  expect(target).toContain('^orig01');
  expect(saved.match(/First card/g)).toHaveLength(2);
  expect(saved.match(/"type":"checked"/g)).toHaveLength(1);
});
