import { sendCardToLinkedBoard, transferBetweenBoards } from 'src/state/linkedMove';
import { TransferJournal, recoverSource } from 'src/state/transferRecovery';
import { expect, it } from 'vitest';

import { board } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

async function interrupted(mode: 'item' | 'lane' | 'replacement' = 'item') {
  const from = 'Source.md',
    to = 'Target.md';
  const start = board('kanban-starlane: board', '## A\n\n- [ ] Same ^card1\n- [ ] Same ^card2');
  const end = board('kanban-starlane: board', '## A\n\n- [ ] Existing');
  const src = await loadBoard(start, { path: from, contents: { [from]: start, [to]: end } });
  const dst = await loadBoard(end, { path: to, contents: { [to]: end } });
  const app = src.app;
  app.vault.getFileByPath = (name: string) =>
    name === from ? src.stateManager.file : app.vault.getAbstractFileByPath(name);
  let saved: unknown = null;
  app.loadLocalStorage = () => saved;
  app.saveLocalStorage = (_: string, value: unknown) => {
    saved = JSON.parse(JSON.stringify(value));
  };
  const journal = new TransferJournal(app);
  src.stateManager.transferJournal = journal;
  dst.stateManager.confirmSaved = async () => false;
  const lane = src.board.children[0];
  if (mode === 'lane') {
    await transferBetweenBoards(
      src.stateManager,
      dst.stateManager,
      lane,
      (board) => ({ ...board, children: [...board.children, lane] }),
      (board) => ({
        ...board,
        children: [],
        data: { ...board.data, settings: { ...board.data.settings, 'list-collapse': [] } },
      })
    );
  } else if (mode === 'replacement') {
    await transferBetweenBoards(
      src.stateManager,
      dst.stateManager,
      lane.children[0],
      (board) => ({ ...board, children: [...board.children, lane] }),
      (board) => ({ ...board, children: [{ ...lane, children: [...lane.children].reverse() }] })
    );
  } else
    await sendCardToLinkedBoard(src.stateManager, dst.stateManager, [0, 0], {
      lane: 'A',
      file: to,
      laneIndex: 0,
    });
  const copy = dst.view.data;
  app.vault.contents.set(to, copy);
  const fresh = new TransferJournal(app);
  const [record] = fresh.records();
  expect(record).toBeDefined();
  expect(JSON.stringify(saved)).not.toContain('Same');
  return { src, app, record, copy, start, from, to };
}
it('finishes exactly one removal and accepts an already finished source', async () => {
  const { src, app, record, copy, from, to } = await interrupted();
  await recoverSource(src.stateManager, record, () => true);
  const result = app.vault.contents.get(from);
  expect(result).not.toContain('Same ^card1');
  expect(result).toContain('Same ^card2');
  expect(app.vault.contents.get(to)).toBe(copy);
  const reopened = await loadBoard(result, {
    path: from,
    contents: { [from]: result, [to]: copy },
  });
  reopened.app.vault.getFileByPath = (name: string) =>
    name === from ? reopened.stateManager.file : reopened.app.vault.getAbstractFileByPath(name);
  await recoverSource(reopened.stateManager, record, () => true);
  expect(reopened.app.vault.writes).toHaveLength(0);
});
it.each(['Source.md', 'Target.md'])('refuses a changed revision of %s', async (path) => {
  const { src, app, record } = await interrupted();
  app.vault.contents.set(path, app.vault.contents.get(path) + 'External');
  await expect(recoverSource(src.stateManager, record, () => true)).rejects.toThrow();
  expect(app.vault.writes).toHaveLength(0);
});

it('refuses a conflicting destination buffer even if the disk copy still matches', async () => {
  const { src, app, record } = await interrupted();
  await expect(
    recoverSource(src.stateManager, record, (copy?: string) => copy === undefined)
  ).rejects.toThrow();
  expect(app.vault.writes).toHaveLength(0);
});

it('checks the exact source again inside the vault update', async () => {
  const { src, app, record, from, start } = await interrupted();
  const process = app.vault.process.bind(app.vault);
  app.vault.process = (...args: unknown[]) => {
    app.vault.contents.set(from, start + 'External');
    return process(...args);
  };
  await expect(recoverSource(src.stateManager, record, () => true)).rejects.toThrow();
  expect(app.vault.contents.get(from)).toBe(start + 'External');
  expect(app.vault.writes).toHaveLength(0);
});

it('reproduces a whole lane removal with its collapsed list settings', async () => {
  const { src, app, record, from, to, copy } = await interrupted('lane');
  await recoverSource(src.stateManager, record, () => true);
  expect(app.vault.contents.get(from)).not.toContain('Same');
  expect(app.vault.contents.get(to)).toBe(copy);
});
it('refuses removal if the original also required a different edit', async () => {
  const { src, app, record } = await interrupted('replacement');
  await expect(recoverSource(src.stateManager, record, () => true)).rejects.toThrow(
    'Cannot reproduce'
  );
  expect(app.vault.writes).toHaveLength(0);
});
