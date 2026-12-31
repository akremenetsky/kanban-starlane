import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import { readCrossNote, writeCrossNote } from '../../../packages/core/src/crossBoardNote';
import { waitForStarlane } from '../freshVault';
import { card, cls, expectEventually, openBoard, resetWorkspace, waitForFile } from '../helpers';

const source = 'Boards/Linked.md';
const target = 'Boards/Work.md';
const path = 'Starlane/Card links.md';

it('retargets a moved epic and its blocker after an ID collision and a restart', async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
  const epic = { board: source, id: 'shared' };
  const member = { board: target, id: 'shared' };
  const note = writeCrossNote({
    relations: [{ from: member, to: epic, type: 'blocks' }],
    memberships: [{ epic, member }],
  });
  await browser.executeObsidian(
    async ({ app }, source, target, path, note) => {
      await app.vault.process(app.vault.getFileByPath(source), (md) =>
        md
          .replace('D1_A_0', 'Launch ^shared')
          .replace(
            '%% kanban-starlane:settings',
            '%% kanban-starlane:epics\n```\n{\n"shared":{"color":"green","cards":[]}\n}\n```\n%%\n\n%% kanban-starlane:settings'
          )
      );
      await app.vault.process(app.vault.getFileByPath(target), (md) =>
        md.replace('D2_A_0', 'Build ^shared')
      );
      if (!app.vault.getFolderByPath('Starlane')) await app.vault.createFolder('Starlane');
      await app.vault.create(path, note);
    },
    source,
    target,
    path,
    note
  );
  const chip = async (title: string, name: string) =>
    (await card(0, title)).$('[data-chip="' + name + '"]');
  await openBoard(source);
  await expectEventually(async () => (await chip('Launch', 'blocked')).isExisting(), true);
  await expectEventually(async () => (await chip('Launch', 'epic-progress')).getText(), '0 / 1');
  await (await card(0, 'Launch')).$(cls('item-postfix-button')).click();
  const move = browser.$('.menu-item-title=Move to board: Work');
  await move.waitForDisplayed();
  await move.click();
  await waitForFile(source, (md) => !md.includes('Launch'));
  const md = await waitForFile(target, (md) => md.includes('Launch ^'));
  const id = md.match(/Launch \^([a-z0-9]+)/)[1];
  expect(id).not.toBe('shared');
  expect(md).toContain('"' + id + '":{"color":"green","cards":[]}');
  const saved = await waitForFile(path, (md) => readCrossNote(md)?.memberships[0]?.epic.id === id);
  const newEpic = { board: target, id };
  expect(readCrossNote(saved)).toMatchObject({
    relations: [{ from: member, to: newEpic, type: 'blocks' }],
    memberships: [{ epic: newEpic, member }],
  });
  await resetWorkspace();
  await browser.reloadObsidian({ plugins: ['kanban-starlane'] });
  await waitForStarlane();
  await browser.$('button=Skip tour').waitForDisplayed();
  await resetWorkspace();
  await openBoard(target);
  await expectEventually(async () => (await chip('Launch', 'blocked')).isExisting(), true);
  await (await card(0, 'Build')).$('input[type=checkbox]').click();
  await expectEventually(async () => (await chip('Launch', 'blocked')).isExisting(), false);
  await expectEventually(async () => (await chip('Launch', 'epic-progress')).getText(), '1 / 1');
  await (await card(0, 'Launch')).click({ button: 'right' });
  for (const label of ['Epic', 'Remove epic']) {
    const action = browser.$('.menu-item-title=' + label);
    await action.waitForDisplayed();
    await action.waitForStable();
    await action.click();
  }
  const demoted = await waitForFile(path, (md) => readCrossNote(md)?.memberships.length === 0);
  expect(readCrossNote(demoted).relations).toHaveLength(1);
  await (await card(0, 'Build')).$(cls('item-postfix-button')).click();
  const remove = browser.$('.menu-item-title=Delete card');
  await remove.waitForDisplayed();
  await remove.click();
  await waitForFile(target, (md) => !md.includes('Build ^shared'));
  await waitForFile(path, (md) => readCrossNote(md)?.relations.length === 0);
});
