import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  card,
  cardTitles,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

it('archives a linked card once when the quick action fires twice', async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
  const owner = 'Boards/Work.md',
    display = 'Boards/Linked.md';
  await browser.executeObsidian(
    async ({ app }, owner, display) => {
      await app.vault.process(app.vault.getFileByPath(owner), (md) =>
        md.replace('D2_A_0', 'D2_A_0 ^linked01')
      );
      await app.vault.process(app.vault.getFileByPath(display), (md) =>
        md.replace('"linked-lanes"', '"quick-actions":["archive"],"linked-lanes"')
      );
    },
    owner,
    display
  );
  const original = await readFile(display);
  await openBoard(display);
  await expectEventually(() => cardTitles(0), ['D1_A_0', 'D1_A_1', 'D2_A_0', 'D2_A_1']);
  const action = await (await card(0, 'D2_A_0')).$('[data-action="archive"]');
  await action.waitForExist();
  await browser.execute(
    (el: HTMLElement) => {
      el.click();
      el.click();
    },
    await action.getElement()
  );
  const saved = await waitForFile(owner, (md) => md.includes('## Archive'));
  expect(saved).toContain('## Archive\n\n- [ ] D2_A_0 ^linked01');
  expect(saved.match(/"type":"archived"/g)).toHaveLength(1);
  expect(saved).not.toContain('"type":"checked"');
  await expectEventually(() => cardTitles(0), ['D1_A_0', 'D1_A_1', 'D2_A_1']);
  await resetWorkspace();
  expect(await readFile(display)).toBe(original);
});
