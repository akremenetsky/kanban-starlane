import { browser, expect } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import { plan, setupGoal } from '../goalActivity';
import { cls, expectEventually, readFile, resetWorkspace } from '../helpers';

it('separates missing actions, old readings and dormant epics in the week editor', async () => {
  await resetWorkspace();
  await setupGoal([]);
  await browser.executeObsidian(async ({ app, obsidian }) => {
    const store = (app.plugins.plugins['kanban-starlane'] as KanbanPlugin).planning;
    Object.defineProperty(store, 'today', { value: '2027-01-13' });
    const board = 'Boards/Work.md';
    const fence = String.fromCharCode(96).repeat(3);
    const block = (kind: string, value: unknown) =>
      '%% kanban-starlane:' +
      kind +
      '\n' +
      fence +
      '\n' +
      JSON.stringify(value) +
      '\n' +
      fence +
      '\n%%\n\n';
    const created = (day: string) => [
      { type: 'created', lane: 'A', at: obsidian.moment(day).hour(12).format() },
    ];
    await app.vault.process(app.vault.getFileByPath(board), (md) =>
      md
        .replace('D2_A_0', 'Research ^epic01')
        .replace('D2_A_1', 'Interview ^member1')
        .replace(
          '%% kanban-starlane:settings',
          block('epics', { epic01: { color: 'green', cards: ['member1'] } }) +
            block('history', { epic01: created('2027-01-01'), member1: created('2027-01-06') }) +
            '%% kanban-starlane:settings'
        )
    );
    const root = store.data.goals[0];
    await store.save({
      ...store.data,
      goals: [
        root,
        {
          ...root,
          id: 'other',
          outcome: 'Market share',
          metric: { kind: 'numeric', unit: '%', start: 0, target: 10 },
          measurements: [{ day: '2027-01-06', value: 2 }],
        },
      ],
      links: [{ goalId: 'g', card: { board, blockId: 'epic01' } }],
      weeks: [
        {
          start: store.start,
          outcomes: [{ result: 'Run a trial', cards: [{ board, blockId: 'member1' }] }],
        },
      ],
    });
    await store.setup('Activity', false);
  });
  const original = await readFile(plan);
  await browser.executeObsidianCommand('kanban-starlane:open-planning');
  const panel = browser.$(cls('week-attention'));
  await expectEventually(async () => await panel.isDisplayed(), true);
  await panel.$('summary').click();
  await expectEventually(async () => (await panel.getText()).includes('Research'), true);
  const text = await panel.getText();
  expect(text).toContain('Boards/Work.md');
  expect(text).not.toContain('Interviews');
  expect(text.split('Market share')).toHaveLength(3);
  expect(text).toContain('2027-01-06');
  expect(await readFile(plan)).toBe(original);
});
