import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import { cls, resetWorkspace } from '../helpers';

describe('optional planning assistant', function () {
  beforeEach(async function () {
    await resetWorkspace();
    await obsidianPage.resetVault();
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
