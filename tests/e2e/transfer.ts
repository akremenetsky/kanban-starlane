import { browser, expect } from '@wdio/globals';

import {
  cardTitles,
  cls,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from './helpers';

// Each spec uses a fresh vault. Keep the installed plugins for the renderer reload.
export async function holdTransfer(title = 'First card') {
  await resetWorkspace();
  const source = 'Boards/Basic.md',
    destination = 'Boards/Work.md';
  await browser.executeObsidian(
    async ({ app }, board, title) => {
      await app.vault.process(app.vault.getFileByPath(board), (s) =>
        s.replace('First card', title + ' ^inter1')
      );
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      await store.setup('Transfer', true);
      await store.save({
        ...store.data,
        weeks: [
          {
            start: store.start,
            outcomes: [{ result: 'Publish', cards: [{ board, blockId: 'inter1' }] }],
          },
        ],
      });
    },
    source,
    title
  );

  await openBoard(source);
  await expectEventually(async () => (await cardTitles(0)).length, 2);
  await browser.executeObsidian(async ({ app }, path) => {
    app.workspace.leftSplit.collapse();
    await app.workspace.getLeaf('split').openFile(app.vault.getFileByPath(path));
  }, destination);
  await expectEventually(() => cardTitles(3), ['D2_A_0', 'D2_A_1']);
  await browser.executeObsidian(({ app }, path) => {
    const manager = (app as any).plugins.plugins['kanban-starlane'].stateManagers.get(
      app.vault.getFileByPath(path)
    );
    const confirm = manager.confirmSaved.bind(manager);
    manager.confirmSaved = async () => {
      await confirm();
      return new Promise(() => {});
    };
  }, destination);
  const original = await readFile(source);
  return { source, destination, original };
}
export async function resumeTransfer(source: string, destination: string, original: string) {
  const copied = await readFile(destination);
  expect(await readFile(source)).toBe(original);
  await browser.refresh();
  await browser.waitUntil(
    () =>
      browser.execute(() =>
        Boolean((window as any).app?.plugins?.plugins['kanban-starlane']?.planning?.configured)
      ),
    { timeout: 15000 }
  );
  await openBoard(source);
  await browser.executeObsidianCommand('kanban-starlane:recover-transfer');
  const blocked = browser.$(cls('transfer-finish'));
  await blocked.waitForDisplayed();
  await blocked.click();
  await browser.$('.notice*=Cannot safely finish').waitForExist();
  expect(await readFile(source)).toBe(original);
  await browser.keys('Escape');
  await blocked.waitForExist({ reverse: true });
  await browser.executeObsidian(({ app }) => {
    for (const leaf of app.workspace.getLeavesOfType('kanban-starlane')) leaf.detach();
  });
  await resetWorkspace();
  expect(await readFile(source)).toBe(original);
  await browser.executeObsidianCommand('kanban-starlane:recover-transfer');
  const finish = browser.$(cls('transfer-finish'));
  await finish.waitForDisplayed({ timeout: 3000 });
  await finish.click();
  await finish.waitForExist({ reverse: true });
  expect(await readFile(destination)).toBe(copied);
  await waitForFile('Transfer/Planning.md', (s) => s.includes(destination));
}
