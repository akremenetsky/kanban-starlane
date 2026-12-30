import { setItemSize } from 'src/components/Item/cardActions';
import { getBoardModifiers } from 'src/state/boardModifiers';
import type { KanbanView } from 'src/view/KanbanView';
import { expect, it, vi } from 'vitest';

import { board, readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

async function open(source = readFixture('boards/card-epics.md')) {
  const host = await loadBoard(source);
  const manager = host.stateManager;
  const mods = getBoardModifiers(host.view as unknown as KanbanView, manager);
  const save = vi.spyOn(host.view, 'requestSaveToDisk');
  return { host, manager, mods, save };
}

it('distinguishes a draft already saved by another view from a conflicting edit', async () => {
  const { host, mods, save } = await open();
  const path = [0, 1];
  const original = host.board.children[0].children[1];
  expect(mods.editItemText(path, original, original.data.titleRaw)).toBe('unchanged');
  expect(mods.editItemText(path, original, 'Revised')).toBe('applied');
  const latest = host.board;
  expect(mods.editItemText(path, original, 'Revised')).toBe('unchanged');
  expect(mods.editItemText(path, original, 'My draft')).toBe('conflict');
  expect(mods.editItemText(path, original, original.data.titleRaw)).toBe('conflict');
  expect(mods.editItemText(path, { ...original, id: 'other' }, 'Revised')).toBe('conflict');
  const other = { ...original, data: { ...original.data, blockId: 'other' } };
  expect(mods.editItemText(path, other, 'Revised')).toBe('conflict');
  expect(mods.editItemText([0, 1, 0], original, 'Revised')).toBe('conflict');
  expect(mods.editItemText([0, 99], original, 'Revised')).toBe('conflict');
  expect(host.board).toBe(latest);
  expect(save).toHaveBeenCalledTimes(1);
});

it('reports parser identity or status changes as conflicts and normalized edits as unchanged', async () => {
  const { host, manager, mods, save } = await open();
  const item = host.board.children[0].children[1];
  const parse = vi.spyOn(manager, 'updateItemContent');
  for (const parsed of [
    { ...item, id: 'other' },
    { ...item, data: { ...item.data, blockId: 'other' } },
    { ...item, data: { ...item.data, checkChar: 'x' } },
  ]) {
    parse.mockReturnValueOnce(parsed);
    expect(mods.editItemText([0, 1], item, 'My draft')).toBe('conflict');
  }
  parse.mockReturnValueOnce(item);
  expect(mods.editItemText([0, 1], item, item.data.titleRaw + ' ')).toBe('unchanged');
  expect(mods.editItemText([0, 1], item, (live) => live.data.titleRaw)).toBe('unchanged');
  expect(save).not.toHaveBeenCalled();
});

it('ignores delayed size and epic menu actions after a move or newer title', async () => {
  const { host, manager, mods, save } = await open();
  const item = host.board.children[0].children[1];
  const path = [0, 1];
  const stale = () => {
    save.mockClear();
    const before = host.board;
    setItemSize(manager, mods, item, path, 'XL');
    mods.markEpic(path, item);
    expect(host.board).toBe(before);
    expect(save).not.toHaveBeenCalled();
  };
  setItemSize(manager, mods, item, path, 'L');
  stale();
  mods.moveItemToTop(path, host.board.children[0].children[1]);
  stale();
  expect(host.toMarkdown()).toContain('Parse CSV #size/L ^k3f9a2');
  expect(host.toMarkdown()).toContain('Importer ^ep1mpt');
});

it('keeps a newer checkbox, first timer ID and running interval during a text edit', async () => {
  const { host, manager, mods } = await open(
    board('kanban-starlane: board', '## Todo\n\n- [ ] Report')
  );
  const item = host.board.children[0].children[0];
  mods.setTimer(item, true);
  const id = host.board.children[0].children[0].data.blockId;
  mods.toggleCardDone([0, 0], item);
  setItemSize(manager, mods, item, [0, 0], 'S');
  const reloaded = await loadBoard(host.toMarkdown());
  expect(reloaded.toMarkdown()).toContain('[x] Report #size/S ^' + id);
  expect(reloaded.board.data.history[id].map((event) => event.type)).toEqual([
    'timer-start',
    'checked',
    'edited',
  ]);
});

it('does not write an old revision while a replacement board is being rendered', async () => {
  const { host, manager, mods, save } = await open();
  const original = host.board.children[0].children[1];
  const newer = host.toMarkdown().replace('Parse CSV', 'External edit');
  const loading = manager.newBoard(host.view as unknown as KanbanView, newer);
  expect(mods.editItemText([0, 1], original, 'My draft')).toBe('conflict');
  setItemSize(manager, mods, original, [0, 1], 'XL');
  expect(mods.ensureCardId(host.board.children[0].children[3])).toBeUndefined();
  await loading;
  expect(save).not.toHaveBeenCalled();
  expect(manager.data).toBe(newer);
  expect(host.toMarkdown()).toBe(newer);
});

it('keeps a reentrant change made during host parsing', async () => {
  const { host, manager, mods, save } = await open();
  const item = host.board.children[0].children[1];
  const parse = manager.updateItemContent.bind(manager);
  vi.spyOn(manager, 'updateItemContent').mockImplementationOnce((live, text) => {
    mods.setTimer(live, true);
    return parse(live, text);
  });
  expect(mods.editItemText([0, 1], item, 'Parse CSV #size/XL')).toBe('conflict');
  expect(save).toHaveBeenCalledTimes(1);
  expect(host.toMarkdown()).toContain('Parse CSV #size/M ^k3f9a2');
  expect(host.board.data.history.k3f9a2.map((e) => e.type)).toEqual(['timer-start']);
});

it('does not let the earlier prerender replace the latest loaded revision', async () => {
  const { host, manager } = await open();
  const view = host.view as unknown as KanbanView;
  const earlier = manager.data.replace('Parse CSV', 'Earlier');
  const latest = manager.data.replace('Parse CSV', 'Latest');
  let release: () => void;
  vi.spyOn(host.view, 'prerender').mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      })
  );
  const pending = manager.newBoard(view, earlier);
  await manager.newBoard(view, latest);
  expect(manager.loadingBoard).toBe(false);
  release();
  await pending;
  expect(host.toMarkdown()).toBe(latest);
  expect(manager.data).toBe(latest);
});

it('reserves orphaned relation IDs when pasting the first block ID with history disabled', async () => {
  const source = readFixture('boards/card-relations.md')
    .replace(' ^k3f9a2', '')
    .replace('"kanban-starlane":"board"', '"kanban-starlane":"board","card-history":false');
  const { host, mods } = await open(source);
  const before = host.board.data.relations;
  const item = host.board.children[0].children[2];
  mods.editItemText([0, 2], item, 'Revision ^k3f9a2');
  const reloaded = await loadBoard(host.toMarkdown());
  const edited = reloaded.board.children[0].children[2];
  expect(edited.data.titleRaw).toBe('Revision');
  expect(edited.data.blockId).toBeTruthy();
  expect(edited.data.blockId).not.toBe('k3f9a2');
  expect(reloaded.board.data.relations).toEqual(before);
  expect(reloaded.board.data.history).toBeUndefined();
});

it('parses a multiline edit using the current custom Tasks mark and refuses stale nested callbacks', async () => {
  const { host, mods, save } = await open(
    board('kanban-starlane: board', '## Todo\n\n- [/] Report ^report\n    - [ ] Sample')
  );
  const item = host.board.children[0].children[0];
  const nested = vi.fn(() => 'Revised\n- [x] Sample');
  expect(mods.editItemText([0, 0], item, nested)).toBe('applied');
  expect(mods.editItemText([0, 0], item, nested)).toBe('conflict');
  expect(nested).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledTimes(1);
  const reloaded = await loadBoard(host.toMarkdown());
  expect(reloaded.board.children[0].children[0].data).toMatchObject({
    titleRaw: 'Revised\n- [x] Sample',
    blockId: 'report',
    checkChar: '/',
  });
  expect(reloaded.board.data.history.report.map((e) => e.type)).toEqual(['edited']);
});

it.each(['moveItemToTop', 'moveItemToBottom'] as const)(
  '%s skips a stale or repeated action without saving the next card',
  async (command) => {
    const { host, mods, save } = await open(
      board('kanban-starlane: board', '## Todo\n\n- [ ] First\n- [ ] Selected\n- [ ] Last')
    );
    const selected = host.board.children[0].children[1];
    const click = () => mods[command]([0, 1], selected);
    click();
    expect(save).toHaveBeenCalledTimes(1);
    const moved = host.board;
    const index = command === 'moveItemToTop' ? 0 : 2;
    expect(moved.children[0].children[index]).toBe(selected);
    click();
    mods[command]([0, index], selected);
    expect(host.board).toBe(moved);
    expect(save).toHaveBeenCalledTimes(1);
  }
);
