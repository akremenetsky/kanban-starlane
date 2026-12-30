import type { Entity } from 'src/dnd/types';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';
import { getLinkedDropFilter, handleLinkedDrop } from 'src/view/linkedDrop';
import { expect, it } from 'vitest';

import { board } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

async function startDrag() {
  const settings = (lane: string) =>
    JSON.stringify({
      'kanban-starlane': 'board',
      'linked-lanes': {
        A: { sources: [{ file: 'Owner.md', lane: 'A' }] },
        B: { sources: [{ file: 'Owner.md', lane }] },
      },
    });
  const overview = (lane: string) =>
    board('kanban-starlane: board', '## A\n\n## B', settings(lane));
  const home = await loadBoard(overview('B'), { path: 'Home.md' });
  const file = (cards: string) =>
    board('kanban-starlane: board', '## A\n\n' + cards + '\n\n## B\n\n## C');
  const owner = await loadBoard(file('- [ ] Selected\n- [ ] Neighbor'), { path: 'Owner.md' });
  const plugin = {
    getKanbanView: () => home.view,
    stateManagers: new Map([
      [home.view.file, home.stateManager],
      [owner.view.file, owner.stateManager],
    ]),
    app: { vault: { getAbstractFileByPath: () => owner.view.file } },
  } as unknown as KanbanPlugin;
  const item = owner.board.children[0].children[0];
  const drag = {
    scopeId: 'board',
    getPath: () => [0, 0],
    getData: () => ({ ...item, win: window }),
  } as unknown as Entity;
  const drop = {
    scopeId: 'board',
    getPath: () => [1, 0],
    getData: () => ({ ...home.board.children[1], win: window }),
  } as unknown as Entity;
  const allowed = getLinkedDropFilter(plugin, drag);
  expect(allowed?.(drop)).toBe(true);
  return {
    home,
    owner,
    release: () => handleLinkedDrop(plugin, drag, drop, drop.getPath()),
    remove: () =>
      owner.stateManager.setState(owner.stateManager.getParsedBoard(file('- [ ] Neighbor')), false),
    redirect: () =>
      home.stateManager.setState(home.stateManager.getParsedBoard(overview('C')), false),
  };
}

it.each(['remove', 'redirect'] as const)('refuses a stale linked drag after %s', async (change) => {
  const drag = await startDrag();
  drag[change]();
  const home = drag.home.board;
  const owner = drag.owner.board;
  expect(drag.release()).toBe('handled');
  expect(drag.home.board).toBe(home);
  expect(drag.owner.board).toBe(owner);
});

it('handles one gesture once even if another card takes the slot', async () => {
  const drag = await startDrag();
  expect(drag.release()).toBe('handled');
  const { board } = drag.owner;
  expect(board.children[1].children[0].data.titleRaw).toBe('Selected');
  expect(drag.release()).toBe('handled');
  expect(drag.owner.board).toBe(board);
});
