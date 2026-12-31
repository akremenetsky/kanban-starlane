import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  card,
  cardTitles,
  cls,
  dragCardUntil,
  expectEventually,
  lane,
  laneTitles,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

const source = 'Boards/Basic.md';
const destination = 'Boards/Work.md';

beforeEach(async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
});

async function dragTodo(from: string, to: string, settled: () => Promise<boolean>) {
  await browser.executeObsidian(
    async ({ app }, source, destination, from, to) => {
      await app.vault.modify(app.vault.getFileByPath(source), from);
      await app.vault.modify(app.vault.getFileByPath(destination), to);
      app.workspace.leftSplit.collapse();
    },
    source,
    destination,
    from,
    to
  );
  await openBoard(source);
  await expectEventually(() => cardTitles(0), ['First card', 'Second card #tag']);
  await browser.executeObsidian(async ({ app }, path) => {
    await app.workspace.getLeaf('split').openFile(app.vault.getFileByPath(path));
  }, destination);
  await expectEventually(() => cardTitles(3), ['D2_A_0', 'D2_A_1']);
  await dragCardUntil(
    async () => {
      const grip = lane(0).$(cls('lane-grip'));
      await grip.$('svg').waitForDisplayed();
      return grip;
    },
    async () => lane(3).$(cls('lane-header-wrapper')),
    'above',
    settled
  );
}

async function moveTodo(from: string, to: string) {
  await dragTodo(from, to, async () => (await readFile(destination)).includes('## Todo'));
  await waitForFile(source, (md) => !md.includes('## Todo'));
  await resetWorkspace();
  return readFile(destination);
}

it('separates duplicate IDs in a list transferred with destination history off', async () => {
  const from = (await readFile(source))
    .replace('First card', 'First card ^twins')
    .replace('Second card #tag', 'Second card #tag ^twins');
  const to = (await readFile(destination)).replace(
    '"show-checkboxes":true',
    '"show-checkboxes":true,"card-history":false'
  );
  const saved = await moveTodo(from, to);
  expect(saved).toMatch(/First card \^twins\n- \[ \] Second card #tag \^[a-z0-9]{6}\n/);
  expect(saved).not.toContain('kanban-starlane:history');
});

const start = '{"at":"2020-01-01T10:00:00Z","type":"timer-start"}';

async function sourceWithTimer() {
  return (await readFile(source))
    .replace('First card', 'First card ^shared')
    .replace(
      '%% kanban-starlane:settings',
      `%% kanban-starlane:history\n\`\`\`\n{\n"shared":[${start}]\n}\n\`\`\`\n%%\n\n%% kanban-starlane:settings`
    );
}

it('blocks a list transfer when two cards share the same history', async () => {
  const from = (await sourceWithTimer()).replace('Second card #tag', 'Second card #tag ^shared');
  const to = await readFile(destination);
  const warning =
    'Cannot move cards with shared history. Fix duplicate block IDs on the source board first.';
  await dragTodo(from, to, () => browser.$('.notice*=' + warning).isDisplayed());
  await resetWorkspace();
  expect(await readFile(source)).toBe(from);
  expect(await readFile(destination)).toBe(to);
});

it('keeps a running timer with its list when the receiving board already uses its ID', async () => {
  const from = await sourceWithTimer();
  const to = (await readFile(destination)).replace('D2_A_0', 'D2_A_0 ^shared');
  const saved = await moveTodo(from, to);
  const id = /First card \^([a-z0-9]{6})\n/.exec(saved)?.[1];
  expect(id).toBeTruthy();
  expect(id).not.toBe('shared');
  expect(saved).toContain('D2_A_0 ^shared');
  expect(saved).toContain(`"${id}":[${start},{`);
  expect(
    saved.match(/"type":"moved","board":"Boards\/Basic.md","from":"Todo","to":"Todo"/g)
  ).toHaveLength(2);
  expect(await readFile(source)).not.toContain('timer-start');
  await openBoard(destination);
  await expectEventually(async () => (await laneTitles()).includes('Todo'), true);
  const index = (await laneTitles()).indexOf('Todo');
  const timer = (await card(index, 'First card')).$('[data-chip="timer"]');
  await timer.waitForDisplayed();
  expect(await timer.getAttribute('aria-label')).toBe('Stop timer');
  await timer.click();
  const stopped = await waitForFile(destination, (md) => md.includes('timer-stop'));
  expect(stopped).not.toContain('"shared":');
});
