import { getBoardModifiers } from 'src/state/boardModifiers';
import { insertExternalCards } from 'src/state/externalDrop';
import type { KanbanView } from 'src/view/KanbanView';
import { expect, it, vi } from 'vitest';

import { board, readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const end = { type: 'placeholder', id: 'slot', accepts: ['item'] };
const noLinks = (): undefined => undefined;

it('reserves active, archived, dangling and batch IDs when history is disabled', async () => {
  const md = readFixture('boards/card-relations.md').replace(' ^k3f9a2', '');
  const host = await loadBoard(md, { globalSettings: { 'card-history': false } });
  const before = host.board;
  const save = vi.spyOn(host.view, 'requestSaveToDisk');
  expect(
    insertExternalCards(
      host.stateManager,
      [0, 0],
      before.children[0].children[0],
      ['A ^m7p2q1', 'B ^s9p1ke', 'C ^k3f9a2', 'D ^free1', 'E ^free1', '[[Note]]'],
      noLinks
    )
  ).toBe(true);
  expect(save).toHaveBeenCalledTimes(1);
  const saved = await loadBoard(host.view.data);
  const ids = saved.board.children[0].children.slice(0, 6).map((i) => i.data.blockId);
  expect(ids[3]).toBe('free1');
  expect(ids[5]).toBeUndefined();
  expect(ids.slice(0, 5).every(Boolean)).toBe(true);
  expect(new Set([...ids.slice(0, 5), 'm7p2q1', 's9p1ke', 'k3f9a2']).size).toBe(8);
  expect(saved.board.data.relations).toEqual(before.data.relations);
  expect(saved.board.data.history).toBeUndefined();
});

it.each(['append', 'prepend', 'prepend-compact'] as const)(
  'inserts into a collapsed lane according to %s without adding a top-level card',
  async (method) => {
    const host = await loadBoard(board('kanban-starlane: board', '## Work\n\n- [ ] Existing'), {
      globalSettings: { 'new-card-insertion-method': method },
    });
    const area = { ...host.board.children[0], accepts: ['item'], acceptsSort: ['lane'] };
    expect(
      insertExternalCards(host.stateManager, [0], { ...area, id: 'stale' }, ['Bad'], noLinks)
    ).toBe(false);
    expect(insertExternalCards(host.stateManager, [0], area, ['New'], noLinks)).toBe(true);
    expect(host.board.children).toHaveLength(1);
    expect(host.board.children[0].children.map((item) => item.data.titleRaw)).toEqual(
      method === 'append' ? ['Existing', 'New'] : ['New', 'Existing']
    );
  }
);

it('resolves a mixed slot among own cards without modifying its linked source', async () => {
  const settings = {
    'linked-lanes': {
      A: { sources: [{ file: 'Other.md', lane: 'X' }], order: ['Other.md#^ref', 'self', 'self'] },
    },
  };
  const host = await loadBoard(
    board('kanban-starlane: board', '## A\n\n- [ ] One\n- [ ] Two', JSON.stringify(settings))
  );
  const linked = await loadBoard(board('kanban-starlane: board', '## X\n\n- [ ] Linked ^ref'));
  const target = host.board.children[0].children[1];
  expect(
    insertExternalCards(host.stateManager, [0, 2], target, ['Between'], () => linked.board)
  ).toBe(true);
  expect(host.board.children[0].children.map((i) => i.data.titleRaw)).toEqual([
    'One',
    'Between',
    'Two',
  ]);
  expect(linked.board.children[0].children).toHaveLength(1);
});

it('ignores stale anchors, invalid slots, empty transfers and a loading revision', async () => {
  const md = readFixture('boards/card-history.md');
  const { stateManager: m, view, board: b } = await loadBoard(md);
  const save = vi.spyOn(view, 'requestSaveToDisk');
  const item = b.children[0].children[0];
  expect(insertExternalCards(m, [0, 1], item, ['Bad'], noLinks)).toBe(false);
  expect(insertExternalCards(m, [0, 0], end, ['Bad'], noLinks)).toBe(false);
  expect(insertExternalCards(m, [0, 3], end, ['Bad'], noLinks)).toBe(false);
  expect(insertExternalCards(m, [0, 0], item, [' '], noLinks)).toBe(false);
  const pending = m.newBoard(
    view as unknown as KanbanView,
    md.replace('Write report', 'External edit')
  );
  expect(insertExternalCards(m, [0, 0], item, ['Bad'], noLinks)).toBe(false);
  await pending;
  expect(save).not.toHaveBeenCalled();
  expect(view.data).not.toContain('Bad');
});

async function completing() {
  const toggle = vi.fn((line: string) => line.replace('[ ]', '[x]'));
  const host = await loadBoard(
    board('kanban-starlane: board', '## Done\n\n**Complete**\n- [x] Existing ^old1'),
    {
      plugins: { 'obsidian-tasks-plugin': { apiV1: { executeToggleTaskDoneCommand: toggle } } },
    }
  );
  const save = vi.spyOn(host.view, 'requestSaveToDisk');
  const drop = (...titles: string[]) =>
    insertExternalCards(host.stateManager, [0, 1], end, titles, noLinks);
  return { host, toggle, save, drop };
}

it('keeps only the completed occurrence and its own incoming ID', async () => {
  const { host, toggle, save, drop } = await completing();
  toggle.mockReturnValueOnce('- [ ] Next\n- [x] Today ✅ 2030-01-15');
  expect(drop('Today ^daily1')).toBe(true);
  expect(save).toHaveBeenCalledTimes(1);
  expect(host.view.data).toContain('- [x] Today ✅ 2030-01-15 ^daily1');
  expect(host.view.data).not.toContain('Next');
  expect(host.board.data.history.daily1).toEqual([
    expect.objectContaining({ type: 'created', lane: 'Done' }),
  ]);
});

it('rejects a malformed Tasks result without saving a partial batch', async () => {
  const { host, toggle, save, drop } = await completing();
  toggle.mockReturnValueOnce('- [x] Good').mockReturnValueOnce('- [ ] Next\ninvalid');
  const before = host.board;
  expect(drop('Good', 'Bad')).toBe(false);
  expect(host.board).toBe(before);
  expect(save).not.toHaveBeenCalled();
});

it('stops processing once Tasks edits the destination board', async () => {
  const { host, toggle, save, drop } = await completing();
  toggle.mockImplementationOnce(() => {
    const item = host.board.children[0].children[0];
    getBoardModifiers(undefined, host.stateManager).editItemText([0, 0], item, 'Edited');
    return '- [x] First';
  });
  expect(drop('First', 'Second')).toBe(false);
  expect(toggle).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledTimes(1);
  expect(host.view.data).toContain('Edited ^old1');
  expect(host.view.data).not.toContain('First');
});
