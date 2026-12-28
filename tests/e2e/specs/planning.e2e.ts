import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import { cls, expectEventually, openBoard, resetWorkspace, waitForFile } from '../helpers';

describe('Planning workspace', function () {
  beforeEach(async function () {
    await resetWorkspace();
    await obsidianPage.resetVault();
  });

  it('opens without writing, then persists a goal, day and review in a separate note', async function () {
    await openBoard('Boards/Basic.md');
    await browser.executeObsidianCommand('kanban-starlane:open-planning');
    const start = browser.$(cls('planning-start'));
    await start.waitForDisplayed();
    const path = 'Starlane/Planning.md';
    expect(
      await browser.executeObsidian(({ app }, p) => app.vault.getFileByPath(p) !== null, path)
    ).toBe(false);
    await start.click();
    await browser.$(cls('planning-tab-goals')).waitForDisplayed();
    await browser.executeObsidian(async ({ app }) => {
      const plugin = (app as any).plugins.plugins['kanban-starlane'];
      await plugin.updateSettings({ ...plugin.settings, 'planning-enabled': false });
    });
    await browser.$(cls('planning-tab-goals')).waitForDisplayed();
    await browser.$(cls('planning-tab-goals')).click();
    await browser.$(cls('planning-new')).click();
    await browser.$(cls('planning-outcome')).setValue('Release the prototype');
    await browser.$(cls('planning-save')).scrollIntoView({ block: 'center' });
    await browser.$(cls('planning-save')).waitForStable();
    await browser.$(cls('planning-save')).click();
    await waitForFile(path, (md) => md.includes('Release the prototype'));
    await browser.$(cls('planning-tab-day')).click();
    async function chooseCard(board: string, title: string) {
      await browser.$(cls('planning-choose')).click();
      for (const query of [board, title]) {
        const input = browser.$('.prompt-input');
        await input.waitForDisplayed();
        await input.setValue(query);
        await browser.$('.suggestion-item.is-selected').waitForDisplayed();
        await browser.keys('Enter');
      }
    }
    await chooseCard('Basic', 'First card');
    const checkbox = browser.$(cls('planning-task') + ' input');
    await checkbox.waitForDisplayed();
    await browser.$(cls('planning-start-day')).click();
    await waitForFile(path, (md) => md.includes('"changes": []'));
    await checkbox.click();
    await waitForFile(path, (md) => md.includes('"type": "complete"'));
    await waitForFile('Boards/Basic.md', (md) => md.includes('[x] First card'));
    await checkbox.click();
    await waitForFile(path, (md) => md.includes('"type": "reopen"'));
    await waitForFile('Boards/Basic.md', (md) => md.includes('[ ] First card'));
    await chooseCard('Work', 'D2_A_0');
    await waitForFile(path, (md) => md.includes('"type": "add"'));
    await browser.$(cls('planning-tab-review')).click();
    await browser.$(cls('planning-reflect')).setValue('Protect mornings');
    await browser.$(cls('planning-review-save')).click();
    await waitForFile(path, (md) => md.includes('Protect mornings'));
    const report = browser.$(cls('planning-report'));
    await report.$('summary').click();
    expect(await report.$('textarea').getValue()).toContain('Protect mornings');
    await report.$('select').selectByAttribute('value', 'lane');
    expect(await report.$('textarea').getValue()).toContain('Todo');
    await report.$$('input')[1].click();
    const filtered = await report.$('textarea').getValue();
    expect(filtered).not.toContain('Protect mornings');
    expect(filtered).not.toContain('Work');
    expect(filtered).toContain('Basic');
    await browser.$(cls('planning-review-period')).selectByAttribute('value', 'month');
    await browser.$(cls('planning-report')).$('summary').click();
    expect(await browser.$(cls('planning-report')).$('textarea').getValue()).not.toContain(
      'Protect mornings'
    );
    await browser.executeObsidianCommand('kanban-starlane:pin-focus');
    await expectEventually(
      () =>
        browser.executeObsidian(
          ({ app }) => app.workspace.getLeavesOfType('kanban-starlane-week').length
        ),
      1
    );
  });
});
