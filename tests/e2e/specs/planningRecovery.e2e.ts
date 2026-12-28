import { browser, expect } from '@wdio/globals';

import { cls, expectEventually, resetWorkspace, waitForFile } from '../helpers';

// Keep the installed plugin and settings for real renderer reloads in this isolated vault.
async function restartPlanning(folder: string) {
  await browser.refresh();
  await browser.waitUntil(
    () =>
      browser.execute(() =>
        Boolean((window as any).app?.plugins?.plugins['kanban-starlane']?.planning?.configured)
      ),
    { timeout: 15000 }
  );
  await resetWorkspace();
  await browser.executeObsidianCommand('kanban-starlane:open-planning');
  await browser.$(cls('planning-tab-week')).waitForDisplayed();
  expect(
    await browser.executeObsidian(
      ({ app }) => (app as any).plugins.plugins['kanban-starlane'].planning.folder
    )
  ).toBe(folder);
}

describe('Transfer recovery', () => {
  it('repairs planning links after the boards were saved without moving the card again', async () => {
    await resetWorkspace();

    const path = 'Recovery/Planning.md';
    const board = 'Boards/Basic.md';
    await browser.executeObsidian(async ({ app }, board) => {
      await app.vault.process(app.vault.getFileByPath(board), (md) =>
        md.replace('First card', 'First card ^repair1')
      );
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      await store.setup('Recovery', true);
      await store.save({
        ...store.data,
        weeks: [
          {
            start: store.start,
            outcomes: [{ result: 'Demo', cards: [{ board: 'Old.md', blockId: 'old1' }] }],
          },
        ],
      });
      const process = app.vault.process;
      try {
        app.vault.process = async () => {
          throw Error('Simulated planning write failure');
        };
        await store.transfer('Old.md', board, new Map([['old1', 'repair1']]));
      } finally {
        app.vault.process = process;
      }
    }, board);
    const before = await browser.executeObsidian(
      ({ app }, board) => app.vault.adapter.read(board),
      board
    );
    await browser.executeObsidianCommand('kanban-starlane:open-planning');
    await restartPlanning('Recovery');
    const retry = browser.$(cls('planning-retry-links'));
    await retry.waitForDisplayed({ timeout: 3000 });
    await waitForFile(path, (md) => md.includes('Old.md'));
    await retry.click();
    await waitForFile(path, (md) => md.includes('repair1'));
    await retry.waitForExist({ reverse: true });
    await restartPlanning('Recovery');
    expect(await browser.$(cls('planning-retry-links')).isExisting()).toBe(false);
    await expectEventually(
      async () => (await browser.$(cls('planning-task')).getText()).includes('First card'),
      true
    );
    expect(
      await browser.executeObsidian(({ app }, board) => app.vault.adapter.read(board), board)
    ).toBe(before);
  });
});

describe('Planning rename recovery', () => {
  it('replays two board renames against an externally edited note without moving the file again', async () => {
    await resetWorkspace();

    const path = 'Rename/Planning.md';
    const board = 'Boards/Final.md';
    await browser.executeObsidian(async ({ app }) => {
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      await store.setup('Rename', true);
      const card = { board: 'Boards/Described.md', blockId: 'rename1' };
      await app.vault.process(app.vault.getFileByPath(card.board), (s) =>
        s.replace('First card', 'First card ^rename1')
      );
      await store.save({
        ...store.data,
        weeks: [{ start: store.start, outcomes: [{ result: 'Original result', cards: [card] }] }],
      });
      await store.setup('Rename', false);
    });
    await browser.executeObsidianCommand('kanban-starlane:open-planning');
    const task = browser.$(cls('planning-task'));
    await task.waitForDisplayed();
    await expectEventually(async () => task.$('input').isEnabled(), true);
    const before = await browser.executeObsidian(
      async ({ app }, board, path) => {
        const file = app.vault.getFileByPath('Boards/Described.md');
        const original = app.vault.process;
        app.vault.process = async (target, edit, options) => {
          if (target.path === path) {
            app.vault.process = original;
            await original.call(
              app.vault,
              target,
              (md: string) => 'External prose\n' + md.replace('Original result', 'Updated result')
            );
          }
          return original.call(app.vault, target, edit, options);
        };
        await app.vault.rename(file, 'Boards/Step.md');
        await app.vault.rename(file, board);
        return app.vault.read(file);
      },
      board,
      path
    );
    const retry = browser.$(cls('planning-retry-links'));
    await retry.waitForDisplayed({ timeout: 3000 });
    await expectEventually(
      async () => (await browser.$(cls('planning')).getText()).includes(board),
      true
    );
    await waitForFile(
      path,
      (md) => md.includes('Updated result') && md.includes('Boards/Described.md')
    );
    await restartPlanning('Rename');
    await browser.$(cls('planning-retry-links')).click();
    await browser.$(cls('planning-retry-links')).waitForExist({ reverse: true });
    const saved = await waitForFile(path, (md) => md.includes(board));
    expect(saved).toContain('External prose');
    expect(saved).toContain('Updated result');
    expect(saved).not.toContain('Boards/Step.md');
    expect(saved).not.toContain('Boards/Described.md');
    expect(await browser.$(cls('planning-task')).$('input').isEnabled()).toBe(true);
    expect(
      await browser.executeObsidian(({ app }, board) => app.vault.adapter.read(board), board)
    ).toBe(before);
  });
});
