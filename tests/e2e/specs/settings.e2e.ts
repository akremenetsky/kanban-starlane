import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import { expectEventually, openBoard, readFile, resetWorkspace, waitForFile } from '../helpers';

/** The settings row (in the open modal) whose name is `name`. */
async function settingRow(name: string) {
  const rows = await browser.$$('.modal .setting-item').getElements();
  for (const row of rows) {
    const label = await row.$('.setting-item-name');
    if ((await label.isExisting()) && (await label.getText()) === name) return row;
  }
  throw new Error(`no setting named "${name}"`);
}

async function clickIn(name: string, selector: string) {
  const el = (await settingRow(name)).$(selector);
  await el.scrollIntoView({ block: 'center' });
  // The modal scales in with an animation; clicks land on the wrong element until it settles.
  await el.waitForStable();
  await el.click();
}

describe('board settings modal', function () {
  beforeEach(async function () {
    await resetWorkspace();
    await obsidianPage.resetVault();
  });

  it('saves several quick changes to the board file', async function () {
    await openBoard('Boards/Basic.md');
    await browser.executeObsidianCommand('kanban-starlane:open-board-settings');
    await browser.$('.modal').waitForExist();

    await clickIn('Hide card counts in list titles', '.checkbox-container');
    await clickIn('Show tags below the card text', '.checkbox-container');

    const md = await waitForFile(
      'Boards/Basic.md',
      (md) => md.includes('"hide-card-count":true') && md.includes('"move-tags":true')
    );
    expect(md).toContain('"show-checkboxes":true');
  });

  it('saves completion and archive rules per board', async function () {
    await openBoard('Boards/Basic.md');
    await browser.executeObsidianCommand('kanban-starlane:open-board-settings');
    await browser.$('.modal').waitForExist();
    const select = (await settingRow('Move completed cards to')).$('select');
    await select.selectByAttribute('value', 'Done');
    await clickIn('Keep archived tasks open', '.checkbox-container');
    await waitForFile(
      'Boards/Basic.md',
      (md) =>
        md.includes('"completion-destination":"Done"') && md.includes('"separate-archive":true')
    );
  });

  it('reset removes the board override', async function () {
    await openBoard('Boards/Basic.md');
    await browser.executeObsidianCommand('kanban-starlane:open-board-settings');
    await browser.$('.modal').waitForExist();

    await clickIn('Display card checkbox', '.extra-setting-button');

    await waitForFile('Boards/Basic.md', (md) => !md.includes('show-checkboxes'));
    expect(await readFile('Boards/Basic.md')).toContain('%% kanban-starlane:settings');
  });

  it('restores the seven board actions exactly once when switching boards in one leaf', async () => {
    const labels = [
      'Open board settings',
      'Board view',
      'Search...',
      'Filter',
      'Open as markdown',
      'Archive completed cards',
      'Add a list',
    ];
    const visibleActions = () =>
      browser.execute(
        (names: string[]) =>
          Array.from(document.querySelectorAll<HTMLElement>('.view-action[aria-label]'))
            .filter((button) => button.getClientRects().length > 0)
            .map((button) => button.getAttribute('aria-label'))
            .filter((label) => names.includes(label))
            .sort(),
        labels
      );
    const basic = 'Boards/Basic.md';
    const other = 'Boards/Tagged.md';
    await browser.executeObsidian(async ({ app }, file) => {
      await app.vault.process(app.vault.getFileByPath(file), (md) =>
        md.replace('"kanban-starlane":"board"', '"kanban-starlane":"board","show-filter":false')
      );
    }, other);
    const before = await readFile(basic);
    await openBoard(basic);
    await expectEventually(visibleActions, [...labels].sort());
    await openBoard(other);
    await expectEventually(visibleActions, labels.filter((label) => label !== 'Filter').sort());
    await openBoard(basic);
    await expectEventually(visibleActions, [...labels].sort());
    expect(await readFile(basic)).toBe(before);
  });

  it('header buttons follow their settings', async function () {
    await openBoard('Boards/Basic.md');
    const addListButton = browser.$('.view-action[aria-label="Add a list"]');
    await addListButton.waitForExist();

    await browser.executeObsidianCommand('kanban-starlane:open-board-settings');
    await clickIn('Add a list', '.checkbox-container');

    await addListButton.waitForExist({ reverse: true, timeout: 5000 });
  });
});

describe('global settings tab', function () {
  afterEach(async function () {
    await browser.executeObsidian(({ app }) => (app as any).setting.close());
  });

  it('is titled with the plugin name', async function () {
    await browser.executeObsidian(({ app }) => {
      (app as any).setting.open();
      (app as any).setting.openTabById('kanban-starlane');
    });

    // Newer Obsidian opens settings in a separate window, so read the tab's DOM directly.
    const title = await browser.executeObsidian(
      ({ app }) => (app as any).setting.activeTab?.containerEl.querySelector('h3')?.textContent
    );
    expect(title).toBe('Kanban Starlane');
  });
});
