import { browser } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import type { PlanningData } from '../../packages/core/src/planning';
import { cls, expectEventually } from './helpers';

export const plan = 'Activity/Planning.md';

export async function seedInterview(board: string, history: boolean) {
  await browser.executeObsidian(
    async ({ app }, board, history) => {
      await app.vault.process(app.vault.getFileByPath(board), (md) =>
        md
          .replace('"show-checkboxes":true', '"show-checkboxes":true,"card-history":' + history)
          .replace('[ ] First card', '[x] Interview ^event1')
          .replace(
            '%% kanban-starlane:settings',
            '%% kanban-starlane:history\n```\n{"event1":[{"type":"checked","at":"2025-05-07T12:00:00Z","mark":"x"}]}\n```\n%%\n\n%% kanban-starlane:settings'
          )
      );
    },
    board,
    history
  );
}

export async function setupGoal(links: PlanningData['links']) {
  await browser.executeObsidian(async ({ app }, links) => {
    const store = (app.plugins.plugins['kanban-starlane'] as KanbanPlugin).planning;
    await store.setup('Activity', true);
    const saved = await store.save({
      ...store.data,
      areas: [{ id: 'a', name: 'Product', color: '#4285de', icon: '✦' }],
      goals: [
        {
          id: 'g',
          areaId: 'a',
          outcome: 'Interviews',
          period: { start: '2020-01-01' },
          status: 'active',
          metric: { kind: 'cumulative', target: 5 },
          measurements: [],
        },
      ],
      links,
    });
    if (!saved) throw new Error('Cannot create goal fixture');
    await store.setup('Activity', false);
  }, links);
}

export async function showGoal() {
  await browser.executeObsidianCommand('kanban-starlane:open-planning');
  const tab = browser.$(cls('planning-tab-goals'));
  await tab.waitForDisplayed();
  await tab.click();
}

export async function expectEvents(count: number) {
  await expectEventually(
    () => browser.$(cls('planning-grid') + ' article b').getText(),
    count + ' / 5 Total events'
  );
}
