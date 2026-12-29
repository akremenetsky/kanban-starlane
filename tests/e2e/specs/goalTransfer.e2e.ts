import { browser, expect } from '@wdio/globals';

import { expectEvents, plan, setupGoal, showGoal } from '../goalActivity';
import { card, cls, openBoard, resetWorkspace, waitForFile } from '../helpers';

it('counts each completed interview once through a linked move, reopening and archive', async () => {
  await resetWorkspace();
  const source = 'Boards/Linked.md',
    destination = 'Boards/Work.md';
  await browser.executeObsidian(
    async ({ app }, source, destination) => {
      const checked = [{ at: '2025-05-07T12:00:00Z', type: 'checked', mark: 'x' }];
      const history = (records: object) =>
        '%% kanban-starlane:history\n```\n' +
        JSON.stringify(records) +
        '\n```\n%%\n\n%% kanban-starlane:settings';
      await app.vault.process(app.vault.getFileByPath(source), (md) =>
        md
          .replace('[ ] D1_A_0', '[x] Interview ^shared')
          .replace('[ ] D1_A_1', '[x] Prepare ^prep01')
          .replace('%% kanban-starlane:settings', history({ shared: checked, prep01: checked }))
      );
      await app.vault.process(app.vault.getFileByPath(destination), (md) =>
        md
          .replace('## B\n', '## B\n\n- [x] Interview ^shared\n- [x] Interview ^other1\n')
          .replace('%% kanban-starlane:settings', history({ shared: checked, other1: checked }))
          .replace('"show-checkboxes":true', '"show-checkboxes":true,"quick-actions":["archive"]')
      );
    },
    source,
    destination
  );
  await setupGoal([
    { card: { board: source, blockId: 'shared' }, goalId: 'g', qualifies: true },
    { card: { board: destination, blockId: 'shared' }, goalId: 'g', qualifies: true },
    { card: { board: source, blockId: 'prep01' }, goalId: 'g', qualifies: false },
  ]);
  await showGoal();
  await expectEvents(2);
  await resetWorkspace();
  await openBoard(source);
  await (await card(0, 'Interview')).$(cls('item-postfix-button')).click();
  const move = browser.$('.menu-item-title=Move to board: Work');
  await move.waitForDisplayed();
  await move.click();
  await waitForFile(source, (md) => !md.includes('Interview'));
  const moved = await waitForFile(destination, (md) => md.match(/Interview \^/g)?.length === 3);
  const id = moved.match(/Interview \^([a-z0-9-]+)/i)[1];
  expect(id).not.toBe('shared');
  await waitForFile(plan, (md) => md.includes(id));
  await showGoal();
  await expectEvents(2);
  for (const done of [false, true]) {
    await resetWorkspace();
    await openBoard(destination);
    await (await card(0, 'Interview')).$('input[type=checkbox]').click();
    await waitForFile(destination, (md) =>
      md.includes((done ? '[x]' : '[ ]') + ' Interview ^' + id)
    );
    await showGoal();
    await expectEvents(done ? 2 : 1);
  }
  await resetWorkspace();
  await openBoard(destination);
  const interview = await card(0, 'Interview');
  await interview.moveTo();
  await interview.$('[data-action="archive"]').click();
  await waitForFile(destination, (md) => md.includes('## Archive\n\n- [x] Interview ^' + id));
  await showGoal();
  await expectEvents(2);
});
