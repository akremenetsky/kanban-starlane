import { render } from 'preact';
import { act } from 'preact/test-utils';
import KanbanPlugin from 'src/plugin/KanbanPlugin';
import { expect, it } from 'vitest';

import { board } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

it('sees views opened between first render and subscription', async () => {
  const plugin = Object.create(KanbanPlugin.prototype) as KanbanPlugin;
  const reg = { viewMap: new Map(), viewStateReceivers: [] as Array<() => void> };
  Object.assign(plugin, { windowRegistry: new Map([[window, reg]]) });
  const root = document.createElement('div');
  function Probe() {
    return <span>{plugin.useKanbanViews(window).length}</span>;
  }
  await act(async () => {
    render(<Probe />, root);
    reg.viewMap.set('view', {});
  });
  expect(root.textContent).toBe('1');
  await act(async () => render(null, root));
  expect(reg.viewStateReceivers).toHaveLength(0);
});

it('releases a board subscription when a retained board tab closes', async () => {
  const { stateManager } = await loadBoard(board('kanban-starlane: board', '## A'));
  const root = document.createElement('div');
  function Probe(): null {
    stateManager.useState();
    return null;
  }
  await act(async () => render(<Probe />, root));
  expect(stateManager.stateReceivers).toHaveLength(1);
  await act(async () => render(null, root));
  expect(stateManager.stateReceivers).toHaveLength(0);
});

it('keeps a replacement tab when the same board reopens before teardown finishes', async () => {
  const plugin = Object.create(KanbanPlugin.prototype) as KanbanPlugin;
  const { stateManager, view } = await loadBoard(board('kanban-starlane: board', '## A'));
  const old = Object.assign(view, { id: 'same', getWindow: () => window });
  const fresh = Object.assign(Object.create(Object.getPrototypeOf(view)), old);
  const reg = { viewMap: new Map([[old.id, old]]), viewStateReceivers: [] as Array<() => void> };
  Object.assign(plugin, {
    windowRegistry: new Map([[window, reg]]),
    stateManagers: new Map([[old.file, stateManager]]),
  });
  plugin.addView(fresh, old.data, false);
  plugin.removeView(old as any);
  expect(plugin.getKanbanViews(window)[0]).toBe(fresh);
  expect(stateManager.viewSet.has(fresh)).toBe(true);
  expect(stateManager.viewSet.has(old as any)).toBe(false);
  await new Promise((resolve) => setTimeout(resolve, 20));
});
