import { browser, expect } from '@wdio/globals';
import type { App } from 'obsidian';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import { expectEvents, plan, seedInterview, setupGoal, showGoal } from '../goalActivity';
import { cls, expectEventually, readFile, resetWorkspace } from '../helpers';

it('leaves a goal unresolved after an offline rename until the original board returns', async () => {
  await resetWorkspace();
  const board = 'Boards/Basic.md',
    moved = 'Boards/Moved.md';
  await seedInterview(board, true);
  await setupGoal([{ card: { board, blockId: 'event1' }, goalId: 'g', qualifies: true }]);
  await showGoal();
  await expectEvents(1);
  const original = await readFile(board),
    originalPlan = await readFile(plan);
  await resetWorkspace();
  await browser.executeObsidian(
    async ({ app }, board, moved) => {
      app.plugins.plugins['kanban-starlane'].unload();
      await app.vault.rename(app.vault.getFileByPath(board), moved);
    },
    board,
    moved
  );
  await browser.refresh();
  await browser.waitUntil(
    () =>
      browser.execute(() => {
        const app = (window as Window & { app?: App }).app;
        return !!(app?.plugins?.plugins['kanban-starlane'] as KanbanPlugin)?.planning?.configured;
      }),
    { timeout: 15000 }
  );
  await showGoal();
  await expectEvents(0);
  expect(await readFile(plan)).toBe(originalPlan);

  // A replacement note may contain stale history after a manual edit.
  await browser.executeObsidian(
    async ({ app }, board, md) => {
      await app.vault.create(board, md);
    },
    board,
    original.replace('^event1', '^other1')
  );
  await expectEventually(
    () =>
      browser.executeObsidian(({ app }, board) => {
        const store = (app.plugins.plugins['kanban-starlane'] as KanbanPlugin).planning;
        return store.describe({ board, blockId: 'other1' })?.done;
      }, board),
    true
  );
  await expectEvents(0);
  await expectEventually(
    async () => (await browser.$(cls('planning-grid')).getText()).includes('Last activity · —'),
    true
  );
  await browser.executeObsidian(
    async ({ app }, board, moved) => {
      await app.vault.delete(app.vault.getFileByPath(board));
      await app.vault.rename(app.vault.getFileByPath(moved), board);
    },
    board,
    moved
  );
  await expectEvents(1);
  expect(await readFile(plan)).toBe(originalPlan);
  expect(await readFile(board)).toBe(original);
});
