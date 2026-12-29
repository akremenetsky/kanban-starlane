import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  card,
  cardTitles,
  cls,
  expectEventually,
  openBoard,
  resetWorkspace,
  waitForFile,
} from '../helpers';

it('does not delete a neighboring card that moved under an open menu', async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
  const path = 'Boards/Basic.md';
  await openBoard(path);
  await expectEventually(() => cardTitles(0), ['First card', 'Second card #tag']);
  const openDelete = async (title: string) => {
    await (await card(0, title)).$(cls('item-postfix-button')).click();
    const entry = await browser.$('.menu-item-title=Delete card');
    await entry.waitForDisplayed();
    return entry;
  };
  const stale = await openDelete('First card');
  // Simulate the board changing in another pane while the menu remains open.
  await browser.execute(() => {
    document.querySelector<HTMLElement>('[data-action="next-lane"]').click();
  });
  await expectEventually(() => cardTitles(0), ['Second card #tag']);
  await stale.click();
  await expectEventually(() => cardTitles(0), ['Second card #tag']);
  await (await openDelete('Second card #tag')).click();
  const saved = await waitForFile(path, (md) => !md.includes('Second card #tag'));
  expect(saved).toContain('[ ] First card');
  expect(saved.match(/"type":"moved"/g)).toHaveLength(1);
});
