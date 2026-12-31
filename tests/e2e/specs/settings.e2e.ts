import { browser, expect } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  cls,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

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

  it('restores the eight board actions exactly once when switching boards in one leaf', async () => {
    const labels = [
      'Open board settings',
      'Board view',
      'Search...',
      'Filter',
      'Open planning',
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
    await clickIn('Open planning', '.checkbox-container');
    await clickIn('Add a list', '.checkbox-container');

    await addListButton.waitForExist({ reverse: true, timeout: 5000 });
    expect(await browser.$('.view-action[aria-label="Open planning"]').isExisting()).toBe(false);
  });
});

describe('global settings tab', function () {
  beforeEach(async function () {
    await resetWorkspace();
    await browser.executeObsidian(({ app }) => {
      const settings = app.setting as {
        open(): void;
        openTabById(id: string): void;
        close(): void;
      };
      settings.open();
      settings.openTabById('kanban-starlane');
    });
  });

  afterEach(async function () {
    await browser.executeObsidian(({ app }) => app.setting?.close());
  });

  it('shows the build and planning actions before general settings', async function () {
    // Newer Obsidian opens settings in a separate window, so read the tab's DOM directly.
    const text = await browser.executeObsidian(({ app }) => {
      const plugin = app.plugins.plugins['kanban-starlane'] as KanbanPlugin;
      return plugin.settingsTab.containerEl.textContent;
    });
    expect(text).toContain('Kanban Starlane');
    expect(text).toMatch(/Build [a-f0-9]{10}/);
    expect(text).toMatch(
      /Open planning.*Set up a secretary.*Show planning on cards.*Display card checkbox/s
    );
  });

  for (const [label, target] of [
    ['Open planning', 'planning'],
    ['Set up a secretary', 'secretary'],
    ['Replay the tour', 'tour'],
  ]) {
    it('launches ' + label + ' from settings', async () => {
      await browser.executeObsidian(({ app }, name) => {
        const plugin = app.plugins.plugins['kanban-starlane'] as KanbanPlugin;
        const buttons = plugin.settingsTab.containerEl.querySelectorAll('button');
        Array.from(buttons)
          .find((button) => button.textContent === name)!
          .click();
      }, label);
      await browser.$(cls(target)).waitForDisplayed();
    });
  }
});
