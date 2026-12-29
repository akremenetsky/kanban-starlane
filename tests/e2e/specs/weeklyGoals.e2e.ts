import { browser, expect } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import { plan, showGoal } from '../goalActivity';
import { cls, expectEventually, readFile, resetWorkspace, waitForFile } from '../helpers';

it('keeps six sessions in one Sunday-based week when editing under a Monday default', async () => {
  await resetWorkspace();
  const board = 'Boards/Basic.md';
  await browser.executeObsidian(async ({ app, obsidian }, board) => {
    const store = (app.plugins.plugins['kanban-starlane'] as KanbanPlugin).planning;
    Object.defineProperty(store, 'today', { value: '2027-01-10' });
    // Three Sunday and three Monday sessions would meet two Monday-based thresholds.
    const ids = Array.from({ length: 6 }, (_, i) => 'visit' + i);
    const history = Object.fromEntries(
      ids.map((id, i) => [
        id,
        [
          {
            type: 'checked',
            mark: 'x',
            at: obsidian
              .moment(i < 3 ? '2027-01-03' : '2027-01-04')
              .hour(12)
              .format(),
          },
        ],
      ])
    );
    const fence = String.fromCharCode(96).repeat(3);
    await app.vault.process(app.vault.getFileByPath(board), (md) =>
      md
        .replace('- [ ] First card', ids.map((id) => '- [x] Practice ^' + id).join('\n'))
        .replace(
          '%% kanban-starlane:settings',
          '%% kanban-starlane:history\n' +
            fence +
            '\n' +
            JSON.stringify(history) +
            '\n' +
            fence +
            '\n%%\n\n%% kanban-starlane:settings'
        )
    );
    await store.setup('Activity', true);
    await store.save({
      ...store.data,
      areas: [{ id: 'a', name: 'Music', color: '#4285de', icon: '✦' }],
      goals: [
        {
          id: 'g',
          areaId: 'a',
          outcome: 'Practice',
          period: { start: '2027-01-03', end: '2027-01-16' },
          status: 'active',
          metric: { kind: 'weekly', weekStart: 0, threshold: 3 },
          measurements: [],
        },
      ],
      links: ids.map((blockId) => ({ card: { board, blockId }, goalId: 'g', qualifies: true })),
    });
    await store.setup('Activity', false);
  }, board);
  const original = await readFile(board);
  await showGoal();
  const article = browser.$(cls('planning-grid') + ' article');
  await expectEventually(async () => (await article.$('b').getText()).startsWith('1 / 2 '), true);
  expect(await article.getText()).toContain('This week · 0 / 3');
  await article.$('button').click();
  await browser.$(cls('planning-outcome')).setValue('Daily practice');
  const save = browser.$(cls('planning-save'));
  await save.scrollIntoView({ block: 'center' });
  await save.waitForStable();
  await save.click();
  const saved = await waitForFile(plan, (md) => md.includes('Daily practice'));
  expect(saved).toContain('"weekStart": 0');
  await expectEventually(async () => (await article.$('b').getText()).startsWith('1 / 2 '), true);
  expect(await readFile(board)).toBe(original);
});
