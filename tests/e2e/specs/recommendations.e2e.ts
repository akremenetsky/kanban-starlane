import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import { cls, openBoard, readFile, resetWorkspace } from '../helpers';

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

  it('expires advice in an open board and recovers after malformed or missing notes', async () => {
    await openBoard('Boards/Basic.md');
    const path = 'Starlane/Assistant/Recommendations.md';
    const note = browser.$(cls('recommendation'));
    expect(await note.isExisting()).toBe(false);
    const write = (text: string) =>
      browser.executeObsidian(
        async ({ app }, p, content) => {
          const file = app.vault.getFileByPath(p);
          if (file) await app.vault.modify(file, content);
          else await app.vault.create(p, content);
        },
        path,
        text
      );
    await browser.executeObsidian(async ({ app }) => {
      await app.vault.createFolder('Starlane/Assistant');
    });
    const advice = (expires: string) =>
      [
        '---',
        'source: Hermes',
        'scope: Boards/Basic.md',
        'updated: ' + new Date(Date.now() - 60000).toISOString(),
        'expires: ' + expires,
        '---',
        'Protect the morning',
      ].join('\n');
    const valid = advice(new Date(Date.now() + 3600000).toISOString());
    await write(valid);
    await note.waitForDisplayed();
    await write(advice('tomorrow'));
    await note.waitForExist({ reverse: true });
    await write(valid);
    await note.waitForDisplayed();
    await browser.executeObsidian(async ({ app }, p) => {
      await app.vault.delete(app.vault.getFileByPath(p)!);
    }, path);
    await note.waitForExist({ reverse: true });

    // An ISO ordinal date is valid in Moment but unsupported by Chromium's Date.parse.
    const end = new Date(Date.now() + 3500);
    const year = end.getUTCFullYear();
    const day = Math.floor((end.getTime() - Date.UTC(year, 0, 1)) / 86400000) + 1;
    const temporary = advice(
      year + '-' + String(day).padStart(3, '0') + end.toISOString().slice(10)
    );
    await write(temporary);
    await note.waitForDisplayed({ timeout: 3000 });
    await note.waitForExist({ reverse: true, timeout: 6500 });
    expect(Date.now()).toBeGreaterThanOrEqual(end.getTime());
    expect(await readFile(path)).toBe(temporary);
  });
});
