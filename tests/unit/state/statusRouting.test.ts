import { getBoardModifiers } from 'src/state/boardModifiers';
import type { KanbanView } from 'src/view/KanbanView';
import { expect, it, vi } from 'vitest';

import { readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const path = [0, 0];
const md = readFixture('boards/card-history.md');
async function open(source = md) {
  const tasks = vi.fn((line: string) => line.replace('[ ]', '[x]'));
  const host = await loadBoard(source, {
    plugins: { 'obsidian-tasks-plugin': { apiV1: { executeToggleTaskDoneCommand: tasks } } },
  });
  const manager = host.stateManager;
  const mods = getBoardModifiers(undefined, manager);
  const save = vi.spyOn(host.view, 'requestSaveToDisk');
  const rendered = host.board.children[0].children[0];
  const click = () => mods.toggleCardDone(path, rendered);
  return { host, manager, tasks, mods, save, rendered, click };
}

it('ignores a click after the persistent ID changed on the same rendered instance', async () => {
  const { host, manager, tasks, save, rendered, click } = await open();
  const [lane, other] = host.board.children;
  const changed = { ...rendered, data: { ...rendered.data, blockId: 'new123' } };
  manager.setState(
    {
      ...host.board,
      children: [{ ...lane, children: [changed, ...lane.children.slice(1)] }, other],
    },
    false
  );
  const latest = host.board;
  expect(click()).toBe(false);
  expect(tasks).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
  expect(host.board).toBe(latest);
});

it('does not call Tasks while another revision is loading', async () => {
  const { host, manager, tasks, save, click } = await open();
  const next = md.replace('Write report', 'Edited elsewhere');
  const loading = manager.newBoard(host.view as unknown as KanbanView, next);
  expect(click()).toBe(false);
  await loading;
  expect(tasks).not.toHaveBeenCalled();
  expect(save).not.toHaveBeenCalled();
  expect(manager.data).toBe(next);
});

it('preserves an edit made synchronously inside the Tasks callback', async () => {
  const { host, mods, tasks, save, rendered, click } = await open();
  tasks.mockImplementationOnce((line) => {
    mods.editItemText(path, rendered, 'Newer title');
    return line.replace('[ ]', '[x]');
  });
  expect(click()).toBe(false);
  expect(save).toHaveBeenCalledTimes(1);
  expect(host.toMarkdown()).toContain('- [ ] Newer title ^k3f9a2');
  expect(click()).toBe(true);
  expect(tasks).toHaveBeenCalledTimes(2);
  expect(host.toMarkdown()).toContain('- [x] Newer title ^k3f9a2');
});

it('ignores a nested toggle of the same card while Tasks resolves the outer click', async () => {
  const { host, manager, rendered, tasks, save, click } = await open();
  tasks.mockImplementationOnce((line) => {
    expect(getBoardModifiers(undefined, manager).toggleCardDone(path, rendered)).toBe(false);
    return line.replace('[ ]', '[x]');
  });
  expect(click()).toBe(true);
  expect(tasks).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenCalledTimes(1);
  expect(host.toMarkdown()).toContain('- [x] Write report ^k3f9a2');
});

it('does not insert a partial occurrence when Tasks returns a malformed line', async () => {
  const { host, tasks, save, click } = await open();
  tasks.mockReturnValueOnce('- [ ] Tomorrow\nnot a task');
  const before = host.board;
  expect(click()).toBe(false);
  expect(host.board).toBe(before);
  expect(save).not.toHaveBeenCalled();
  expect(click()).toBe(true);
  expect(host.toMarkdown()).toContain('- [x] Write report ^k3f9a2');
});

const today = 'Report 🔁 every day 📅 2030-01-15';
const tomorrow = 'Report 🔁 every day 📅 2030-01-16';
const finished = today + ' ✅ 2030-01-15';

function daily(history: boolean) {
  return readFixture('boards/card-relations.md')
    .replace('Import from Trello', today)
    .replace(
      '{"kanban-starlane":"board"}',
      JSON.stringify({
        'kanban-starlane': 'board',
        'completion-destination': 'Done',
        'card-history': history,
      })
    );
}

it('aborts a manual move when Tasks returns a malformed recurrence', async () => {
  const { host, mods, tasks, save, rendered } = await open(daily(true));
  const before = host.board;
  tasks.mockReturnValueOnce('- [ ] ' + tomorrow + '\nnot a task');
  mods.moveItemToLane(rendered, path, before.children[1], 'top');
  expect(tasks).toHaveBeenCalledTimes(1);
  expect(host.board).toBe(before);
  expect(save).not.toHaveBeenCalled();
});

it('keeps the newer title if Tasks edits the original during a manual move', async () => {
  const { host, mods, tasks, save, rendered } = await open(daily(true));
  const target = host.board.children[1];
  tasks.mockImplementationOnce(() => {
    mods.editItemText(path, rendered, 'Newer title');
    return '- [ ] ' + tomorrow + '\n- [x] ' + finished;
  });
  mods.moveItemToLane(rendered, path, target, 'top');
  expect(save).toHaveBeenCalledTimes(1);
  expect(host.board.children[1]).toBe(target);
  expect(host.view.data).toContain('- [ ] Newer title ^m7p2q1');
  expect(host.view.data).not.toContain(tomorrow);
});

it.each([
  { via: 'move', recurrenceOnNextLine: false, history: false },
  { via: 'toggle', recurrenceOnNextLine: true, history: true },
  { via: 'toggle', recurrenceOnNextLine: false, history: true },
  { via: 'toggle', recurrenceOnNextLine: true, history: false },
  { via: 'toggle', recurrenceOnNextLine: false, history: false },
])(
  'routes only the completed occurrence via $via with recurrenceOnNextLine=$recurrenceOnNextLine and history=$history',
  async ({ via, recurrenceOnNextLine, history }) => {
    const { host, rendered, tasks, save, click, mods } = await open(daily(history));
    const links = host.board.data.relations;
    (host.stateManager.app.workspace.editorSuggest.suggests as unknown[]).push({
      settings: { taskFormat: 'tasks', recurrenceOnNextLine },
    });
    // A copied block ID must never transfer the original's dependencies to its successor.
    const lines = ['- [x] ' + finished, '- [ ] ' + tomorrow + ' ^m7p2q1'];
    tasks.mockReturnValueOnce((recurrenceOnNextLine ? lines : lines.reverse()).join('\n'));
    if (via === 'move') {
      mods.moveItemToLane(rendered, path, host.board.children[1], 'top');
    } else {
      expect(click()).toBe(true);
      expect(click()).toBe(false);
    }
    expect(tasks).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(host.board.children[1].children[0].id).toBe(rendered.id);
    expect(host.board.children[0].children[0].id).not.toBe(rendered.id);
    const { board: saved } = await loadBoard(host.view.data);
    const successor = saved.children[0].children[0];
    expect(successor.data).toMatchObject({ titleRaw: tomorrow, checkChar: ' ' });
    expect(saved.children[1].children[0].data).toMatchObject({
      titleRaw: finished,
      checkChar: 'x',
      blockId: 'm7p2q1',
    });
    expect(saved.data.relations).toEqual(links);
    if (history) {
      expect(successor.data.blockId).toBeTruthy();
      expect(successor.data.blockId).not.toBe('m7p2q1');
      expect(saved.data.history.m7p2q1.map((e) => e.type)).toEqual(['moved', 'checked']);
      expect(saved.data.history[successor.data.blockId]).toEqual([
        { type: 'created', lane: 'Todo', at: saved.data.history.m7p2q1[0].at },
      ]);
    } else {
      expect(successor.data.blockId).toBeUndefined();
      expect(saved.data.history).toBeUndefined();
    }
  }
);
