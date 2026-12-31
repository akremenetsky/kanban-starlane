import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import { cls, openBoard, resetWorkspace } from '../helpers';

describe('optional planning assistant', function () {
  beforeEach(async function () {
    await resetWorkspace();
    await obsidianPage.resetVault();
  });

  it('opens planning from a board and offers the secretary before and after setup', async () => {
    const star = browser.$('.side-dock-ribbon-action[aria-label*="Open planning"]');
    await star.waitForDisplayed();
    const mark = 'svg path[fill="currentColor"]';
    expect(await star.$(mark).getAttribute('d')).toContain('M351 13Q354 37 376 40');
    expect(
      await browser.execute(
        (el) => el.previousElementSibling?.getAttribute('aria-label'),
        await star.getElement()
      )
    ).toContain('Create new board');
    await openBoard('Boards/Basic.md');
    const button = browser.$('.view-action[aria-label="Open planning"]');
    await button.waitForDisplayed();
    expect(await button.$(mark).isExisting()).toBe(true);
    await button.click();
    await browser.$(cls('landscape')).waitForDisplayed();
    for (const configured of [false, true]) {
      if (configured) {
        await browser.$(cls('planning-start')).click();
        await browser.$(cls('planning-tab-goals')).waitForDisplayed();
      }
      const secretary = browser.$(cls('planning-secretary'));
      await secretary.waitForDisplayed();
      await secretary.click();
      await browser.$(cls('secretary')).waitForDisplayed();
      await browser.keys('Escape');
      await browser.$(cls('secretary')).waitForExist({ reverse: true });
    }
    await browser.$(cls('planning-tab-review')).click();
    await browser.$(cls('horizon')).waitForDisplayed();
    await browser.executeObsidianCommand('kanban-starlane:pin-focus');
    await browser.$(cls('week-summary') + ' ' + cls('horizon')).waitForDisplayed();
  });

  it('replays and dismisses the tour without creating files', async () => {
    const paths = () =>
      browser.executeObsidian(({ app }) =>
        app.vault
          .getFiles()
          .map((f) => f.path)
          .sort()
      );
    const before = await paths();
    await browser.executeObsidianCommand('kanban-starlane:open-tour');
    const tour = browser.$(cls('tour'));
    await tour.waitForExist({ timeout: 2500 });
    for (let i = 1; i < 4; i++) {
      const next = tour.$('button.mod-cta');
      await next.waitForStable();
      await next.click();
      expect(await tour.getText()).toContain(String(i + 1) + ' / 4');
    }
    await browser.keys('Escape');
    await tour.waitForExist({ reverse: true });
    expect(await paths()).toEqual(before);
  });

  it('explains the selected profile and keeps read-only preferences across steps', async () => {
    await browser.executeObsidianCommand('kanban-starlane:open-secretary');
    const wizard = browser.$(cls('secretary'));
    await wizard.waitForDisplayed();
    await wizard.waitForStable();
    const row = () => wizard.$('.setting-item:has(option[value="advisor"])');
    const profile = () => row().$('select');
    const hint = () => row().$('.setting-item-description').getText();
    const toggle = () => wizard.$('.checkbox-container').click();
    const next = () => wizard.$('button.mod-cta').click();
    const choose = (value: string) => profile().selectByAttribute('value', value);

    const assistant = await hint();
    await choose('advisor');
    expect(await hint()).not.toBe(assistant);
    expect(await hint()).toContain('asks before editing');
    await choose('assistant');
    expect(await hint()).toBe(assistant);
    expect(assistant).toContain('edits tasks on request');
    await choose('autonomous');
    expect(await hint()).toContain('on its own');
    await toggle();
    expect(await hint()).toContain('Read-only');
    await choose('advisor');
    expect(await hint()).toContain('Read-only');
    await toggle();
    expect(await hint()).toContain('asks before editing');
    await toggle();
    await next();
    await wizard.$('button=Previous step').click();
    expect(await profile().getValue()).toBe('advisor');
    expect(await hint()).toContain('Read-only');
    await next();
    await next();
    const prompt = await wizard.$('textarea').getValue();
    expect(prompt).toContain('"profile": "Advisor"');
    expect(prompt).toContain('"readOnly": true');
    await browser.keys('Escape');
  });

  it('builds an offline prompt for a scoped provider without activating jobs', async () => {
    await browser.executeObsidianCommand('kanban-starlane:open-secretary');
    const wizard = browser.$(cls('secretary'));
    await wizard.waitForExist();
    const provider = wizard.$('select');
    await provider.waitForStable();
    await provider.selectByAttribute('value', 'openclaw');
    await wizard.$('button.mod-cta').click();
    await wizard.$('button.mod-cta').click();
    const text = await wizard.$('textarea').getValue();
    expect(text).toContain('## openclaw');
    expect(text).not.toContain('## hermes');
    expect(text).toContain('Assistant');
    expect(text).toContain('First conversation');
    await browser.keys('Escape');
  });
});
