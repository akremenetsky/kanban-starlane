import { getBoardModifiers } from 'src/state/boardModifiers';
import { describe, expect, it, vi } from 'vitest';

import { changeStatus, readBoard } from '../../../packages/core/src/board';
import { listFixtures, readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

describe('standalone adapter parity', () => {
  for (const file of listFixtures('boards'))
    it(file, async () => {
      const md = readFixture(file);
      const { board, toMarkdown } = await loadBoard(md, {
        files: { 'Some Note.md': {}, 'image.png': {} },
      });
      const parsed = readBoard(md);
      expect(parsed.cards.map((t) => [t.archived, t.mark, t.id])).toEqual(
        [...board.children.flatMap((l) => l.children), ...board.data.archive].map((t) => [
          board.data.archive.includes(t),
          t.data.checkChar,
          t.data.blockId || undefined,
        ])
      );
      expect(parsed.source).toBe(toMarkdown());
    });
  it('reloads one recorded completion through Obsidian', async () => {
    const md = readFixture('boards/card-history.md');
    const cmd = { blockId: 'k3f9a2', done: true, actor: 'hermes', operationId: 'request-1' };
    const result = changeStatus(md, cmd, () => new Date('2026-12-28T12:00:00Z'));
    const { board, toMarkdown } = await loadBoard(result);
    expect(board.children[0].children[0].data.checked).toBe(true);
    expect(board.data.history.k3f9a2.slice(-1)[0]).toMatchObject({
      type: 'checked',
      actor: 'hermes',
    });
    expect(toMarkdown()).toBe(result);
  });
});

it('moves the original card and records both events exactly once for a configured destination', async () => {
  const md = readFixture('boards/completion-rules.md');
  const cmd = { blockId: 'k3f9a2', done: true, actor: 'agent', operationId: 'complete-1' };
  const changed = changeStatus(md, cmd, () => new Date(0));
  const { board, toMarkdown } = await loadBoard(changed);
  expect(board.children[1].children[0].data.blockId).toBe(cmd.blockId);
  expect(board.data.history[cmd.blockId].map((e) => e.type)).toEqual(['moved', 'checked']);
  expect(toMarkdown()).toBe(changed);
  expect(changeStatus(changed, cmd, () => new Date(), false)).toBe(changed);
});

it('the UI and standalone adapter agree on destination, status and event times through reopening', async ({
  onTestFinished,
}) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const source = readFixture('boards/completion-rules.md');
  const { stateManager: manager, view } = await loadBoard(source);
  const mods = getBoardModifiers(
    view as unknown as Parameters<typeof getBoardModifiers>[0],
    manager
  );
  let markdown = source;
  for (const done of [true, false]) {
    const now = new Date(done ? '2026-12-28T12:00:15Z' : '2026-12-28T14:30:04Z');
    vi.setSystemTime(now);
    const path = done ? [0, 1] : [1, 0];
    mods.toggleCardDone(path, manager.state.children[path[0]].children[path[1]]);
    markdown = changeStatus(
      markdown,
      { blockId: 'k3f9a2', done, actor: 'test', operationId: String(done) },
      () => now
    );
    const { board: reloaded } = await loadBoard(markdown);
    const snapshot = (b: typeof reloaded) => ({
      lanes: b.children.map((l) => l.children.map((i) => [i.data.blockId, i.data.checkChar])),
      events: b.data.history.k3f9a2.map(({ at, type, from, to, mark }) => ({
        at: Date.parse(at),
        type,
        from,
        to,
        mark,
      })),
      epics: b.data.epics,
      archive: b.data.archive.map((i) => i.data.blockId),
    });
    const plugin = await loadBoard(view.data);
    expect(snapshot(reloaded)).toEqual(snapshot(plugin.board));
    expect(snapshot(plugin.board).events.at(-1).at).toBe(now.getTime());
  }
});
