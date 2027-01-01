import { browser, expect } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import { plan, setupGoal } from '../goalActivity';
import { cls, expectEventually, readFile, resetWorkspace } from '../helpers';

it('shows linked weekly results, capacity and review counts without changing the plan', async () => {
  await resetWorkspace();
  await setupGoal([]);
  await browser.executeObsidian(async ({ app }) => {
    app.workspace.leftSplit.collapse();
    const store = (app.plugins.plugins['kanban-starlane'] as KanbanPlugin).planning;
    Object.defineProperty(store, 'today', { value: '2026-12-31' });
    const board = 'Atlas launch.md';
    const titles = [
      'Cache map tiles',
      'Build the route picker',
      'Save routes offline',
      'Test airplane mode',
      'Open the waitlist',
      'Draft the invite',
      'Illustrate the welcome screen',
      'Film a trail demo',
      'Pick the app icon',
      'Edit store copy',
    ];
    const tasks = titles.map((title, i) => ({
      card: { board, blockId: 'atlas0' + i },
      title,
      focus: true,
    }));
    await app.vault.create(
      board,
      '---\n\nkanban-starlane: board\n\n---\n\n## Todo\n\n' +
        tasks
          .map(
            ({ title, card }, i) =>
              '- [' + ([0, 4, 8].includes(i) ? 'x' : ' ') + '] ' + title + ' ^' + card.blockId
          )
          .join('\n') +
        '\n'
    );
    const names = ['Product', 'Community', 'Launch'];
    const results = ['Make maps work offline', 'Welcome new hikers', 'Prepare the store listing'];
    const saved = await store.save({
      ...store.data,
      areas: names.map((name, i) => ({
        id: 'area' + i,
        name,
        icon: '✦',
        color: ['#7055d9', '#008568', '#c86021'][i],
      })),
      goals: ['Improve offline reliability', 'Open the beta', 'Ship the store listing'].map(
        (outcome, i) => ({
          ...store.data.goals[0],
          outcome,
          id: 'goal' + i,
          areaId: 'area' + i,
          metric: {
            kind: 'numeric' as const,
            start: 0,
            target: [10, 50, 5][i],
            unit: ['routes', 'testers', 'assets'][i],
          },
          period: { start: '2026-12-01', end: '2027-01-31' },
          measurements: [
            { day: '2026-12-18', value: [3, 9, 1][i] },
            { day: '2026-12-29', value: [6, 18, 2][i] },
          ],
        })
      ),
      weeks: [
        {
          start: store.start,
          outcomes: results.map((result, i) => ({
            goalId: 'goal' + i,
            result,
            cards: tasks.slice([0, 4, 7][i], [4, 7, 10][i]).map((task) => task.card),
          })),
        },
      ],
      days: [
        {
          day: store.today,
          capacity: { amount: 5, unit: 'cards' },
          cards: [tasks[0], tasks[2], tasks[5]],
          changes: [
            { type: 'complete', card: tasks[0].card },
            { type: 'add', item: tasks[8] },
            { type: 'add', item: tasks[6] },
            { type: 'complete', card: tasks[8].card },
          ],
        },
      ],
    });
    if (!saved) throw new Error('Could not save layout fixture');
    await store.setup('Activity', false);
  });

  const before = await readFile(plan);
  await browser.executeObsidianCommand('kanban-starlane:open-planning');
  const grid = browser.$(cls('planning-grid'));
  await grid.waitForDisplayed();
  expect(await grid.$$('article').length).toBe(3);
  await expectEventually(() => grid.$('progress').getProperty('value'), 1);
  expect(await grid.$('progress').getProperty('max')).toBe(4);
  expect(await grid.getText()).toContain('Product');
  expect(await grid.$('input[aria-label="Outcome"]').isDisplayed()).toBe(false);
  await grid.waitForStable();
  const bars = grid.$$('progress');
  expect(await bars.length).toBe(3);
  expect(await browser.$(cls('planning-load') + ' + small').getText()).toContain('3 / 10');
  await grid.$('summary').click();
  expect(await grid.$('input[aria-label="Outcome"]').isDisplayed()).toBe(true);
  await browser.$(cls('planning-tab-goals')).click();
  expect(await grid.getText()).toContain('Make maps work offline');
  await browser.$(cls('planning-tab-day')).click();
  expect(await browser.$(cls('planning-load') + ' progress').getProperty('max')).toBe(5);
  await browser.$(cls('planning-tab-review')).click();
  expect(await browser.$(cls('review-heading')).getText()).toContain('Total completed · 2');
  const chart = browser.$(cls('review-bars'));
  expect(await chart.$$('div').length).toBe(7);
  expect(await chart.$('[title="2026-12-31"]').getText()).toContain('2');
  expect(await chart.$('[title="2026-12-30"]').getText()).toContain('—');
  expect(await readFile(plan)).toBe(before);
});
