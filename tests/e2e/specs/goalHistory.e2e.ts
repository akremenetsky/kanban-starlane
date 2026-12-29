import { browser, expect } from '@wdio/globals';

import { expectEvents, setupGoal, showGoal } from '../goalActivity';
import { cls, openBoard, readFile, resetWorkspace, settingRow, waitForFile } from '../helpers';

it('excludes retained history on a board with recording disabled from goal activity', async () => {
  await resetWorkspace();
  const board = 'Boards/Basic.md';
  await browser.executeObsidian(async ({ app }, board) => {
    await app.vault.process(app.vault.getFileByPath(board), (md) =>
      md
        .replace('[ ] First card', '[x] First card ^event1')
        .replace('"show-checkboxes":true', '"show-checkboxes":true,"card-history":false')
        .replace(
          '%% kanban-starlane:settings',
          '%% kanban-starlane:history\n```\n{"event1":[{"type":"checked","at":"2025-05-07T12:00:00Z","mark":"x"}]}\n```\n%%\n\n%% kanban-starlane:settings'
        )
    );
  }, board);
  const original = await readFile(board);
  await setupGoal([{ card: { board, blockId: 'event1' }, goalId: 'g', qualifies: true }]);
  await showGoal();
  await expectEvents(0);
  expect(await browser.$(cls('planning-grid')).getText()).toContain('Last activity · —');
  expect(await readFile(board)).toBe(original);

  await resetWorkspace();
  await openBoard(board);
  await browser.executeObsidianCommand('kanban-starlane:open-board-settings');
  await browser.$('.modal').waitForDisplayed();
  const row = await settingRow('Card history');
  await row.scrollIntoView({ block: 'center' });
  await row.waitForStable();
  await row.$('.checkbox-container').click();
  const enabled = await waitForFile(board, (md) => !md.includes('"card-history":false'));
  expect(enabled).toContain('2025-05-07T12:00:00Z');
  await browser.keys('Escape');
  await showGoal();
  await expectEvents(1);
});
