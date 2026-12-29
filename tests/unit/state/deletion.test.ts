import { getBoardModifiers } from 'src/state/boardModifiers';
import type { KanbanView } from 'src/view/KanbanView';
import { expect, it, vi } from 'vitest';

import { readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

it('keeps history left by an external Markdown edit on the next plugin save', async () => {
  const host = await loadBoard(readFixture('boards/card-history.md'));
  const { view, stateManager: m } = host;
  const history = m.state.data.history;
  view.data = view.data.replace('- [ ] Write report ^k3f9a2\n', '');
  await m.reparseBoardFromMd();
  expect(m.state.children[0].children[0].data.titleRaw).toBe('No history yet');
  getBoardModifiers(view as unknown as KanbanView, m).deleteEntity([0, 0]);
  const reloaded = await loadBoard(host.toMarkdown());
  expect(reloaded.board.children[0].children).toEqual([]);
  expect(reloaded.board.data.history).toEqual(history);
  expect(reloaded.toMarkdown()).toBe(host.toMarkdown());
});

it('deleting a lane removes its members from epics and keeps the archive and collapse order', async () => {
  const host = await loadBoard(readFixture('boards/card-epics.md'));
  const m = host.stateManager;
  const setViewState = vi.fn();
  const mods = getBoardModifiers(
    { getViewState: () => [true, false], setViewState } as unknown as KanbanView,
    m
  );
  mods.deleteEntity([1]);
  expect(setViewState).toHaveBeenCalledOnce();
  expect(m.state.data.settings['list-collapse']).toEqual([true]);
  const reloaded = await loadBoard(host.toMarkdown());
  expect(reloaded.board.children).toHaveLength(1);
  expect(reloaded.board.data.epics.ep1mpt.cards).toEqual(['k3f9a2', 'm7p2q1', 's9p1ke']);
  expect(reloaded.board.data.archive[0].data.blockId).toBe('s9p1ke');
});
