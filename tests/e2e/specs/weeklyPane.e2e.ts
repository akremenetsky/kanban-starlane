import { browser, expect } from '@wdio/globals';

import {
  cls,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

it('keeps weekly focus visible without shrinking lanes and fits a narrow drawer', async () => {
  await resetWorkspace();
  const path = 'Boards/Linked.md';
  await browser.executeObsidian(async ({ app }, board) => {
    await app.vault.process(app.vault.getFileByPath(board), (md) =>
      md
        .replace('D1_A_0', 'Launch ^launch')
        .replace(
          '## C',
          Array.from({ length: 7 }, (_, i) => '## Stage ' + i + '\n\n\n').join('') + '## C'
        )
    );
    const store = (app as any).plugins.plugins['kanban-starlane'].planning;
    await store.setup('Pinned', true);
    await store.setWeek([
      { result: 'Release the first version', cards: [{ board, blockId: 'launch' }] },
      { result: 'Long'.repeat(32), cards: [] },
    ]);
    await store.setup('Pinned', false);
  }, path);
  await openBoard(path);
  const board = browser.$(cls('board'));
  const width = () => browser.$(cls('lane-wrapper')).getSize('width');
  const initial = await width();
  const plan = await readFile('Pinned/Planning.md');
  const pin = () => browser.executeObsidianCommand('kanban-starlane:pin-focus');
  await pin();
  const pane = browser.$(
    '.workspace-split.mod-right-split .workspace-leaf-content[data-type="kanban-starlane-week"]'
  );
  await pane.waitForDisplayed();
  await pane.waitForStable();
  expect(await pane.getSize('height')).toBeGreaterThan((await board.getSize('height')) * 0.8);
  const edge = browser.$('.workspace-split.mod-right-split > .workspace-leaf-resize-handle');
  const before = await pane.getSize('width');
  await browser
    .action('pointer')
    .move({ origin: await edge.getElement() })
    .down()
    .move({ origin: 'pointer', x: -50, y: 0, duration: 300 })
    .up()
    .perform();
  await browser.waitUntil(async () => (await pane.getSize('width')) > before + 20);
  await pane.waitForStable();
  expect(await pane.getSize('height')).toBeGreaterThan((await board.getSize('height')) * 0.8);
  expect(await width()).toBe(initial);
  const x = await pane.getLocation('x');
  await browser.execute(
    (el) => {
      el.scrollLeft = el.scrollWidth;
    },
    await board.getElement()
  );
  await expectEventually(
    () =>
      browser.execute((sel) => {
        const el = document.querySelector(sel)!;
        const last = document.querySelectorAll('.kanban-starlane__lane-wrapper');
        return (
          el.scrollLeft > 0 &&
          last[last.length - 1].getBoundingClientRect().right <=
            el.getBoundingClientRect().right + 1
        );
      }, cls('board')),
    true
  );
  expect(await pane.getLocation('x')).toBe(x);
  expect(await width()).toBe(initial);
  await pin();
  expect(await browser.$$('.workspace-leaf-content[data-type="kanban-starlane-week"]').length).toBe(
    1
  );
  const summary = () => pane.$(cls('week-summary'));
  await summary().waitForDisplayed({ timeout: 3000 });
  expect(await summary().getText()).toContain('Release the first version');
  expect(await summary().getText()).toContain('0 / 1');
  const edit = pane.$(cls('week-edit'));
  await edit.click();
  await pane.$('input[aria-label="Outcome"]').waitForDisplayed();
  await browser.keys('Enter');
  await summary().waitForDisplayed();
  expect(await readFile('Pinned/Planning.md')).toBe(plan);
  await browser.execute(
    (el) => {
      el.parentElement!.classList.add('is-mobile');
      el.setCssStyles({ width: '240px' });
    },
    await pane.getElement()
  );
  // Saving the editor replaces the summary. Measure the current node in one browser turn.
  await expectEventually(
    async () =>
      browser.execute(
        (root, selector) => {
          const live = root.querySelector(selector);
          return !!live && live.clientWidth > 0 && live.scrollWidth <= live.clientWidth + 1;
        },
        await pane.getElement(),
        cls('week-summary')
      ),
    true
  );
  expect(await summary().$(cls('planning-task')).getSize('height')).toBeGreaterThanOrEqual(44);
  await summary().$('input[type=checkbox]').click();
  await waitForFile(path, (md) => md.includes('[x] Launch ^launch'));
  await expectEventually(async () => (await summary().getText()).includes('1 / 1'), true);
});
