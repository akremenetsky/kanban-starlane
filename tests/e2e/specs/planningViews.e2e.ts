import { browser, expect } from '@wdio/globals';

import {
  card,
  cardTitles,
  cls,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

it('keeps collecting day changes across board, list and table views with planning controls hidden', async () => {
  await resetWorkspace();
  const owner = 'Boards/Work.md',
    display = 'Boards/Linked.md',
    plan = 'Visibility/Planning.md';
  await browser.executeObsidian(async ({ app }, board) => {
    await app.vault.process(app.vault.getFileByPath(board), (md) =>
      md.replace('D2_A_0', 'Linked action ^remote')
    );
    const store = (app as any).plugins.plugins['kanban-starlane'].planning;
    await store.setup('Visibility', true);
    const card = { board, blockId: 'remote' };
    await store.save({
      ...store.data,
      weeks: [{ start: store.start, outcomes: [{ result: 'Review', cards: [card] }] }],
      days: [
        { day: store.today, cards: [{ card, title: 'Linked action', focus: true }], changes: [] },
      ],
    });
    await store.setup('Visibility', false);
  }, owner);
  await openBoard(display);
  const focus = async () => (await card(0, 'Linked action')).$(cls('item-focus')).isExisting();
  await expectEventually(focus, true);
  const initial = await readFile(plan);
  async function switchView(mode: string) {
    await browser.executeObsidianCommand('kanban-starlane:view-' + mode);
    await waitForFile(display, (md) => md.includes('kanban-starlane: ' + mode));
  }
  async function showPlanning(enabled: boolean) {
    await browser.executeObsidian(async ({ app }, enabled) => {
      const plugin = (app as any).plugins.plugins['kanban-starlane'];
      await plugin.updateSettings({ ...plugin.settings, 'planning-enabled': enabled });
    }, enabled);
  }
  await switchView('table');
  const table = browser.$(cls('table-wrapper'));
  await table.waitForDisplayed();
  expect(await table.getText()).toContain('This table shows cards from this board only.');
  await expectEventually(() => table.$$('tbody tr').length, 3);
  expect(await table.getText()).not.toContain('Linked action');
  expect(await table.$(cls('item-focus')).isExisting()).toBe(false);
  await switchView('list');
  await browser.$(cls('vertical')).waitForDisplayed();
  await expectEventually(() => cardTitles(0), ['D1_A_0', 'D1_A_1', 'Linked action', 'D2_A_1']);
  await expectEventually(focus, true);
  await showPlanning(false);
  await expectEventually(focus, false);
  expect(await readFile(plan)).toBe(initial);
  await (await card(0, 'Linked action')).$('input[type=checkbox]').click();
  await waitForFile(owner, (md) => md.includes('[x] Linked action ^remote'));
  const updated = await waitForFile(plan, (md) => md.includes('"type": "complete"'));
  expect(updated.match(/"type": "complete"/g)).toHaveLength(1);
  await switchView('board');
  await browser.$(cls('horizontal')).waitForDisplayed();
  await expectEventually(focus, false);
  await showPlanning(true);
  await expectEventually(focus, true);
  expect(await readFile(plan)).toBe(updated);
  expect(await readFile(display)).not.toContain('^remote');
});
