import { PlanningStore } from 'src/planning/store';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';
import { expect, it, vi } from 'vitest';

import { emptyPlanning, readPlanning, writePlanning } from '../../../packages/core/src/planning';
import { createFakeApp } from '../../setup/harness';

const path = 'Moves/Planning.md';
const card = { board: 'A.md', blockId: 'old' };
const target = { board: 'B.md', blockId: 'new' };
async function setup() {
  const data = emptyPlanning();
  data.weeks.push({ start: '2090-01-02', outcomes: [{ result: 'Launch', cards: [card] }] });
  const md = writePlanning('', data);
  const app = createFakeApp({ contents: { [path]: md } });
  app.vault.getFileByPath = app.vault.getAbstractFileByPath;
  const local = new Map<string, unknown>();
  app.loadLocalStorage = (key: string) => local.get(key) ?? null;
  app.saveLocalStorage = (key: string, value: unknown) =>
    value === null ? local.delete(key) : local.set(key, JSON.parse(JSON.stringify(value)));
  const store = new PlanningStore({ app, settings: {} } as KanbanPlugin);
  await store.setup('Moves', false);
  const move = () =>
    store.transfer(card.board, target.board, new Map([[card.blockId, target.blockId]]));
  return { store, app, md, move, local };
}

it('waits for a pending planning write and updates its latest data', async () => {
  const { store, app, move } = await setup();
  const pending = store.save({
    ...store.data,
    areas: [{ id: 'p', name: 'Product', icon: '✦', color: '#aaa' }],
  });
  await move();
  expect(await pending).toBe(true);
  const saved = readPlanning(app.vault.contents.get(path));
  expect(saved.areas[0].name).toBe('Product');
  expect(saved.weeks[0].outcomes[0].cards).toEqual([target]);
});

it('leaves a concurrently edited plan untouched and can reapply only the mapping after reload', async () => {
  const { store, app, md, move } = await setup();
  const external = 'New notes\n' + md;
  app.vault.contents.set(path, external);
  await move();
  expect(app.vault.contents.get(path)).toBe(external);
  expect(store.data.weeks[0].outcomes[0].cards).toEqual([card]);
  await store.refresh();
  await store.retryMoves();
  expect(app.vault.contents.get(path)).toContain('New notes');
  expect(store.data.weeks[0].outcomes[0].cards).toEqual([target]);
});

vi.mock('obsidian', async (importOriginal) => ({
  ...(await importOriginal<typeof import('obsidian')>()),
  normalizePath: (path: string) => path,
}));

it('retries only pending planning references, preserving new text and later moves', async () => {
  const { store, app, md, move } = await setup();
  app.vault.contents.set(path, 'Updated\n' + md);
  await move();
  expect(store.pendingMoves).toHaveLength(1);
  await store.transfer(target.board, 'C.md', new Map([[target.blockId, 'third']]));
  app.vault.contents.set(path, 'Broken note');
  await store.retryMoves();
  expect(store.pendingMoves.length).toBeGreaterThan(0);
  expect(app.vault.contents.get(path)).toBe('Broken note');
  app.vault.contents.set(path, 'Latest\n' + md);
  await Promise.all([store.retryMoves(), store.retryMoves()]);
  expect(store.pendingMoves).toHaveLength(0);
  expect(store.data.weeks[0].outcomes[0].cards).toEqual([{ board: 'C.md', blockId: 'third' }]);
  expect(app.vault.contents.get(path)).toContain('Latest');
  expect(app.vault.writes.map((w: { path: string }) => w.path)).toEqual([path]);
});

it('keeps chained moves in order while the initial write fails', async () => {
  const { store, app, move, md } = await setup();
  app.vault.contents.set(path, 'External\n' + md);
  await Promise.all([
    move(),
    store.transfer(target.board, 'Next.md', new Map([[target.blockId, 'next']])),
  ]);
  await store.retryMoves();
  expect(store.data.weeks[0].outcomes[0].cards).toEqual([{ board: 'Next.md', blockId: 'next' }]);
});

it('applies a pending move and two renames in order to the latest plan', async () => {
  const { store, app, md, move } = await setup();
  const file = { path: 'Final.md' };
  const manager = { file };
  const boards = (store as any).boards;
  boards.set(target.board, manager);
  app.vault.contents.set(path, 'External\n' + md);
  await move();
  await store.rename(target.board, 'Step.md');
  await store.rename('Step.md', file.path);
  expect(store.pendingMoves).toHaveLength(3);
  expect(boards.get(file.path)).toBe(manager);
  app.vault.contents.set(path, 'Latest\n' + md.replace('Launch', 'Changed'));
  await store.retryMoves();
  expect(store.data.weeks[0].outcomes[0]).toEqual({
    result: 'Changed',
    cards: [{ ...target, board: file.path }],
  });
  expect(app.vault.contents.get(path)).toContain('Latest');
  expect(app.vault.writes).toHaveLength(1);
});

it('keeps an external removal and avoids rewriting a plan with no remaining references', async () => {
  const { store, app, md } = await setup();
  (store as any).boards.set(card.board, { file: { path: target.board } });
  app.vault.contents.set(path, 'Edited\n' + md);
  await store.rename(card.board, target.board);
  expect(store.pendingMoves).toHaveLength(1);
  const external = writePlanning('', emptyPlanning());
  app.vault.contents.set(path, external);
  await store.retryMoves();
  expect(store.data.weeks).toHaveLength(0);
  expect(store.pendingMoves).toHaveLength(0);
  expect(app.vault.writes).toHaveLength(0);
});

it('does not retarget another file reusing either path during rename recovery', async () => {
  const { store, app, md } = await setup();
  const file = { path: target.board };
  (store as any).boards.set(card.board, { file });
  const external = 'External\n' + md;
  app.vault.contents.set(path, external);
  await store.rename(card.board, target.board);
  const lookup = app.vault.getFileByPath;
  for (const occupied of [card.board, target.board]) {
    app.vault.getFileByPath = (name: string) =>
      name === occupied ? { ...lookup(path), path: name } : lookup(name);
    await store.retryMoves();
    expect(store.pendingMoves).toHaveLength(1);
    expect(app.vault.contents.get(path)).toBe(external);
  }
  app.vault.getFileByPath = lookup;
  await store.retryMoves();
  expect(store.pendingMoves).toHaveLength(0);
});

async function journalSetup() {
  const context = await setup();
  const { store } = context;

  const restart = async () => {
    const fresh = new PlanningStore(store.plugin);
    await fresh.setup('Moves', false);
    return fresh;
  };
  return { ...context, restart };
}

it('journals before the planning write and recovers without running a board transfer', async () => {
  const { app, store, local, move, restart, md } = await journalSetup();
  const process = app.vault.process;
  let resume!: () => void;
  const gate = new Promise<void>((r) => {
    resume = r;
  });
  app.vault.process = async (...args: Parameters<typeof process>) => {
    await gate;
    return process.apply(app.vault, args);
  };
  const writing = move();
  await vi.waitFor(() => expect(local.size).toBe(1));
  expect(JSON.stringify([...local.values()])).not.toContain('Launch');
  store.unload();
  app.vault.contents.set(path, 'External\n' + md);
  resume();
  await writing;
  const fresh = await restart();
  expect(fresh.pendingMoves).toHaveLength(1);
  expect(app.vault.writes).toHaveLength(0);
  await fresh.retryMoves();
  expect(fresh.data.weeks[0].outcomes[0].cards).toEqual([target]);
  expect(local.size).toBe(0);
  expect((await restart()).pendingMoves).toHaveLength(0);
});

it('clears a committed journal without a second planning write', async () => {
  const { app, local, move, restart } = await journalSetup();
  const save = app.saveLocalStorage;
  app.saveLocalStorage = (key: string, value: unknown) => {
    if (value === null) throw Error('Interrupted');
    save(key, value);
  };
  await move();
  expect(local.size).toBe(1);
  app.saveLocalStorage = save;
  await (await restart()).retryMoves();
  expect(app.vault.writes).toHaveLength(1);
  expect(local.size).toBe(0);
});

it('keeps invalid local recovery data isolated from the plan', async () => {
  const { app, local, move, restart, md } = await journalSetup();
  app.vault.contents.set(path, 'External\n' + md);
  await move();
  expect(local.size).toBe(1);
  const key = [...local.keys()][0];
  const broken: unknown = { version: 1, updates: [{ moves: [] }] };
  local.set(key, broken);
  const fresh = await restart();
  expect(fresh.pendingMoves).toHaveLength(0);
  expect(fresh.data.weeks[0].outcomes[0].cards).toEqual([card]);
  expect(local.get(key)).toEqual(broken);
});

it('blocks a restored transfer if a replacement file now occupies its destination', async () => {
  const { app, move, md, restart } = await journalSetup();
  const lookup = app.vault.getFileByPath;
  const destination = { path: target.board, stat: { ctime: 10 } };
  app.vault.getFileByPath = (name: string) => (name === target.board ? destination : lookup(name));
  app.vault.contents.set(path, 'External\n' + md);
  await move();
  destination.stat.ctime = 11;
  const fresh = await restart();
  await fresh.retryMoves();
  expect(fresh.pendingMoves).toHaveLength(1);
  expect(app.vault.writes).toHaveLength(0);
});

it('keeps a journal scoped to its folder across fresh stores', async () => {
  const { app, move, md, store, local } = await journalSetup();
  app.vault.contents.set(path, 'External\n' + md);
  await move();
  const lookup = app.vault.getFileByPath;
  const other = 'Other/Planning.md';
  app.vault.contents.set(other, md);
  app.vault.getFileByPath = (name: string) =>
    name === other ? { ...lookup(path), path: other } : lookup(name);
  const fresh = new PlanningStore(store.plugin);
  await fresh.setup('Other', false);
  await fresh.retryMoves();
  expect(fresh.pendingMoves).toHaveLength(0);
  expect(local.size).toBe(1);
  expect(app.vault.contents.get(other)).toBe(md);
  await fresh.setup('Moves', false);
  expect(fresh.pendingMoves).toHaveLength(1);
});

it('retains an in-memory retry when local storage rejects the checkpoint', async () => {
  const { app, md, move, store } = await setup();
  app.saveLocalStorage = () => {
    throw Error('Quota exceeded');
  };
  app.vault.contents.set(path, 'Other edits\n' + md);
  await move();
  expect(store.pendingMoves).toHaveLength(1);
  await store.retryMoves();
  expect(store.data.weeks[0].outcomes[0].cards).toEqual([target]);
  expect(app.vault.contents.get(path)).toContain('Other edits');
});
