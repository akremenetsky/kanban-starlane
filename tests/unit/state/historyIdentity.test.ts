import update from 'immutability-helper';
import { boardToMd } from 'src/parsers/boardToMarkdown';
import * as ids from 'src/shared/ids';
import { getCardHistory, prepareCardTransfer, recordCardHistory } from 'src/state/cardHistory';
import { expect, it, vi } from 'vitest';

import { board } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const at = '2026-09-25T10:00:00Z';
const source = board('kanban-starlane: board', '## Todo\n\n- [ ] Repeat ^abc123');

function withHistory(json: string) {
  return source.replace(
    '%% kanban-starlane:settings',
    `%% kanban-starlane:history\n\`\`\`\n${json}\n\`\`\`\n%%\n\n%% kanban-starlane:settings`
  );
}

it('reserves the ID of a rebuilt Tasks occurrence before assigning the next one', async () => {
  const { board: before, stateManager } = await loadBoard(source);
  const original = before.children[0].children[0];
  const completed = stateManager.getNewItem('Repeat ✅ 2026-09-25', 'x');
  completed.id = original.id;
  const upcoming = stateManager.getNewItem('Repeat 📅 2026-09-26', ' ');
  const next = update(before, { children: { 0: { children: { $set: [upcoming, completed] } } } });
  const allocate = vi
    .spyOn(ids, 'generateInstanceId')
    .mockReturnValueOnce('abc123')
    .mockReturnValueOnce('new123');
  try {
    const result = recordCardHistory(before, next, at);
    expect(result.children[0].children.map((i) => i.data.blockId)).toEqual(['new123', 'abc123']);
    expect(result.data.history).toEqual({
      new123: [{ at, type: 'created', lane: 'Todo' }],
      abc123: [{ at, type: 'checked', mark: 'x' }],
    });
  } finally {
    allocate.mockRestore();
  }
});

it('retains a first edit under a block ID named constructor after a reload', async () => {
  const { board: before } = await loadBoard(source.replace('^abc123', '^constructor'));
  const next = update(before, {
    children: { 0: { children: { 0: { data: { titleRaw: { $set: 'Edited' } } } } } },
  });
  const saved = boardToMd(recordCardHistory(before, next, at), { useTab: false });
  const { board: reopened, toMarkdown } = await loadBoard(saved);
  expect(getCardHistory(reopened, reopened.children[0].children[0])).toEqual([
    { at, type: 'edited' },
  ]);
  expect(toMarkdown()).toBe(saved);
});

it('carries only the move for a constructor ID with unrelated source history', async () => {
  const md = withHistory(`{"other":[{"at":"${at}","type":"edited"}]}`).replace(
    '^abc123',
    '^constructor'
  );
  const { board: from } = await loadBoard(md, { path: 'Source.md' });
  const { board: to } = await loadBoard(source);
  const item = from.children[0].children[0];
  expect(getCardHistory(from, item)).toEqual([]);
  const carried = prepareCardTransfer(from, to, [item], { from: 'Todo', to: 'Todo' }, true, at);
  const next = update(carried.destination, {
    children: { 0: { children: { $push: carried.items } } },
  });
  expect(recordCardHistory(to, next, at)).toBe(next);
  expect(getCardHistory(next, carried.items[0])).toEqual([
    { at, type: 'moved', board: 'Source.md', from: 'Todo', to: 'Todo' },
  ]);
});

it('keeps the original ID in the archive when a copy occupies its old slot', async () => {
  const prior = { at, type: 'edited', actor: 'secretary', operationId: 'edit1' };
  const { board: before } = await loadBoard(withHistory(JSON.stringify({ abc123: [prior] })));
  const original = before.children[0].children[0];
  const copy = { ...original, id: 'copy' };
  const next = update(before, {
    children: { 0: { children: { $set: [copy] } } },
    data: { archive: { $push: [original] } },
  });
  const result = recordCardHistory(before, next, at);
  const active = result.children[0].children[0];
  expect(active.data.blockId).not.toBe('abc123');
  expect(getCardHistory(result, active)).toEqual([{ at, type: 'created', lane: 'Todo' }]);
  expect(result.data.archive[0].data.blockId).toBe('abc123');
  expect(getCardHistory(result, original)).toEqual([prior, { at, type: 'archived', lane: 'Todo' }]);
});

it('does not assign IDs or change the board when history is unreadable', async () => {
  const { board: before, stateManager } = await loadBoard(withHistory('{broken'));
  expect(before.data.historyRaw).toContain('{broken');
  const item = stateManager.getNewItem('Another', ' ');
  const next = update(before, { children: { 0: { children: { $push: [item] } } } });
  expect(recordCardHistory(before, next, at)).toBe(next);
  expect(item.data.blockId).toBeUndefined();
});
