import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addLane,
  insertLane,
  insertLaneAt,
  moveLane,
  sortLane,
  updateLane,
} from '../../packages/core/dist/index.js';

const lane = (id) => ({ id, data: { title: 'Inbox', maxItems: 2 }, children: [] });
const first = lane('first');
const second = lane('second');
const added = lane('new');
const lanes = [first, second];

test('add and insert preserve order and use a live anchor even for identical headings', () => {
  assert.deepEqual(addLane(lanes, added), [first, second, added]);
  assert.deepEqual(insertLane(lanes, [0], first, 'before', added), [added, first, second]);
  assert.deepEqual(insertLane(lanes, [0], first, 'after', added), [first, added, second]);
  assert.equal(addLane(lanes, first), lanes);
  assert.equal(insertLane(lanes, [0], first, 'before', second), lanes);
  assert.deepEqual(lanes, [first, second]);
});

test('a stale path never redirects a list operation to a neighbor', () => {
  for (const path of [[], [0, 0], [1], [2], [-1], [0.5], ['0']]) {
    assert.equal(insertLane(lanes, path, first, 'after', added), lanes);
    assert.equal(updateLane(lanes, path, first, { title: 'Changed' }), undefined);
    assert.equal(
      sortLane(lanes, path, first, () => assert.fail('stale sort')),
      lanes
    );
  }
});

test('only the touched fields can conflict, with heading and limit checked together', () => {
  const current = {
    ...first,
    data: { ...first.data, description: 'Updated', sorted: 'date', shouldMarkItemsComplete: true },
    children: [{ id: 'fresh' }],
  };
  const before = [current, second];
  const updated = updateLane(before, [0], first, { title: 'Ready', maxItems: 4 });
  assert.equal(updated[1], second);
  assert.equal(updated[0].children, current.children);
  assert.deepEqual(updated[0].data, { ...current.data, title: 'Ready', maxItems: 4 });
  assert.equal(updateLane(updated, [0], first, { title: 'Ready', maxItems: 4 }), updated);
  assert.equal(updateLane(before, [0], first, { description: 'Older' }), undefined);
  assert.equal(updateLane(before, [0], first, { shouldMarkItemsComplete: false }), undefined);
  assert.equal(updateLane(before, [0], first, { sorted: 'title' }), before);
  const renamed = updateLane(before, [0], first, { title: 'Renamed' });
  assert.equal(updateLane(renamed, [0], first, { maxItems: 7 }), undefined);
  const limited = updateLane(before, [0], first, { maxItems: 5 });
  assert.equal(updateLane(limited, [0], first, { title: 'Stale' }), undefined);
  const cleared = updateLane(limited, [0], current, { description: undefined });
  assert.equal(cleared[0].data.description, undefined);
  assert.equal(cleared[0].data.maxItems, 5);
  assert.equal(current.data.title, 'Inbox');
});

test('sort accepts only a permutation of live cards and can update direction alone', () => {
  const current = { ...first, children: [{ id: 'a' }, { id: 'b' }] };
  const before = [current, second];
  const next = sortLane(before, [0], first, (live) => ({
    children: live.children.slice().reverse(),
    sorted: 'title',
  }));
  assert.deepEqual(
    next[0].children.map((c) => c.id),
    ['b', 'a']
  );
  assert.equal(next[1], second);
  assert.equal(next[0].data.sorted, 'title');
  const direction = sortLane(next, [0], first, (live) => ({
    children: live.children.slice(),
    sorted: 0,
  }));
  assert.equal(direction[0].children, next[0].children);
  assert.equal(direction[0].data.sorted, 0);
  const [a, b] = current.children;
  for (const children of [[a, a], [a], [a, b, b], [a, { ...b }]])
    assert.equal(
      sortLane(before, [0], first, () => ({ children, sorted: 'other' })),
      before
    );
});

test('an in-place sort cannot mutate the current list or hide the order change', () => {
  const initial = { ...first, children: Object.freeze([{ id: 'a' }, { id: 'b' }]) };
  const next = sortLane([initial], [0], first, (live) => ({
    children: live.children.reverse(),
    sorted: 'desc',
  }));
  assert.deepEqual(
    initial.children.map((c) => c.id),
    ['a', 'b']
  );
  assert.deepEqual(
    next[0].children.map((c) => c.id),
    ['b', 'a']
  );
});

test('list drops use pre-removal slots and reject stale or repeated gestures', () => {
  const all = [...lanes, added];
  assert.deepEqual(moveLane(all, [0], first, [3]), [second, added, first]);
  assert.deepEqual(moveLane(all, [2], added, [0]), [added, first, second]);
  for (const slot of [[], [1], [2], [3, 0], [-1], [4], [0.5], ['0']]) {
    assert.equal(moveLane(all, [1], second, slot), all);
  }
  assert.equal(moveLane(all, [1], { ...second }, [0]), all);
  assert.equal(moveLane(all, [1, 0], second, [0]), all);
  assert.deepEqual(all, [first, second, added]);
});

test('a list transfer cannot overwrite a lane, duplicate an instance or clamp a bad slot', () => {
  assert.deepEqual(insertLaneAt(lanes, [1], added), [first, added, second]);
  assert.equal(insertLaneAt(lanes, [1], second), lanes);
  for (const slot of [[], [0, 0], [-1], [3], [1.5], ['0']]) {
    assert.equal(insertLaneAt(lanes, slot, added), lanes);
  }
});
