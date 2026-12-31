import { browser, expect } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import { type CardRef, readPlanning } from '../../../packages/core/src/planning';
import { plan, setupGoal } from '../goalActivity';
import { cls, expectEventually, readFile, resetWorkspace, waitForFile } from '../helpers';

it('carries a chosen outcome across boards without rewriting last week or card links', async () => {
  await resetWorkspace();
  await setupGoal([]);
  await browser.executeObsidian(async ({ app }) => {
    const store = (app.plugins.plugins['kanban-starlane'] as KanbanPlugin).planning;
    Object.defineProperty(store, 'today', { value: '2027-01-13' });
    const cards: CardRef[] = [];
    for (const [board, title] of [
      ['Boards/Work.md', 'D2_A_0'],
      ['Boards/Basic.md', 'First card'],
    ]) {
      await app.vault.process(app.vault.getFileByPath(board), (md) =>
        md.replace(title, 'Draft ^same01').replace('Finished card', 'Finished card ^done01')
      );
      cards.push({ board, blockId: 'same01' });
    }
    await store.save({
      ...store.data,
      weeks: [
        {
          start: '2027-01-04',
          outcomes: [
            {
              result: 'Publish drafts',
              goalId: 'g',
              cards: [...cards, { board: 'Boards/Basic.md', blockId: 'done01' }],
            },
            { result: 'Later', cards: [cards[0]] },
          ],
        },
      ],
    });
    await store.setup('Activity', false);
  });
  const original = await readFile(plan);
  await browser.executeObsidianCommand('kanban-starlane:open-planning');
  const carry = browser.$(cls('week-rollover'));
  await expectEventually(async () => await carry.isDisplayed(), true);
  await carry.$('summary').click();
  await expectEventually(async () => (await carry.getText()).includes('Boards/Basic.md'), true);
  await expectEventually(async () => (await carry.getText()).includes('Boards/Work.md'), true);
  expect(await carry.getText()).not.toContain('Finished card');
  expect(await readFile(plan)).toBe(original);
  await carry.$('button').click();
  const data = readPlanning(await waitForFile(plan, (md) => md.includes('2027-01-11')), true);
  const previous = readPlanning(original, true).weeks[0];
  expect(data.weeks[0]).toEqual(previous);
  expect(data.weeks[1].outcomes).toEqual([
    { ...previous.outcomes[0], cards: previous.outcomes[0].cards.slice(0, 2) },
  ]);
  await expectEventually(async () => await carry.isExisting(), false);
  await browser.executeObsidianCommand('kanban-starlane:pin-focus');
  const pane = browser.$(cls('week-summary'));
  await expectEventually(async () => (await pane.getText()).includes('Interviews'), true);
  await expectEventually(() => pane.$(cls('week-count') + ' span').getText(), '0 / 2');
  await browser.$(cls('outcome-edit') + ' summary').click();
  await browser.$(cls('week-goal')).selectByAttribute('value', '');
  await expectEventually(async () => (await pane.getText()).includes('Interviews'), false);
  const saved = readPlanning(await readFile(plan), true);
  expect(saved.weeks[1].outcomes[0].goalId).toBeUndefined();
  expect(saved.links).toEqual([]);
});
