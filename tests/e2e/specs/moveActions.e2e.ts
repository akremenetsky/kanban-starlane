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

const path = 'Boards/Basic.md';
describe('moving a card between lists', () => {
  beforeEach(async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
    await browser.executeObsidian(async ({ app }, p) => {
      await app.vault.process(app.vault.getFileByPath(p), (md) =>
        md
          .replace('First card', 'First card ^orig01')
          .replace(/## Doing[\s\S]*?## Done/, '## Shipped')
      );
    }, path);
    await openBoard(path);
    await expectEventually(() => cardTitles(0), ['First card', 'Second card #tag']);
  });
  it('completes once at the top even when a quick action is delivered twice', async () => {
    await browser.execute(() => {
      const action = document.querySelector<HTMLElement>('[data-action="next-lane"]');
      action.click();
      action.click();
    });
    const saved = await waitForFile(
      path,
      (md) => md.indexOf('First card') > md.indexOf('## Shipped')
    );
    expect(saved).toContain('[x] First card ^orig01');
    expect(saved.match(/"type":"moved"/g)).toHaveLength(1);
    expect(saved.match(/"type":"checked"/g)).toHaveLength(1);
    await expectEventually(() => cardTitles(0), ['Second card #tag']);
    await expectEventually(() => cardTitles(1), ['First card', 'Finished card']);
  });
  it('uses the completion flag when choosing a destination from the card menu', async () => {
    await (await card(0, 'First card')).$(cls('item-postfix-button')).click();
    const parent = await browser.$('.menu-item-title=Move to list');
    await parent.waitForDisplayed();
    await parent.click();
    const target = await browser.$('.menu-item-title=Shipped');
    await target.waitForDisplayed();
    await target.click();
    await waitForFile(path, (md) => md.includes('[x] First card ^orig01'));
    await expectEventually(() => cardTitles(1), ['First card', 'Finished card']);
  });
  it('appends from the table and reopens when moved back', async () => {
    await browser.executeObsidianCommand('kanban-starlane:view-table');
    const select = async (title: string) => {
      const row = await browser.$(cls('table-wrapper')).$('tr*=First card');
      await row.waitForDisplayed();
      await row.moveTo();
      await row.$(cls('lane-menu')).click();
      await browser.$('.menu-item-title=' + title).click();
    };
    await select('Shipped');
    const saved = await waitForFile(
      path,
      (md) => md.indexOf('First card') > md.indexOf('Finished card')
    );
    expect(saved).toContain('[x] First card ^orig01');
    await select('Todo');
    const reopened = await waitForFile(path, (md) => md.includes('[ ] First card ^orig01'));
    expect(reopened.match(/"type":"unchecked"/g)).toHaveLength(1);
  });
});
