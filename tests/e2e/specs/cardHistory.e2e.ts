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

async function withOfflineBoard<T>(
  test: (tools: {
    run: (request: object) => { revision: string; outcome?: string };
    agent: (action: string, args: object) => { revision: string; outcome?: string };
    read: () => Promise<string>;
  }) => Promise<T>
) {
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
  const agent = (action: string, args: object) => {
    const response = JSON.parse(
      execFileSync(process.execPath, ['packages/mcp/dist/index.js', policy], {
        encoding: 'utf8',
        input:
          JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'tools/call',
            params: { name: action, arguments: { board, ...args } },
          }) + '\n',
      })
    );
    expect(response.result.isError).not.toBe(true);
    return JSON.parse(response.result.content[0].text);
  };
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
    return await test({ run, agent, read: () => readDisk(path, 'utf8') });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function openReplayedBoard(board: string, action: 'create' | 'move' | 'edit', args: object) {
  const saved = await withOfflineBoard(async ({ run, agent, read }) => {
    const { revision } = run({ action: 'list' });
    const request = { revision, ...args };
    const result = run({ action, ...request });
    expect(result.outcome).toBe('applied');
    const original = await read();
    expect(agent(action, request)).toEqual({
      changed: false,
      outcome: 'replayed',
      revision: result.revision,
    });
    expect(await read()).toBe(original);
    return original;
  });
  await browser.executeObsidian(
    async ({ app }, file, md) => {
      await app.vault.create(file, md);
    },
    board,
    saved
  );
  await openBoard(board);
  return saved;
}

describe('card history', function () {
  beforeEach(async function () {
    await resetWorkspace();
    await obsidianPage.resetVault();
  });

  afterEach(async function () {
    await browser.executeObsidian(({ app }) => app.workspace.leftSplit.expand());
  });

  it('agrees on completion, replay and reopening across CLI, MCP and Obsidian', async () => {
    const board = 'Agent.md';
    const { completed, reopened } = await withOfflineBoard(async ({ run, agent, read }) => {
      const { revision } = run({ action: 'list' });
      const edit = { action: 'complete', revision, blockId: 'k3f9a2', operationId: 'offline-1' };
      const applied = run(edit);
      expect(applied.outcome).toBe('applied');
      const completed = await read();
      const args = { revision, blockId: edit.blockId, operationId: edit.operationId };
      expect(agent('complete', args)).toEqual({
        changed: false,
        outcome: 'replayed',
        revision: applied.revision,
      });
      expect(await read()).toBe(completed);
      const undo = { revision: applied.revision, blockId: edit.blockId, operationId: 'offline-2' };
      const result = agent('reopen', undo);
      expect(result.outcome).toBe('applied');
      const reopened = await read();
      expect(run({ ...undo, action: 'reopen' })).toEqual({
        changed: false,
        outcome: 'replayed',
        revision: result.revision,
      });
      expect(run(edit).outcome).toBe('replayed');
      expect(await read()).toBe(reopened);
      return { completed, reopened };
    });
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
    // Only timestamps and tool attribution differ between a UI and MCP reopen.
    const comparable = (md: string) =>
      md
        .replace(
          /\{"at":"[^"]+","type":"unchecked"(?:,"actor":"Test secretary","operationId":"offline-2")?\}/g,
          '{"type":"unchecked"}'
        )
        .trimEnd();
    expect(reopened).toContain('"operationId":"offline-2"');
    expect(comparable(saved)).toBe(comparable(reopened));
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

  it('keeps one CLI creation through an MCP retry, desktop completion and reload', async () => {
    const title = 'Review the budget';
    const board = 'Created.md';
    const created = await openReplayedBoard(board, 'create', {
      operationId: 'create-offline',
      blockId: 'new123',
      destination: 'Todo',
      title,
    });
    await expectEventually(() => cardTitles(0), [title, 'Write report', 'No history yet']);
    await (await card(0, title)).$('input[type=checkbox]').click();
    const saved = await waitForFile(board, (md) => md.includes('[x] Review the budget ^new123'));
    expect(saved.match(/\^new123/g)).toHaveLength(1);
    expect(saved.match(/"operationId":"create-offline"/g)).toHaveLength(1);
    expect(saved).toContain(created.match(/\{[^{}]*"operationId":"create-offline"[^{}]*\}/)[0]);
    await resetWorkspace();
    await openBoard(board);
    await openHistory(0, title);
    await expectEventually(historyLines, [
      'Marked as done',
      'Created in list «Todo» · Test secretary',
    ]);
  });

  it('keeps an offline text edit separate from the next desktop edit after an MCP retry', async () => {
    const board = 'Edited.md';
    const title = 'Review report';
    const edited = await openReplayedBoard(board, 'edit', {
      operationId: 'edit-offline',
      blockId: 'k3f9a2',
      expectedTitle: 'Write report',
      title,
    });
    await expectEventually(() => cardTitles(0), [title, 'No history yet']);
    expect(await readFile(board)).toBe(edited);
    await (await card(0, title)).$(cls('item-title')).doubleClick();
    const input = await browser.$(cls('item-input') + ' .cm-content');
    await browser.waitUntil(() => input.isFocused());
    await browser.keys('Home');
    await browser.keys('Today: ');
    await browser.keys('Enter');
    const saved = await waitForFile(board, (md) => md.includes('[ ] Today: Review report ^k3f9a2'));
    expect(saved.match(/"operationId":"edit-offline"/g)).toHaveLength(1);
    expect(saved).toContain(edited.match(/\{[^{}]*"operationId":"edit-offline"[^{}]*\}/)[0]);
    await resetWorkspace();
    await openBoard(board);
    await expectEventually(() => cardTitles(0), ['Today: Review report', 'No history yet']);
    await openHistory(0, 'Today: Review report');
    await expectEventually(historyLines, [
      'Edited',
      'Edited · Test secretary',
      'Edited',
      'Created in list «Todo»',
    ]);
    expect(await readFile(board)).toBe(saved);
  });

  it('opens a CLI move replayed through MCP and keeps its attribution after a desktop edit', async () => {
    const board = 'Moved.md';
    await openReplayedBoard(board, 'move', {
      operationId: 'move-offline',
      blockId: 'k3f9a2',
      destination: 'Doing',
    });
    await expectEventually(() => cardTitles(0), ['No history yet']);
    await expectEventually(() => cardTitles(1), ['Write report']);
    await (await card(1, 'Write report')).$('input[type=checkbox]').click();
    const saved = await waitForFile(board, (md) => md.includes('[x] Write report ^k3f9a2'));
    expect(saved.match(/"operationId":"move-offline"/g)).toHaveLength(1);
    await resetWorkspace();
    await openBoard(board);
    await openHistory(1, 'Write report');
    expect((await historyLines()).slice(0, 2)).toEqual([
      'Marked as done',
      'Moved: «Todo» → «Doing» · Test secretary',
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

  it('records the first event for a card named by a literal constructor block ID', async () => {
    const path = 'Boards/Basic.md';
    await browser.executeObsidian(async ({ app }, path) => {
      await app.vault.process(app.vault.getFileByPath(path), (md) =>
        md.replace('First card', 'First card ^constructor')
      );
    }, path);
    await openBoard(path);
    await (await card(0, 'Second card #tag')).$('input[type=checkbox]').click();
    await waitForFile(path, (md) => md.includes('[x] Second card'));
    await openHistory(0, 'First card');
    await browser.$(cls('card-history-empty')).waitForDisplayed();
    await browser.keys('Escape');
    await browser.$(cls('card-history-modal')).waitForExist({ reverse: true });
    await (await card(0, 'First card')).$('input[type=checkbox]').click();
    const saved = await waitForFile(path, (md) => md.includes('[x] First card ^constructor'));
    expect(saved).toContain('"constructor":[');
    await resetWorkspace();
    await openBoard(path);
    await openHistory(0, 'First card');
    await expectEventually(historyLines, ['Marked as done']);
    expect(await readFile(path)).toBe(saved);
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
});
