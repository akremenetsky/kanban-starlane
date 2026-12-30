import { sendCardToLinkedBoard, transferBetweenBoards } from 'src/state/linkedMove';
import { TransferJournal, recoverSource } from 'src/state/transferRecovery';
import { expect, it, vi } from 'vitest';

import { board } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

async function interrupted(
  mode: 'item' | 'lane' | 'replacement' | 'recurrence' | 'noHistory' = 'item'
) {
  const from = 'Source.md',
    to = 'Target.md';
  const recurring = mode === 'recurrence' || mode === 'noHistory';
  const toggle = vi.fn(
    () =>
      '- [ ] Same 🔁 every day 📅 2030-01-16\n- [x] Same 🔁 every day 📅 2030-01-15 ✅ 2030-01-15'
  );
  const title = recurring ? 'Same 🔁 every day 📅 2030-01-15' : 'Same';
  const start = board(
    'kanban-starlane: board',
    '## A\n\n- [ ] ' + title + ' ^card1\n- [ ] Same ^card2',
    JSON.stringify({
      'kanban-starlane': 'board',
      'linked-lanes': { A: { sources: [{ file: to, lane: 'A' }] } },
    })
  );
  const end = board(
    'kanban-starlane: board',
    '## A\n\n' + (recurring ? '**Complete**\n' : '') + '- [ ] Existing'
  );
  const src = await loadBoard(start, { path: from, contents: { [from]: start, [to]: end } });
  const dst = await loadBoard(end, {
    plugins: recurring
      ? { 'obsidian-tasks-plugin': { apiV1: { executeToggleTaskDoneCommand: toggle } } }
      : {},
    path: to,
    contents: { [to]: end },
  });
  if (mode === 'noHistory') {
    const setting = src.stateManager.getSetting.bind(src.stateManager);
    vi.spyOn(src.stateManager, 'getSetting').mockImplementation((key) =>
      key === 'card-history' ? false : setting(key)
    );
  }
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
    await sendCardToLinkedBoard(
      src.stateManager,
      dst.stateManager,
      [0, 0],
      {
        lane: 'A',
        file: to,
        laneIndex: 0,
        laneId: dst.board.children[0].id,
      },
      lane.children[0]
    );
  const copy = dst.view.data;
  app.vault.contents.set(to, copy);
  const fresh = new TransferJournal(app);
  const [record] = fresh.records();
  expect(record).toBeDefined();
  expect(JSON.stringify(saved)).not.toContain('Same');
  return { src, app, record, copy, start, from, to, toggle };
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

it.each(['recurrence', 'noHistory'] as const)(
  'restores the exact next task without invoking Tasks again (%s)',
  async (mode) => {
    const { src, app, record, from, to, copy, toggle } = await interrupted(mode);
    expect(copy).toContain('[x] Same 🔁 every day 📅 2030-01-15');
    await recoverSource(src.stateManager, record, () => true);
    const result = app.vault.contents.get(from);
    expect(result).toContain('[ ] Same 🔁 every day 📅 2030-01-16');
    expect(result).not.toContain('^card1');
    expect(result.match(/🔁/g)).toHaveLength(1);
    expect(result.match(/"type":"created"/g) ?? []).toHaveLength(mode === 'recurrence' ? 1 : 0);
    expect(app.vault.contents.get(to)).toBe(copy);
    expect(toggle).toHaveBeenCalledTimes(1);
  }
);

it('refuses a different recurrence date even when the saved boards still match', async () => {
  const { src, app, record, start, from } = await interrupted('recurrence');
  record.occurrence.dates[0][1] = '2030-01-17';
  await expect(recoverSource(src.stateManager, record, () => true)).rejects.toThrow(
    'Cannot reproduce'
  );
  expect(app.vault.contents.get(from)).toBe(start);
  expect(app.vault.writes).toHaveLength(0);
});
