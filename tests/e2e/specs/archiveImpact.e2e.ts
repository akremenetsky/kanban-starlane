import { browser, expect } from '@wdio/globals';
import { readFile as fixture } from 'node:fs/promises';

import {
  card,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  settingRow,
  waitForFile,
} from '../helpers';

it('previews the archive policy and keeps unfinished work out of goal and daily completions', async () => {
  await resetWorkspace();
  const board = 'Boards/Basic.md';
  const md = (await fixture('tests/fixtures/boards/completion-rules.md', 'utf8'))
    .replace(',"separate-archive":true', '')
    .replace(
      '%% kanban-starlane:epics',
      '%% kanban-starlane:relations\n```\n{"s9p1ke":[{"type":"blocks","card":"k3f9a2"}]}\n```\n%%\n\n%% kanban-starlane:epics'
    );
  await browser.executeObsidian(
    async ({ app, obsidian }, board, md) => {
      const at = obsidian.moment().format('YYYY-MM-DDTHH:mm:ssZ');
      const history = {
        s9p1ke: [
          { type: 'created', at, lane: 'Todo' },
          { type: 'checked', at, mark: 'x' },
          { type: 'unchecked', at },
          { type: 'archived', at, lane: 'Todo' },
        ],
      };
      const fence = String.fromCharCode(96).repeat(3);
      await app.vault.modify(
        app.vault.getFileByPath(board),
        md.replace(
          '%% kanban-starlane:relations',
          '%% kanban-starlane:history\n' +
            fence +
            '\n' +
            JSON.stringify(history) +
            '\n' +
            fence +
            '\n%%\n\n%% kanban-starlane:relations'
        )
      );
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      await store.setup('ArchiveReview', true);
      const card = { board, blockId: 's9p1ke' };
      await store.save({
        ...store.data,
        areas: [{ id: 'a', name: 'Product', color: '#4285de', icon: '✦' }],
        goals: [
          {
            id: 'g',
            areaId: 'a',
            outcome: 'Publish',
            period: { start: store.today },
            status: 'active',
            metric: { kind: 'numeric', start: 0, target: 5, unit: 'teams' },
            measurements: [],
          },
        ],
        links: [{ goalId: 'g', card, qualifies: true }],
        days: [
          { day: store.today, cards: [{ card, title: 'Old spike', focus: true }], changes: [] },
        ],
      });
      await store.setup('ArchiveReview', false);
    },
    board,
    md
  );
  await openBoard(board);
  const progress = async () =>
    (await (await card(0, 'Importer')).$('[data-chip="epic-progress"]').getText()).split(' · ')[0];
  await expectEventually(progress, '2 / 4');
  const plan = await readFile('ArchiveReview/Planning.md');
  await browser.executeObsidianCommand('kanban-starlane:open-board-settings');
  await browser.$('.modal').waitForDisplayed();
  const row = await settingRow('Keep archived tasks open');
  await row.scrollIntoView({ block: 'center' });
  await row.waitForStable();
  expect(await row.getText()).toContain('Epics with lower progress · 1');
  expect(await row.getText()).toContain('Additional blocked cards · 1');
  await row.$('.checkbox-container').click();
  await waitForFile(board, (s) => s.includes('"separate-archive":true'));
  await browser.keys('Escape');
  await expectEventually(progress, '1 / 4');
  await expectEventually(
    async () => (await card(0, 'Parse CSV')).$('[data-chip="blocked"]').isExisting(),
    true
  );
  expect(
    await browser.executeObsidian(({ app }) => {
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      return [
        store.activities().filter((a: any) => a.qualifies).length,
        store.describe(store.data.links[0].card).done,
        store.data.days[0].changes.length,
      ];
    })
  ).toEqual([0, false, 0]);
  expect(await readFile('ArchiveReview/Planning.md')).toBe(plan);
});
