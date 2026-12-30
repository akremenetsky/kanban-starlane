import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  RELATION_KINDS,
  addRelation,
  indexRelations,
  isActiveBlocker,
  removeRelation,
  wouldCreateBlockingCycle,
} from '../../packages/core/dist/index.js';

const card = (id, blockId = id, checkChar = ' ') => ({
  id,
  data: { blockId, checkChar, checked: checkChar !== ' ', titleRaw: 'Same title' },
});
const blocks = { type: 'blocks', outgoing: true };
const blockedBy = { ...blocks, outgoing: false };
const related = { type: 'relates-to', outgoing: true };
const edge = (card, type = 'blocks') => ({ type, card });
const a = card('a');
const b = card('b');
const c = card('c');
const ids = ['a', 'b', 'c', 'd'];
const present = new Set(ids);

test('adding or removing a relation requires two present, unique endpoints', () => {
  const stored = { a: [edge('b')] };
  for (const invalid of [['a'], ['b'], ['a', 'a', 'b'], ['a', 'b', 'b'], [undefined]]) {
    assert.equal(addRelation(stored, 'a', blockedBy, 'b', invalid), stored);
    assert.equal(removeRelation(stored, 'a', stored.a[0], invalid), stored);
  }
});

test('incoming and symmetric relations deduplicate without losing unrelated metadata', () => {
  const original = { b: [{ type: 'unknown', card: 'a', details: 4 }, edge('missing')] };
  const stored = addRelation(original, 'a', blockedBy, 'b', ids);
  assert.deepEqual(stored.b, [...original.b, edge('a')]);
  assert.equal(original.b.length, 2);
  assert.equal(addRelation(stored, 'b', blocks, 'a', ids), stored);
  assert.equal(addRelation(stored, 'a', blocks, 'a', ids), stored);
  assert.equal(addRelation(stored, '', blocks, 'b', ids), stored);
  assert.equal(addRelation(stored, 'a', { type: 'other', outgoing: true }, 'b', ids), stored);
  const both = addRelation(stored, 'a', related, 'b', ids);
  assert.equal(addRelation(both, 'b', related, 'a', ids), both);
  assert.equal(both.b, stored.b);
  assert.equal(removeRelation(both, 'b', original.b[0], ids), both);
  assert.equal(removeRelation(both, 'b', edge('a'), ids), both);
  const removed = removeRelation(both, 'b', stored.b[2], ids);
  assert.deepEqual(removed.b, original.b);
  assert.equal(removed.b[0], original.b[0]);
  assert.deepEqual(removeRelation(removed, 'a', both.a[0], ids), original);
});

test('literal block IDs cannot read inherited keys or modify the object prototype', () => {
  const ids = ['__proto__', 'constructor'];
  const stored = addRelation({}, '__proto__', blocks, 'constructor', ids);
  assert.deepEqual(Object.keys(stored), ['__proto__']);
  assert.deepEqual(stored.__proto__, [edge('constructor')]);
  assert.equal(Object.getPrototypeOf(stored), Object.prototype);
  assert.deepEqual(removeRelation(stored, '__proto__', stored.__proto__[0], ids), {});
});

test('direct and transitive blocking cycles respect direction without changing stored links', () => {
  const chain = { a: [edge('b')], b: [edge('c')] };
  assert.equal(wouldCreateBlockingCycle(chain, 'b', blocks, 'a', present), true);
  assert.equal(wouldCreateBlockingCycle(chain, 'a', blockedBy, 'c', present), true);
  assert.equal(wouldCreateBlockingCycle(chain, 'c', blocks, 'a', present), true);
  assert.equal(wouldCreateBlockingCycle(chain, 'a', blocks, 'c', present), false);
  assert.equal(wouldCreateBlockingCycle(chain, 'c', related, 'a', present), false);
  // Older boards and existing UI actions can contain cycles. Traversal must still terminate.
  const cyclic = addRelation(chain, 'c', blocks, 'a', ids);
  assert.deepEqual(cyclic.c, [edge('a')]);
  assert.equal(wouldCreateBlockingCycle(cyclic, 'd', blocks, 'a', present), false);
  const broken = { a: [edge('missing'), edge('b', 'depends-on')], missing: [edge('b')] };
  assert.equal(wouldCreateBlockingCycle(broken, 'b', blocks, 'a', present), false);
  assert.equal(wouldCreateBlockingCycle(broken, 'missing', blocks, 'a', present), false);
});

test('relation views keep outgoing order, include the reverse side and ignore unsupported records', () => {
  const stored = {
    a: [edge('b'), edge('missing'), edge('c', 'unknown'), edge('c', 'relates-to'), edge('a')],
    b: [edge('a', 'depends-on')],
    missing: [edge('a')],
  };
  const index = indexRelations(
    [a, b, c].map((item) => ({ item, laneIndex: 0, laneTitle: 'Todo' })),
    stored
  );
  const summary = (id) => index.get(id).map((r) => [r.type, r.outgoing, r.other.id]);
  assert.deepEqual(summary('a'), [
    ['blocks', true, 'b'],
    ['relates-to', true, 'c'],
    ['depends-on', false, 'b'],
  ]);
  assert.deepEqual(summary('b'), [
    ['depends-on', true, 'a'],
    ['blocks', false, 'a'],
  ]);
  assert.deepEqual(summary('c'), [['relates-to', true, 'a']]);
  assert.equal(index.get('c')[0].relation, stored.a[3]);
  assert.equal(index.get('c')[0].owner, 'a');
  assert.equal(index.get('c')[0].laneTitle, 'Todo');
  assert.equal(index.has('missing'), false);
  assert.equal(RELATION_KINDS.length, 9);
});

test('only incoming blocks count, using the owner’s done marks and archive policy', () => {
  const positions = [
    { item: a, laneIndex: 0 },
    { item: card('partial', 'partial', '/'), laneIndex: -1 },
    { item: card('done', 'done', 'D'), laneIndex: 1 },
    { item: b, laneIndex: 0 },
  ];
  const stored = { partial: [edge('a')], done: [edge('a')], b: [edge('a', 'depends-on')] };
  const blockers = (separateArchive) =>
    indexRelations(positions, stored, {
      separateArchive,
      doneMarks: ['D'],
    })
      .get('a')
      .filter(isActiveBlocker)
      .map((r) => r.other.id);
  assert.deepEqual(blockers(false), []);
  assert.deepEqual(blockers(true), ['partial']);
  assert.equal(isActiveBlocker(indexRelations(positions, stored).get('partial')[0]), false);
});
