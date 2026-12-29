import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  cardTitles,
  expectEventually,
  lane,
  openBoard,
  resetWorkspace,
  waitForFile,
} from '../helpers';

const path = 'Boards/Basic.md';
describe('card identity', () => {
  beforeEach(async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
  });
  it('does not duplicate the new copy when the quick action fires twice', async () => {
    await browser.executeObsidian(async ({ app }, file) => {
      await app.vault.process(app.vault.getFileByPath(file), (md) =>
        md
          .replace('First card', 'First card ^source')
          .replace('"show-checkboxes":true', '"show-checkboxes":true,"quick-actions":["duplicate"]')
      );
    }, path);
    await openBoard(path);
    await expectEventually(() => cardTitles(0), ['First card', 'Second card #tag']);
    const action = await lane(0).$('[data-action="duplicate"]');
    await action.waitForExist();
    await browser.execute(
      (el: HTMLElement) => {
        el.click();
        el.click();
      },
      await action.getElement()
    );
    const saved = await waitForFile(path, (md) => md.includes('"type":"created"'));
    expect(saved.match(/First card/g)).toHaveLength(2);
    expect(saved.match(/\^source/g)).toHaveLength(1);
    await expectEventually(() => cardTitles(0), ['First card', 'First card', 'Second card #tag']);
  });
});
