import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  card,
  cardTitles,
  cls,
  expectEventually,
  lane,
  openBoard,
  resetWorkspace,
  waitForFile,
} from '../helpers';

describe('card menu moves', () => {
  beforeEach(async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
  });

  it('leaves the next card alone when the selected card moved with the menu open', async () => {
    const file = 'Boards/Basic.md';
    await browser.executeObsidian(async ({ app }, path) => {
      await app.vault.process(app.vault.getFileByPath(path), (md) =>
        md.replace('Second card #tag', 'Second card\n- [ ] Third card')
      );
    }, file);
    await openBoard(file);
    await expectEventually(() => cardTitles(0), ['First card', 'Second card', 'Third card']);
    await (await card(0, 'First card')).$(cls('item-postfix-button')).click();
    const stale = browser.$('.menu-item-title=Move to bottom');
    await stale.waitForDisplayed();
    await browser.execute(() =>
      document.querySelector<HTMLElement>('[data-action="next-lane"]').click()
    );
    await expectEventually(() => cardTitles(0), ['Second card', 'Third card']);
    await stale.click();
    await browser.$('.menu').waitForExist({ reverse: true });
    await lane(0).$('input[type=checkbox]').click();
    const saved = await waitForFile(file, (md) => md.includes('"type":"checked"'));
    expect(saved).toContain('[x] Second card');
    expect(saved).toContain('[ ] Third card');
  });

  it('sends the selected own card when a linked card occupies the first visible slot', async () => {
    const file = 'Boards/Linked.md';
    const target = 'Boards/Work.md';
    await browser.executeObsidian(
      async ({ app }, path, other) => {
        await app.vault.process(app.vault.getFileByPath(other), (md) =>
          md.replace('D2_A_0', 'D2_A_0 ^linked1')
        );
        await app.vault.process(app.vault.getFileByPath(path), (md) =>
          md.replace(
            '"A":{"sources"',
            '"A":{"order":["Boards/Work.md#^linked1","self","self"],"sources"'
          )
        );
      },
      file,
      target
    );
    await openBoard(file);
    await expectEventually(() => cardTitles(0), ['D2_A_0', 'D2_A_1', 'D1_A_0', 'D1_A_1']);
    await (await card(0, 'D1_A_1')).$(cls('item-postfix-button')).click();
    await browser.$('.menu-item-title=Edit card').waitForDisplayed();
    const send = browser.$('.menu-item-title=Move to board: Work');
    expect(await send.isDisplayed()).toBe(true);
    await send.click();
    const destination = await waitForFile(target, (md) => md.includes('D1_A_1'));
    expect(destination).not.toContain('D1_A_0');
    const source = await waitForFile(file, (md) => !md.includes('D1_A_1'));
    expect(source).toContain('D1_A_0');
  });
});
