import { taskDoneMarks, watchTaskStatuses } from 'src/integrations/tasks';
import { expect, it, vi } from 'vitest';

import { board } from '../../setup/fixtures';
import { createFakeApp, loadBoard } from '../../setup/harness';

function setup() {
  const tasks = {
    loadData: async (): Promise<unknown> => null,
    saveData: vi.fn(async (_value: unknown) => {}),
  };
  const app = createFakeApp({ plugins: { 'obsidian-tasks-plugin': tasks } });
  const refresh = vi.fn();
  const watcher = watchTaskStatuses(app, refresh);
  return { app, tasks, refresh, watcher };
}
const settings = (type: string) => ({
  statusSettings: {
    coreStatuses: [{ symbol: 'x', type: 'DONE' }],
    customStatuses: [{ symbol: 'D', type }],
  },
});
it('updates only on changed committed marks and detaches when Tasks is disabled', async () => {
  const { app, tasks, refresh, watcher } = setup();
  watcher.check();
  refresh.mockClear();
  await tasks.saveData(settings('DONE'));
  expect(taskDoneMarks(app)).toEqual(['x', 'D']);
  await tasks.saveData(settings('DONE'));
  expect(refresh).toHaveBeenCalledTimes(1);
  app.plugins.enabledPlugins.clear();
  watcher.check();
  expect(taskDoneMarks(app)).toBeUndefined();
  expect(refresh).toHaveBeenCalledTimes(2);
  await tasks.saveData(settings('IN_PROGRESS'));
  expect(refresh).toHaveBeenCalledTimes(2);
  watcher.stop();
});
it('ignores rejected writes and an old startup read resolving after a new save', async () => {
  const { app, tasks, watcher } = setup();
  let resolve: (value: unknown) => void;
  tasks.loadData = () => new Promise((r) => (resolve = r));
  tasks.saveData.mockRejectedValueOnce(Error('disk'));
  watcher.check();
  await expect(tasks.saveData(settings('DONE'))).rejects.toThrow('disk');
  expect(taskDoneMarks(app)).toBeUndefined();
  await tasks.saveData(settings('DONE'));
  resolve(settings('IN_PROGRESS'));
  await Promise.resolve();
  expect(taskDoneMarks(app)).toEqual(['x', 'D']);
  watcher.stop();
  expect(taskDoneMarks(app)).toBeUndefined();
});

it('defers a new completion definition during a transfer without rewriting the board', async () => {
  const tasks = {
    loadData: async (): Promise<unknown> => null,
    saveData: async (_value: unknown) => {},
  };
  const {
    app,
    stateManager: m,
    view,
  } = await loadBoard(board('kanban-starlane: board', '## Work\n\n- [D] Change ^aaaaaa'), {
    plugins: { 'obsidian-tasks-plugin': tasks },
  });
  const watcher = watchTaskStatuses(app, () => m.refreshTaskStatuses());
  watcher.check();
  const before = m.state,
    original = view.data;
  const resume = m.deferMetadataRefresh();
  await tasks.saveData(settings('DONE'));
  expect(m.state).toBe(before);
  resume();
  expect(m.state.data.doneMarks).toEqual(['x', 'D']);
  expect(m.state.children[0].children[0].id).toBe(before.children[0].children[0].id);
  expect(view.data).toBe(original);
  expect(app.vault.writes).toHaveLength(0);
  watcher.stop();
  watcher.check();
  await tasks.saveData(settings('IN_PROGRESS'));
  expect(m.state.data.doneMarks).toEqual(['x', 'D']);
});
