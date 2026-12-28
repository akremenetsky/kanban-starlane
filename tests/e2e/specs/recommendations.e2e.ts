import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import { cls, openBoard, resetWorkspace } from '../helpers';

describe('board recommendations', () => {
  beforeEach(async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
  });
  it('renders only matching plain text and lets the owner dismiss it', async () => {
    await openBoard('Boards/Basic.md');
    await browser.executeObsidian(async ({ app }) => {
      await app.vault.createFolder('Starlane/Assistant');
      await app.vault.create(
        'Starlane/Assistant/Recommendations.md',
        [
          '---',
          'source: Hermes',
          'scope: Boards/Basic.md',
          'updated: ' + new Date().toISOString(),
          'expires: ' + new Date(Date.now() + 3600000).toISOString(),
          '---',
          '<b>Reserve a morning</b>',
          'Additional advice',
        ].join('\n')
      );
    });
    const note = browser.$(cls('recommendation'));
    await note.waitForExist({ timeout: 3000 });
    expect(await note.getText()).toContain('<b>Reserve a morning</b>');
    await note.$('button').click();
    await note.waitForExist({ reverse: true });
  });
});
