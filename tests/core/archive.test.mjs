import assert from 'node:assert/strict';
import { test } from 'node:test';

import { archiveCards, limitArchive, restoreCard } from '../../packages/core/dist/index.js';

const open = { id: 'a', data: { checkChar: ' ' } };
const done = { id: 'b', data: { checkChar: 'D' } };
const other = { id: 'c', data: { checkChar: '/' } };
const lanes = [
  { id: 'todo', data: {}, children: [open, done] },
  { id: 'finished', data: { shouldMarkItemsComplete: true }, children: [other] },
];
const archive = [{ id: 'old', data: { checkChar: 'x' } }];

test('archive order depends on scope and never rewrites marks', () => {
  const single = archiveCards(lanes, archive, { kind: 'card', lane: 0, index: 0, id: 'a' });
  assert.deepEqual(single.archive, [...archive, open]);
  assert.equal(single.lanes[1], lanes[1]);
  const completed = archiveCards(lanes, archive, {
    kind: 'completed',
    isDone: (mark) => mark === 'D',
  });
  assert.deepEqual(completed.archive, [...archive, done, other]);
  assert.deepEqual(
    completed.lanes.map((l) => l.children),
    [[open], []]
  );
  for (const remove of [true, false]) {
    const batch = archiveCards(lanes, archive, { kind: 'lane', lane: 0, id: 'todo', remove });
    assert.deepEqual(batch.archive, [open, done, ...archive]);
    assert.deepEqual(batch.lanes, remove ? [lanes[1]] : [{ ...lanes[0], children: [] }, lanes[1]]);
  }
  assert.deepEqual(lanes[0].children, [open, done]);
  assert.equal(archive.length, 1);
});
test('stale targets never invoke the timestamp adapter', () => {
  for (const request of [
    { kind: 'card', lane: 0, index: 0, id: 'b' },
    { kind: 'lane', lane: 0, id: 'finished', remove: true },
  ]) {
    assert.equal(
      archiveCards(lanes, archive, request, () => assert.fail()),
      undefined
    );
  }
});

const archived = {
  id: 'hidden',
  data: { checkChar: '/', blockId: 'keep', titleRaw: '2026-12-29 | Same' },
};
const board = { id: 'owner.md', children: lanes, data: { archive: [...archive, archived] } };
const request = { boardId: board.id, card: { blockId: 'keep' }, laneId: 'finished', slot: 0 };

test('restoring to a completing lane leaves the archived item and its dates intact', () => {
  const restored = restoreCard(board, request);
  assert.equal(restored.lanes[1].children[0], archived);
  assert.deepEqual(restored.lanes[1].children, [archived, other]);
  assert.equal(restored.lanes[0], lanes[0]);
  assert.deepEqual(restored.archive, archive);
  assert.deepEqual(board.data.archive, [...archive, archived]);
  assert.equal(
    restoreCard(
      { ...board, children: restored.lanes, data: { archive: restored.archive } },
      request
    ),
    undefined
  );
  const withoutBlock = restoreCard(board, { ...request, card: { instanceId: 'old' }, slot: 1 });
  assert.equal(withoutBlock.lanes[1].children[1], archive[0]);
});

test('restore rejects stale ownership, ambiguous IDs, missing cards and invalid slots', () => {
  for (const change of [
    { boardId: 'display.md' },
    { laneId: 'gone' },
    { slot: -1 },
    { slot: 1.5 },
    { slot: 2 },
    { card: { blockId: 'missing' } },
    { card: { blockId: 'keep', instanceId: 'old' } },
  ])
    assert.equal(restoreCard(board, { ...request, ...change }), undefined);
  const copy = { ...archived, id: 'copy' };
  for (const conflict of [
    { ...board, data: { archive: [archived, copy] } },
    { ...board, children: [...lanes, lanes[1]] },
    { ...board, children: [...lanes, { id: 'extra', data: {}, children: [copy] }] },
    { ...board, data: { archive: [archived, { ...archived, data: { checkChar: 'x' } }] } },
  ])
    assert.equal(restoreCard(conflict, request), undefined);
});

test('only a positive whole archive limit discards earlier entries', () => {
  const items = [done, open, other];
  for (const limit of [undefined, -1, -2, 0, 3, 5, NaN, 1.5]) {
    assert.equal(limitArchive(items, limit), items);
  }
  assert.deepEqual(limitArchive(items, 2), [open, other]);
  assert.equal(items.length, 3);
});
