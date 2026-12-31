import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  card,
  cardTitles,
  expectEventually,
  lane,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

it('routes a linked recurring checkbox through Tasks and the owning board', async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
  const owner = 'Boards/Work.md';
  const overview = 'Boards/Linked.md';
  const title = 'Standup 🔁 every day 📅 2030-01-15';
  const prior = { at: '2026-09-01T08:00:00Z', type: 'created', lane: 'A', actor: 'secretary' };
  const history =
    '%% kanban-starlane:history\n```\n' + JSON.stringify({ orig01: [prior] }) + '\n```\n%%\n\n';
  await browser.executeObsidian(
    async ({ app }, owner, overview, title, history) => {
      await app.vault.process(app.vault.getFileByPath(owner), (md) =>
        md
          .replace('D2_A_0', title + ' ^orig01')
          .replace('## B', '## B\n\n**Complete**')
          .replace('## C', '## C\n\n**Complete**')
          .replace('%% kanban-starlane:settings', history + '%% kanban-starlane:settings')
          .replace('"board-color"', '"completion-destination":"C","board-color"')
      );
      await app.vault.process(app.vault.getFileByPath(overview), (md) =>
        md
          .replace('## B', '## B\n\n**Complete**')
          .replace('"linked-lanes"', '"completion-destination":"B","linked-lanes"')
      );
    },
    owner,
    overview,
    title,
    history
  );
  const original = await readFile(overview);
  await openBoard(overview);
  await (await card(0, title)).$('input[type=checkbox]').click();
  const saved = await waitForFile(owner, (md) => md.includes('2030-01-16'));
  const successor = /## A\n\n- \[ \] Standup .*2030-01-16 \^([a-z0-9]+)\n/.exec(saved)?.[1];
  expect(successor).toBeTruthy();
  expect(successor).not.toBe('orig01');
  expect(saved).toMatch(/## C\n\n\*\*Complete\*\*\n- \[x\] Standup .*2030-01-15.* \^orig01\n/);
  expect(saved.match(/Standup/g)).toHaveLength(2);
  const events = JSON.parse(saved.split('%% kanban-starlane:history\n```\n')[1].split('\n```')[0]);
  expect(events.orig01).toMatchObject([
    prior,
    { type: 'moved', from: 'A', to: 'C' },
    { type: 'checked', mark: 'x' },
  ]);
  expect(events[successor]).toMatchObject([{ type: 'created', lane: 'A' }]);

  await resetWorkspace();
  expect(await readFile(overview)).toBe(original);
  await openBoard(owner);
  await expectEventually(() => cardTitles(0), [title.replace('01-15', '01-16'), 'D2_A_1']);
  await expectEventually(() => lane(2).$('input[type=checkbox]').isSelected(), true);
  expect(await readFile(owner)).toBe(saved);
});
