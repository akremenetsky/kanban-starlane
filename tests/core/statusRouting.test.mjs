import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyCardStatus, statusOccurrences } from '../../packages/core/dist/index.js';

const card = (id, checkChar = ' ', blockId, titleRaw = id) => ({
  id,
  data: { checkChar, blockId, titleRaw },
});
const lane = (title, children, shouldMarkItemsComplete = false) => ({
  data: { title, shouldMarkItemsComplete },
  children,
});
const original = card('source', ' ', 'persistent');
const before = card('first');
const after = card('last');
const shipped = card('delivered', 'x');
const board = (item = original) => [
  lane('Doing', [before, item, after]),
  lane('Done', [shipped], true),
  lane('Other', []),
];
const path = [0, 1];
const options = { doneMarks: ['x', 'D', '✅'], destination: 'Done' };
const noCall = () => assert.fail('stale selection reached the host');
const apply = (lanes, result, config = options) =>
  applyCardStatus(lanes, path, lanes[0].children[1], { ...config, resolve: () => result });
const replace = (mark) => ({ items: [card('rebuilt', mark)], original: 0 });

test('reject stale identities, changed marks and invalid paths before resolving a status', () => {
  const lanes = board();
  for (const invalid of [[], [0], [0, 1, 0], [2, 1], [0, -1], [0, 1.5], ['0', 1], [NaN, 1]]) {
    assert.equal(applyCardStatus(lanes, invalid, original, { ...options, resolve: noCall }), lanes);
  }
  for (const stale of [
    card('other', ' ', 'persistent'),
    card('source', '/', 'persistent'),
    card('source', ' ', 'old'),
  ]) {
    assert.equal(applyCardStatus(lanes, path, stale, { ...options, resolve: noCall }), lanes);
  }
  const anonymous = board(card('source'));
  assert.equal(
    applyCardStatus(anonymous, path, original, { ...options, resolve: noCall }),
    anonymous
  );
});

test('pass the live text and a newly assigned ID to the host once, then ignore a replay', () => {
  const rendered = card('source');
  const live = card('source', ' ', 'assigned', 'Revised text');
  const lanes = board(live);
  let calls = 0;
  const resolve = (item) => {
    calls++;
    assert.equal(item, live);
    return { items: [card('new', '/', 'wrong', item.data.titleRaw)], original: 0 };
  };
  const result = applyCardStatus(lanes, path, rendered, { ...options, resolve });
  assert.deepEqual(result[0].children[1], card('source', '/', 'assigned', 'Revised text'));
  assert.equal(applyCardStatus(result, path, rendered, { ...options, resolve }), result);
  assert.equal(calls, 1);
  assert.equal(result[1], lanes[1]);
  assert.equal(lanes[0].children[1], live);
});

test('only the original occurrence keeps identity and moves, regardless of recurrence order', () => {
  for (const index of [0, 1, 2]) {
    const lanes = board(card('source', '/', 'persistent'));
    const items = [card('next', ' ', 'persistent'), card('later', ' ', 'another')];
    items.splice(index, 0, card('rebuilt', 'D', 'copied', 'Today ✅'));
    const snapshot = items.map((item) => ({ ...item, data: { ...item.data } }));
    const next = apply(lanes, { items, original: index });
    assert.deepEqual(
      next[0].children.map((item) => item.id),
      ['first', 'next', 'later', 'last']
    );
    for (const item of next[0].children.slice(1, 3)) assert.equal(item.data.blockId, undefined);
    assert.deepEqual(next[1].children, [card('source', 'D', 'persistent', 'Today ✅'), shipped]);
    assert.equal(next[2], lanes[2]);
    assert.equal(next[0].children[0], before);
    assert.deepEqual(items, snapshot);
    assert.equal(lanes[0].children.length, 3);
    assert.equal(
      applyCardStatus(next, path, lanes[0].children[1], { ...options, resolve: noCall }),
      next
    );
  }
});

test('an anonymous card and its successor stay anonymous without a history allocator', () => {
  const lanes = board(card('source'));
  const result = apply(lanes, {
    items: [card('copy', ' ', 'pasted'), card('new', '✅', 'pasted')],
    original: 1,
  });
  assert.equal(result[1].children[0].id, 'source');
  assert.equal(result[1].children[0].data.blockId, undefined);
  assert.equal(result[0].children[1].data.blockId, undefined);
});

test('keep the slot on reopen, changes between done marks and unresolvable destinations', () => {
  for (const [previous, mark] of [
    ['x', ' '],
    ['x', 'D'],
    [' ', '/'],
  ]) {
    const lanes = board(card('source', previous, 'persistent'));
    const next = apply(lanes, replace(mark));
    assert.equal(next[0].children[1].data.checkChar, mark);
    assert.equal(next[1], lanes[1]);
  }
  for (const lanes of [
    board().slice(0, 1),
    [...board(), lane('Done', [])],
    [board()[0], lane('Done', [])],
    [lane('Done', [before, original, after], true)],
  ]) {
    const next = apply(lanes, replace('x'));
    assert.equal(next[0].children[1].data.checkChar, 'x');
    assert.equal(next[0].children[0], before);
  }
});

test('a same-mark result can update the text once but cannot create a successor', () => {
  const lanes = board();
  const changed = card('new', ' ', undefined, 'New text');
  assert.equal(apply(lanes, { items: [original], original: 0 }), lanes);
  assert.equal(apply(lanes, { items: [changed, card('repeat')], original: 0 }), lanes);
  const next = apply(lanes, { items: [changed], original: 0 });
  assert.deepEqual(next[0].children[1], card('source', ' ', 'persistent', 'New text'));
  assert.equal(next[1], lanes[1]);
});

test('invalid host results never delete the original or insert partial replacements', () => {
  const lanes = board();
  const done = card('done', 'x');
  for (const result of [
    undefined,
    { items: [], original: 0 },
    ...[-1, 0.5, 1, '0'].map((index) => ({ items: [done], original: index })),
    { items: [done, undefined], original: 0 },
    { items: [done, card('')], original: 0 },
    { items: [done, card('source')], original: 0 },
    { items: [done, card('delivered')], original: 0 },
    { items: [done, card('repeat'), card('repeat')], original: 0 },
    ...['', ']', '\n', null].map(replace),
  ])
    assert.equal(apply(lanes, result), lanes);
});

test('manual moves can normalize a repeat without applying automatic routing', () => {
  const done = card('generated', '✅', 'copy');
  const repeat = card('tomorrow', ' ', 'persistent');
  const result = statusOccurrences(original, { items: [repeat, done], original: 1 });
  assert.equal(result[0].id, 'tomorrow');
  assert.equal(result[0].data.blockId, undefined);
  assert.deepEqual(result[1], card('source', '✅', 'persistent', 'generated'));
  assert.equal(statusOccurrences(original, { items: [done, original], original: 0 }), undefined);
  assert.equal(statusOccurrences(original, undefined), undefined);
});
