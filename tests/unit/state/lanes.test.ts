import { Lane, LaneTemplate } from 'src/model/types';
import { getBoardModifiers } from 'src/state/boardModifiers';
import type { KanbanView } from 'src/view/KanbanView';
import { expect, it, vi } from 'vitest';

import { board } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const source = board('kanban-starlane: board', '## First\n\n- [ ] B\n- [ ] A\n\n\n## Second');
const lane = (title: string): Lane => ({
  ...LaneTemplate,
  id: title,
  data: { title },
  children: [],
});

async function setup() {
  const host = await loadBoard(source);
  const manager = host.stateManager;
  let collapse = [true, false];
  const setViewState = vi.fn(
    (_key: string, _value: undefined, apply: (values: boolean[]) => boolean[]) => {
      collapse = apply(collapse);
    }
  );
  const view = Object.assign(host.view, {
    getViewState: () => collapse,
    setViewState,
  }) as unknown as KanbanView;
  const mods = getBoardModifiers(view, manager);
  const save = vi.spyOn(host.view, 'requestSaveToDisk');
  const renamed = (manager.onLaneRenamed = vi.fn());
  return { host, manager, mods, view, save, setViewState, renamed };
}

it('preserves collapse positions and saves the new lists in order', async () => {
  const { host, mods, view, save, setViewState } = await setup();
  const [first] = host.board.children;
  expect(mods.addLane(lane('Last'))).toBe(true);
  mods.insertLane([0], first, 'after', lane('After'));
  mods.insertLane([0], first, 'before', lane('Before'));
  expect(view.getViewState('list-collapse')).toEqual([false, true, false, false, false]);
  expect(setViewState).toHaveBeenCalledTimes(3);
  expect(save).toHaveBeenCalledTimes(3);
  const saved = await loadBoard(view.data);
  expect(saved.board.children.map((l) => l.data.title)).toEqual([
    'Before',
    'First',
    'After',
    'Second',
    'Last',
  ]);
  expect(saved.board.data.settings['list-collapse']).toEqual([false, true, false, false, false]);
  expect(saved.toMarkdown()).toBe(view.data);
});

it('rejects stale list positions and operations during reload before any view or file change', async () => {
  const { host, manager, mods, view, save, renamed, setViewState } = await setup();
  const [first, second] = host.board.children;
  const stale = () => {
    expect(mods.updateLane([0], first, { title: 'Wrong' })).toBe(false);
    mods.insertLane([0], first, 'before', lane('Wrong'));
    mods.sortLane([0], first, () => {
      throw Error('Unexpected sort');
    });
  };
  manager.setState({ ...host.board, children: [second, first] }, false);
  stale();
  manager.setState({ ...host.board, children: [first, second] }, false);
  const loading = manager.newBoard(view, source.replace('First', 'Changed'));
  stale();
  expect(mods.addLane(lane('Wrong'))).toBe(false);
  await loading;
  expect(host.board.children[0].data.title).toBe('Changed');
  expect(save).not.toHaveBeenCalled();
  expect(renamed).not.toHaveBeenCalled();
  expect(setViewState).not.toHaveBeenCalled();
});

it('sorts the current cards and skips saves for a direction-only change or an interrupted sort', async () => {
  const { host, mods, save } = await setup();
  const [first] = host.board.children;
  mods.appendItems([0, 2], [host.stateManager.getNewItem('C', ' ')]);
  save.mockClear();
  mods.sortLane([0], first, (live) => ({ children: live.children.slice(), sorted: 'desc' }));
  expect(host.board.children[0].data.sorted).toBe('desc');
  expect(save).not.toHaveBeenCalled();
  mods.sortLane([0], first, (live) => ({
    children: live.children.slice().reverse(),
    sorted: 'asc',
  }));
  expect(save).toHaveBeenCalledTimes(1);
  mods.sortLane([0], first, (live) => {
    mods.updateLane([0], live, { description: 'Newer' });
    return { children: live.children.slice().reverse(), sorted: 'desc' };
  });
  expect(save).toHaveBeenCalledTimes(2);
  expect(host.board.children[0].data.description).toBe('Newer');
  expect(host.board.children[0].children.map((c) => c.data.titleRaw)).toEqual(['C', 'A', 'B']);
});

it('rejects stale commands when a Markdown reorder reuses the list ID at a position', async () => {
  const { host, manager, mods, view, save, renamed, setViewState } = await setup();
  const [first] = host.board.children;
  const reordered = board(
    'kanban-starlane: board',
    '## Second\n\n- [ ] New card\n\n\n## First\n\n- [ ] B\n- [ ] A'
  );
  await manager.newBoard(view, reordered);
  const [other] = host.board.children;
  expect(other.data.title).toBe('Second');
  expect(mods.updateLane([0], first, { description: 'Old list notes' })).toBe(false);
  mods.insertLane([0], first, 'after', lane('Wrong'));
  mods.sortLane([0], first, () => {
    throw Error('Unexpected sort');
  });
  expect(save).not.toHaveBeenCalled();
  expect(renamed).not.toHaveBeenCalled();
  expect(setViewState).not.toHaveBeenCalled();
  expect(host.board.children[0]).toBe(other);
});
