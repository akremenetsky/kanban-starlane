import { browser, expect } from '@wdio/globals';

import {
  card,
  cardTitles,
  dragCardUntil,
  expectEventually,
  openBoard,
  resetWorkspace,
  waitForFile,
} from '../helpers';

// Use a fresh renderer so earlier history menus cannot interfere with native dragging.
it('takes the history along when a card is dragged to another board', async function () {
  await resetWorkspace();
  await openBoard('Boards/Basic.md');
  await expectEventually(async () => (await cardTitles(0)).length, 2);
  await (await card(0, 'First card')).$('input[type=checkbox]').click();
  await waitForFile('Boards/Basic.md', (md) => md.includes('"type":"checked"'));

  // Two boards side by side need room: keep the first lane of each pane on screen.
  await browser.executeObsidian(async ({ app }) => {
    app.workspace.leftSplit.collapse();
    await app.workspace.getLeaf('split').openFile(app.vault.getFileByPath('Boards/Work.md'));
  });
  // Lanes of both views: Basic Todo, Doing, Done, then Work A, B, C.
  await expectEventually(() => cardTitles(3), ['D2_A_0', 'D2_A_1']);

  await browser.executeObsidian(({ app }) => {
    const view = app.workspace
      .getLeavesOfType('kanban-starlane')
      .map((leaf) => leaf.view as any)
      .find((v) => v.file.path === 'Boards/Work.md');
    const save = view.save;
    let gate: Promise<void>;
    view.save = async function (clear?: boolean) {
      gate ??= new Promise<void>((resolve) => {
        view.resumeTransfer = resolve;
      });
      await gate;
      view.save = save;
      return save.call(view, clear);
    };
  });
  await dragCardUntil(
    () => card(0, 'First card'),
    () => card(3, 'D2_A_0'),
    'above',
    () =>
      browser.executeObsidian(({ app }) =>
        app.workspace
          .getLeavesOfType('kanban-starlane')
          .some((leaf) => Boolean((leaf.view as any).resumeTransfer))
      )
  );
  const kept = await browser.executeObsidian(({ app }) => {
    const views = app.workspace.getLeavesOfType('kanban-starlane').map((leaf) => leaf.view as any);
    const source = views.find((v) => v.file.path === 'Boards/Basic.md');
    const destination = views.find((v) => v.file.path === 'Boards/Work.md');
    const kept = source.getViewData().includes('First card');
    // The destination write can invalidate metadata for other open boards.
    (app as any).plugins.plugins['kanban-starlane'].stateManagers
      .get(source.file)
      .onFileMetadataChange();
    destination.resumeTransfer();
    delete destination.resumeTransfer;
    return kept;
  });
  expect(kept).toBe(true);

  const work = await waitForFile('Boards/Work.md', (md) =>
    md.includes('"board":"Boards/Basic.md"')
  );
  expect(work).toMatch(/## A\n\n- \[x\] First card \^[a-z0-9]{6}\n- \[ \] D2_A_0\n/);
  expect(work).toContain('"type":"checked","mark":"x"},{');
  expect(work).toContain('"type":"moved","board":"Boards/Basic.md","from":"Todo","to":"A"');
  await waitForFile(
    'Boards/Basic.md',
    (md) => !md.includes('First card') && !md.includes('kanban-starlane:history')
  );
});
