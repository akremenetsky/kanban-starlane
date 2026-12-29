import assert from 'node:assert/strict';
import { test } from 'node:test';

import { archiveCards } from '../../packages/core/dist/index.js';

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
