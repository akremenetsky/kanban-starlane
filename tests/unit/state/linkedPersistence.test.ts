import { getBoardModifiers } from 'src/state/boardModifiers';
import { sendCardToLinkedBoard, transferBetweenBoards } from 'src/state/linkedMove';
import { expect, it, vi } from 'vitest';

import { board } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const target = { file: 'Target.md', lane: 'A', laneIndex: 0 };
async function pair(complete = false) {
  const start = board(
    'kanban-starlane: board',
    '## A\n\n- [ ] Keep me ^card1\n- [ ] Another',
    JSON.stringify({
      'kanban-starlane': 'board',
      'linked-lanes': { A: { sources: [{ file: target.file, lane: target.lane }] } },
    })
  );
  const end = board(
    'kanban-starlane: board',
    '## A\n\n' + (complete ? '**Complete**\n' : '') + '- [ ] Existing'
  );
  const src = await loadBoard(start, { path: 'Source.md', contents: { 'Source.md': start } });
  const dst = await loadBoard(end, { path: target.file, contents: { [target.file]: end } });
  dst.stateManager.retain();
  dst.stateManager.unregisterView(dst.stateManager.getAView());
  const expected = src.board.children[0].children[0];
  const selected = { ...target, laneId: dst.board.children[0].id };
  const send = () =>
    sendCardToLinkedBoard(src.stateManager, dst.stateManager, [0, 0], selected, expected);
  return { src, dst, send, start, end };
}

it('abandons a transfer if Tasks changes the destination while completing the incoming card', async () => {
  const { src, dst, send, start } = await pair(true);
  const manager = dst.stateManager;
  const original = manager.state.children[0].children[0];
  const tasks = vi.fn(() => {
    getBoardModifiers(manager.getAView(), manager).editItemText([0, 0], original, 'Updated');
    return '- [x] Keep me';
  });
  dst.app.plugins.enabledPlugins.add('obsidian-tasks-plugin');
  dst.app.plugins.plugins['obsidian-tasks-plugin'] = {
    apiV1: { executeToggleTaskDoneCommand: tasks },
  };
  expect(await send()).toBe(false);
  expect(tasks).toHaveBeenCalledTimes(1);
  expect(await manager.confirmSaved()).toBe(true);
  expect(dst.app.vault.contents.get(target.file)).toContain('[ ] Updated');
  expect(dst.app.vault.contents.get(target.file)).not.toContain('Keep me');
  expect(src.view.data).toBe(start);
});

it('keeps the source when the background destination refuses the write', async () => {
  const { src, dst, send, start, end } = await pair();
  vi.spyOn(dst.app.vault, 'process').mockRejectedValueOnce(new Error('Disk full'));
  expect(await send()).toBe(false);
  expect(src.view.data).toBe(start);
  expect(dst.app.vault.contents.get(target.file)).toBe(end);
});

it('keeps the source and the newer destination revision on conflict', async () => {
  const { src, dst, send, start, end } = await pair();
  const external = end.replace('Existing', 'Newer');
  dst.app.vault.contents.set(target.file, external);
  expect(await send()).toBe(false);
  expect(src.view.data).toBe(start);
  expect(dst.app.vault.contents.get(target.file)).toBe(external);
});

it('does not remove a different card if the source is reordered during the write', async () => {
  const { src, dst, send } = await pair();
  const pending = send();
  const before = src.board;
  const lane = before.children[0];
  src.stateManager.setState({
    ...before,
    children: [{ ...lane, children: [...lane.children].reverse() }],
  });
  expect(await pending).toBe(false);
  expect(src.view.data).toContain('Another');
  expect(src.view.data).toContain('Keep me');
  expect(dst.app.vault.contents.get(target.file)).toContain('Keep me ^card1');
});

it('leaves a recoverable destination copy if saving the source fails', async () => {
  const { src, dst, send, start } = await pair();
  vi.spyOn(src.app.vault, 'modify').mockRejectedValueOnce(new Error('Disk full'));
  expect(await send()).toBe(false);
  expect(src.app.vault.contents.get('Source.md')).toBe(start);
  const persisted = dst.app.vault.contents.get(target.file);
  expect(persisted).toContain('Keep me ^card1');
  const reopened = await loadBoard(persisted, { path: target.file });
  expect(reopened.board.data.history.card1.at(-1)).toMatchObject({
    type: 'moved',
    board: 'Source.md',
  });
});

it('ignores a double click while the first transfer is awaiting storage', async () => {
  const { src, dst, send } = await pair();
  const first = send();
  expect(await send()).toBe(false);
  expect(await first).toBe(true);
  expect(src.app.vault.contents.get('Source.md')).not.toContain('Keep me');
  expect(dst.app.vault.contents.get(target.file).match(/Keep me/g)).toHaveLength(1);
});

it('requires the transferred entity itself, even if another update was saved', async () => {
  const { src, dst, start } = await pair();
  const remove = vi.fn(() => src.board);
  expect(
    await transferBetweenBoards(
      src.stateManager,
      dst.stateManager,
      src.board.children[0].children[0],
      () => ({ ...dst.board }),
      remove
    )
  ).toBe(false);
  expect(remove).not.toHaveBeenCalled();
  expect(src.view.data).toBe(start);
});

it('verifies a whole lane before removing it from the original board', async () => {
  const { src, dst } = await pair();
  const lane = src.board.children[0];
  expect(
    await transferBetweenBoards(
      src.stateManager,
      dst.stateManager,
      lane,
      () => ({ ...dst.board, children: [...dst.board.children, lane] }),
      (board) => ({ ...board, children: [] })
    )
  ).toBe(true);
  expect(dst.app.vault.contents.get(target.file)).toContain('Keep me ^card1');
  expect(src.app.vault.contents.get('Source.md')).not.toContain('Keep me');
});

it('does not interrupt a move when metadata for another note refreshes during save', async () => {
  const { src, dst, send } = await pair();
  const refresh = vi.spyOn(src.stateManager, 'reparseBoardFromMd');
  const confirm = dst.stateManager.confirmSaved.bind(dst.stateManager);
  dst.stateManager.confirmSaved = async () => {
    const result = await confirm();
    src.stateManager.onFileMetadataChange();
    src.stateManager.onFileMetadataChange();
    return result;
  };
  expect(await send()).toBe(true);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(src.view.data).not.toContain('Keep me');
  expect(dst.app.vault.contents.get(target.file).match(/Keep me/g)).toHaveLength(1);
});

it('does not publish a destination copy when the source removal was refused', async () => {
  const { src, dst, start, end } = await pair();
  const lane = src.board.children[0];
  const applied = vi.fn();
  expect(
    await transferBetweenBoards(
      src.stateManager,
      dst.stateManager,
      lane,
      (board) => ({ ...board, children: [...board.children, lane] }),
      (board) => board,
      false,
      applied
    )
  ).toBe(false);
  expect(applied).not.toHaveBeenCalled();
  expect(src.view.data).toBe(start);
  expect(dst.app.vault.contents.get(target.file)).toBe(end);
});

it('keeps the source while a newer revision is loading during the destination save', async () => {
  const { src, dst, send, start } = await pair();
  let release: () => void;
  vi.spyOn(src.view, 'prerender').mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      })
  );
  const pending = send();
  const newer = start.replace('Keep me', 'External');
  const loading = src.stateManager.newBoard(src.stateManager.getAView(), newer);
  try {
    expect(await pending).toBe(false);
    expect(src.stateManager.data).toBe(newer);
    expect(src.view.data).toBe(start);
    expect(dst.app.vault.contents.get(target.file)).toContain('Keep me ^card1');
  } finally {
    release();
    await loading;
  }
});
