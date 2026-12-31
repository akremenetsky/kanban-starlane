import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  cls,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

const writeAdvice = (path: string, text: string) =>
  browser.executeObsidian(
    async ({ app }, p, content) => {
      const file = app.vault.getFileByPath(p);
      if (file) await app.vault.modify(file, content);
      else await app.vault.create(p, content);
    },
    path,
    text
  );

describe('local recommendations', () => {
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
    await writeAdvice(path, valid);
    await note.waitForDisplayed();
    await writeAdvice(path, advice('tomorrow'));
    await note.waitForExist({ reverse: true });
    await writeAdvice(path, valid);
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
    await writeAdvice(path, temporary);
    await note.waitForDisplayed({ timeout: 3000 });
    await note.waitForExist({ reverse: true, timeout: 6500 });
    expect(Date.now()).toBeGreaterThanOrEqual(end.getTime());
    expect(await readFile(path)).toBe(temporary);
  });

  it('keeps the plan offline when switching providers after dismissal', async () => {
    await browser.setNetworkConditions({ offline: true, latency: 0, throughput: 0 });
    try {
      const online = () => browser.execute(() => navigator.onLine);
      await expectEventually(online, false);
      await browser.executeObsidianCommand('kanban-starlane:open-planning');
      await browser.$(cls('planning-start')).click();
      await browser.$(cls('planning-tab-goals')).click();
      await browser.$(cls('planning-new')).click();
      await browser.$(cls('planning-outcome')).setValue('Ship offline');
      await browser.$('input[name="target"]').setValue('10');
      await browser.$('input[name="measurement"]').setValue('3');
      const save = browser.$(cls('planning-save'));
      await save.scrollIntoView({ block: 'center' });
      await save.waitForStable();
      await save.click();
      const plan = 'Starlane/Planning.md';
      await waitForFile(plan, (md) => md.includes('Ship offline'));
      const before = await readFile(plan);
      const path = 'Starlane/Assistant/Recommendations.md';
      const updated = new Date().toISOString();
      const expires = new Date(Date.now() + 3600000).toISOString();
      await browser.executeObsidian(async ({ app }) => {
        await app.vault.createFolder('Starlane/Assistant');
      });
      for (const provider of ['hermes', 'openclaw', 'opencode', 'generic']) {
        await browser.executeObsidianCommand('kanban-starlane:open-secretary');
        const wizard = browser.$(cls('secretary'));
        const select = wizard.$('select');
        await select.waitForStable();
        await select.selectByAttribute('value', provider);
        for (let i = 0; i < 2; i++) await wizard.$('button.mod-cta').click();
        const prompt = await wizard.$('textarea').getValue();
        expect(prompt).toContain('## ' + provider);
        expect(prompt).not.toContain('targetAgent');
        expect(await wizard.$(cls('secretary-summary')).getText()).toContain('Current agent');
        await browser.keys('Escape');
        await wizard.waitForExist({ reverse: true });
        expect(await browser.$(cls('recommendation')).isExisting()).toBe(false);
        const advice = [
          '---',
          'source: ' + provider,
          'scope: planning',
          'updated: ' + updated,
          'expires: ' + expires,
          '---',
          'Protect the morning',
          'Details from ' + provider,
        ].join('\n');
        await writeAdvice(path, advice);
        // Each dismissal removes the previous provider's element.
        const note = browser.$(cls('recommendation'));
        await note.waitForDisplayed({ timeout: 4000 });
        await expectEventually(
          () => browser.$(cls('recommendation') + ' p').getText(),
          'Details from ' + provider
        );
        await note.$('button').click();
        await note.waitForExist({ reverse: true });
        expect(await readFile(path)).toBe(advice);
        expect(await readFile(plan)).toBe(before);
        expect(await online()).toBe(false);
      }
    } finally {
      await browser.deleteNetworkConditions();
    }
  });
});
