import { browser, expect } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import { cls, expectEventually, openMarkdownReport, readFile, resetWorkspace } from '../helpers';

it('reports overlapping intervals once across boards and respects selection in Markdown', async () => {
  await resetWorkspace();
  await browser.executeObsidian(async ({ app, obsidian }) => {
    const store = (app.plugins.plugins['kanban-starlane'] as KanbanPlugin).planning;
    Object.defineProperty(store, 'today', { value: '2026-12-03' });
    const cards = [];
    for (const [board, title, hour] of [
      ['Boards/Basic.md', 'First card', 10],
      ['Boards/Work.md', 'D2_A_0', 11],
    ] as const) {
      const stamp = (h: number) => obsidian.moment('2026-12-01').hour(h).format();
      const history = {
        timed1: [
          { type: 'timer-start', at: stamp(hour) },
          { type: 'timer-stop', at: stamp(hour + 2) },
          { type: 'timer-start', at: stamp(15) },
        ],
      };
      const fence = String.fromCharCode(96).repeat(3);
      await app.vault.process(app.vault.getFileByPath(board), (md) =>
        md
          .replace(title, title + ' ^timed1')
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
      cards.push({ card: { board, blockId: 'timed1' }, title, focus: false });
    }
    await store.setup('Time', true);
    await store.save({
      ...store.data,
      days: [
        {
          day: '2026-12-01',
          cards: [
            ...cards,
            {
              card: { board: 'Boards/Basic.md', blockId: 'missing' },
              title: 'Missing',
              focus: false,
            },
          ],
          changes: [],
        },
      ],
    });
  });
  const original = await readFile('Time/Planning.md');
  await browser.executeObsidianCommand('kanban-starlane:open-planning');
  await browser.$(cls('planning-tab-review')).click();
  const panel = browser.$(cls('planning-timing'));
  await expectEventually(
    async () => (await panel.getText()).includes('Tracked time · 03:00:00'),
    true
  );
  expect(await panel.getText()).toContain('Cards without recorded intervals · 1');
  expect(await panel.getText()).toContain('Unfinished timers · 2');
  const report = browser.$(cls('planning-report'));
  await openMarkdownReport();
  const markdown = () => report.$('textarea').getValue();
  expect(await markdown()).toContain('Tracked time · 03:00:00');
  await report.$$('input')[0].click();
  await expectEventually(async () => (await markdown()).includes('Tracked time · 02:00:00'), true);
  expect(await markdown()).toContain('Unfinished timers · 1');
  expect(await markdown()).toContain('Cards without recorded intervals · 0');
  expect(await readFile('Time/Planning.md')).toBe(original);
});
