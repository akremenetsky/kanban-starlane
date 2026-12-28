import { browser, expect } from '@wdio/globals';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile as readDisk, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  card,
  cardTitles,
  cls,
  dragCard,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

async function openHistory(laneIndex: number, title: string) {
  await (await card(laneIndex, title)).$(cls('item-postfix-button')).click();
  const item = await browser.$('.menu-item-title=History');
  await item.waitForDisplayed();
  await item.click();
  await browser.$(cls('card-history-modal')).waitForDisplayed();
}

async function historyLines(): Promise<string[]> {
  return browser.$$(cls('card-history-text')).map((el) => el.getText());
}

describe('card history', function () {
  beforeEach(async function () {
    await resetWorkspace();
    await obsidianPage.resetVault();
  });

  afterEach(async function () {
    await browser.executeObsidian(({ app }) => app.workspace.leftSplit.expand());
  });

  it('keeps a single attributed CLI completion after replay and a UI reopen', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'starlane-offline-'));
    const board = 'Agent.md';
    const path = join(dir, board);
    const policy = join(dir, 'policy.json');
    const source = (await readDisk('tests/fixtures/boards/card-history.md', 'utf8')).replace(
      '"kanban-starlane":"board"',
      '"kanban-starlane":"board","show-checkboxes":true'
    );
    const run = (request: object) =>
      JSON.parse(
        execFileSync(
          process.execPath,
          ['packages/cli/dist/index.js', policy, JSON.stringify({ board, ...request })],
          { encoding: 'utf8' }
        )
      );
    let completed: string;
    try {
      await writeFile(path, source);
      await writeFile(
        policy,
        JSON.stringify({
          vault: dir,
          boards: [board],
          actor: 'Test secretary',
          profile: 'autonomous',
        })
      );
      const { revision } = run({ action: 'list' });
      const edit = { action: 'complete', revision, blockId: 'k3f9a2', operationId: 'offline-1' };
      expect(run(edit).changed).toBe(true);
      completed = await readDisk(path, 'utf8');
      expect(run(edit).changed).toBe(false);
      expect(await readDisk(path, 'utf8')).toBe(completed);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
    // Only the persisted result crosses into the running Obsidian test vault.
    await browser.executeObsidian(
      async ({ app }, path, md) => {
        await app.vault.create(path, md);
      },
      board,
      completed
    );
    await openBoard(board);
    await expectEventually(() => cardTitles(0), ['Write report', 'No history yet']);
    await openHistory(0, 'Write report');
    expect((await historyLines())[0]).toBe('Marked as done · Test secretary');
    await browser.keys('Escape');
    await browser.$(cls('card-history-modal')).waitForExist({ reverse: true });
    await (await card(0, 'Write report')).$('input[type=checkbox]').click();
    const saved = await waitForFile(board, (md) => md.includes('"type":"unchecked"'));
    expect(saved).toContain('[ ] Write report ^k3f9a2');
    expect(saved.match(/"operationId":"offline-1"/g)).toHaveLength(1);
    expect(saved).toContain(completed.match(/\{[^{}]*"operationId":"offline-1"[^{}]*\}/)[0]);
    await resetWorkspace();
    await openBoard(board);
    await openHistory(0, 'Write report');
    expect((await historyLines()).slice(0, 2)).toEqual([
      'Marked as not done',
      'Marked as done · Test secretary',
    ]);
  });

  it('records a checked card and shows it in the card menu', async function () {
    await openBoard('Boards/Basic.md');
    await expectEventually(() => cardTitles(0), ['First card', 'Second card #tag']);

    await (await card(0, 'First card')).$('input[type=checkbox]').click();

    const md = await waitForFile('Boards/Basic.md', (md) =>
      md.includes('%% kanban-starlane:history')
    );
    expect(md).toMatch(/- \[x\] First card \^[a-z0-9]{6}\n/);
    expect(md).toContain('"type":"checked","mark":"x"');

    await openHistory(0, 'First card');
    await expectEventually(historyLines, ['Marked as done']);
    expect(await browser.$(cls('card-history-summary')).getText()).toBe(
      'List «Todo» since an unknown time'
    );
  });

  it('shows that a card has no history yet', async function () {
    await openBoard('Boards/Basic.md');
    await expectEventually(async () => (await cardTitles(0)).length, 2);

    await openHistory(0, 'First card');

    expect(await browser.$(cls('card-history-empty')).isDisplayed()).toBe(true);
    expect(await readFile('Boards/Basic.md')).not.toContain('kanban-starlane:history');
  });

  it('records changes of a linked card in its own board', async function () {
    await openBoard('Boards/Linked.md');
    await expectEventually(async () => (await cardTitles(0)).length, 4);

    await (await card(0, 'D2_A_1')).$('input[type=checkbox]').click();

    const work = await waitForFile('Boards/Work.md', (md) =>
      md.includes('%% kanban-starlane:history')
    );
    expect(work).toMatch(/- \[x\] D2_A_1 \^[a-z0-9]{6}\n/);
    expect(work).toContain('"type":"checked","mark":"x"');
    expect(await readFile('Boards/Linked.md')).not.toContain('kanban-starlane:history');

    await openHistory(0, 'D2_A_1');
    await expectEventually(historyLines, ['Marked as done']);
  });

  it('takes the history along when a card is dragged to another board', async function () {
    await openBoard('Boards/Basic.md');
    await expectEventually(async () => (await cardTitles(0)).length, 2);
    await (await card(0, 'First card')).$('input[type=checkbox]').click();
    await waitForFile('Boards/Basic.md', (md) => md.includes('"type":"checked"'));

    // Two boards side by side need room: keep the first lane of each pane on screen.
    await browser.executeObsidian(async ({ app }) => {
      app.workspace.leftSplit.collapse();
      await app.workspace.getLeaf('split').openFile(app.vault.getFileByPath('Boards/Work.md'));
    });
    // Lanes of both views: Basic Todo, Doing, Done, then Work A, B, C.
    await expectEventually(() => cardTitles(3), ['D2_A_0', 'D2_A_1']);

    await browser.executeObsidian(({ app }) => {
      const view = app.workspace
        .getLeavesOfType('kanban-starlane')
        .map((leaf) => leaf.view as any)
        .find((v) => v.file.path === 'Boards/Work.md');
      const save = view.save;
      let gate: Promise<void>;
      view.save = async function (clear?: boolean) {
        gate ??= new Promise<void>((resolve) => {
          view.resumeTransfer = resolve;
        });
        await gate;
        view.save = save;
        return save.call(view, clear);
      };
    });
    await dragCard(await card(0, 'First card'), await card(3, 'D2_A_0'), 'above');
    await browser.waitUntil(() =>
      browser.executeObsidian(({ app }) =>
        app.workspace
          .getLeavesOfType('kanban-starlane')
          .some((leaf) => Boolean((leaf.view as any).resumeTransfer))
      )
    );
    const kept = await browser.executeObsidian(({ app }) => {
      const views = app.workspace
        .getLeavesOfType('kanban-starlane')
        .map((leaf) => leaf.view as any);
      const source = views.find((v) => v.file.path === 'Boards/Basic.md');
      const destination = views.find((v) => v.file.path === 'Boards/Work.md');
      const kept = source.getViewData().includes('First card');
      destination.resumeTransfer();
      delete destination.resumeTransfer;
      return kept;
    });
    expect(kept).toBe(true);

    const work = await waitForFile('Boards/Work.md', (md) =>
      md.includes('"board":"Boards/Basic.md"')
    );
    expect(work).toMatch(/## A\n\n- \[x\] First card \^[a-z0-9]{6}\n- \[ \] D2_A_0\n/);
    expect(work).toContain('"type":"checked","mark":"x"},{');
    expect(work).toContain('"type":"moved","board":"Boards/Basic.md","from":"Todo","to":"A"');
    await waitForFile(
      'Boards/Basic.md',
      (md) => !md.includes('First card') && !md.includes('kanban-starlane:history')
    );
  });
});
