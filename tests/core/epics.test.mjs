import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  EPIC_COLORS,
  editEpics,
  epicProgress,
  epicSizes,
  nextEpicColor,
  resolveEpics,
} from '../../packages/core/dist/epics.js';

const card = (id, blockId = id) => ({ id, data: { blockId } });
const placed = (id, archived = false) => ({ item: card(id), archived });

test('resolve only live epics and the first claim of each member, retaining file metadata', () => {
  const stored = {
    missing: { color: 'red', cards: ['member'] },
    epic: { color: 'future', cards: ['member', 'member', 'other', 'gone'] },
    other: { color: 'purple', cards: ['member', 'archived', 'epic'] },
  };
  const before = JSON.stringify(stored);
  const member = placed('member');
  const archived = placed('archived', true);
  const duplicate = { item: card('duplicate', 'member'), archived: true };
  const { epics, memberOf } = resolveEpics(stored, [
    placed('other'),
    placed('epic'),
    member,
    duplicate,
    archived,
  ]);
  assert.deepEqual([...epics.keys()], ['epic', 'other']);
  assert.equal(epics.get('epic').color, 'blue');
  assert.equal(epics.get('other').color, 'purple');
  assert.deepEqual(epics.get('epic').members, [member]);
  assert.deepEqual(epics.get('other').members, [archived]);
  assert.deepEqual(
    [...memberOf],
    [
      ['member', 'epic'],
      ['archived', 'other'],
    ]
  );
  assert.equal(JSON.stringify(stored), before);
});

test('color selection breaks ties by palette order', () => {
  assert.equal(nextEpicColor([]), 'blue');
  assert.equal(nextEpicColor(['blue', 'green', 'purple']), 'orange');
  assert.equal(nextEpicColor([...EPIC_COLORS, 'blue']), 'green');
});

test('weights count only estimated cards and leave unestimated work in the total', () => {
  const progress = epicProgress(
    [
      { done: true, size: 'XL' },
      { done: true },
      { done: false, size: 'M' },
      { done: false, size: 'XL' },
    ],
    { XS: 1, S: 2, M: 3, L: 5, XL: 8 }
  );
  assert.deepEqual(progress, {
    done: 2,
    total: 4,
    weightDone: 8,
    weightTotal: 19,
    bySize: { M: { done: 0, total: 1 }, XL: { done: 1, total: 2 } },
  });
  assert.deepEqual(epicSizes(progress), ['M', 'XL']);
});

const ids = ['one', 'two', 'member', 'free'];
const initial = {
  one: { color: 'unknown', cards: ['member', 'gone', 'member'], future: 7 },
  two: { color: 'orange', cards: ['member'] },
  gone: { color: 'green', cards: ['other'] },
};

test('reassignment is exclusive and promotion removes old claims without cleaning dangling IDs', () => {
  const data = { epics: initial };
  const moved = editEpics(data, ids, { kind: 'join', id: 'member', epic: 'two' });
  assert.deepEqual(moved.one, { color: 'unknown', cards: ['gone'], future: 7 });
  assert.deepEqual(moved.two, { color: 'orange', cards: ['member'] });
  assert.equal(moved.gone, initial.gone);
  assert.equal(
    editEpics({ epics: moved }, ids, { kind: 'join', id: 'member', epic: 'two' }),
    undefined
  );
  const removed = editEpics({ epics: moved }, ids, { kind: 'leave', id: 'member' });
  assert.deepEqual(removed.two.cards, []);
  const promoted = editEpics(data, ids, { kind: 'mark', id: 'member' });
  assert.deepEqual(promoted.member, { color: 'green', cards: [] });
  assert.deepEqual(promoted.one.cards, ['gone']);
  assert.deepEqual(promoted.two.cards, []);
  assert.deepEqual(initial.one.cards, ['member', 'gone', 'member']);
});

test('mark, recolor and unmark retain all unrelated metadata', () => {
  assert.deepEqual(editEpics({}, ids, { kind: 'mark', id: 'free' }), {
    free: { color: 'blue', cards: [] },
  });
  const changed = editEpics({ epics: initial }, ids, { kind: 'color', id: 'one', color: 'pink' });
  assert.deepEqual(changed.one, { ...initial.one, color: 'pink' });
  assert.equal(changed.two, initial.two);
  assert.equal(
    editEpics({ epics: changed }, ids, { kind: 'color', id: 'one', color: 'pink' }),
    undefined
  );
  const plain = editEpics({ epics: changed }, ids, { kind: 'unmark', id: 'one' });
  assert.deepEqual(plain, { two: initial.two, gone: initial.gone });
});

test('malformed, ambiguous, missing or nested selections produce no change', () => {
  const data = { epics: initial };
  for (const action of [
    { kind: 'mark', id: 'one' },
    { kind: 'join', id: 'one', epic: 'two' },
    { kind: 'join', id: 'two', epic: 'two' },
    { kind: 'join', id: 'member', epic: 'one' },
    { kind: 'join', id: 'free', epic: 'gone' },
    { kind: 'join', id: 'gone', epic: 'one' },
    { kind: 'leave', id: 'free' },
    { kind: 'unmark', id: 'gone' },
    { kind: 'color', id: 'gone', color: 'pink' },
    { kind: 'color', id: 'one', color: 'future' },
  ])
    assert.equal(editEpics(data, ids, action), undefined);
  for (const action of [
    { kind: 'mark', id: 'free' },
    { kind: 'join', id: 'free', epic: 'one' },
    { kind: 'leave', id: 'member' },
    { kind: 'unmark', id: 'one' },
    { kind: 'color', id: 'two', color: 'pink' },
  ]) {
    assert.equal(editEpics({ ...data, epicsRaw: '' }, ids, action), undefined);
    assert.equal(editEpics(data, [...ids, action.id], action), undefined);
  }
  assert.equal(
    editEpics(data, [...ids, 'one'], { kind: 'join', id: 'free', epic: 'one' }),
    undefined
  );
});

test('an ambiguous existing owner cannot lose a card through removal, reassignment or promotion', () => {
  const data = { epics: initial };
  for (const action of [
    { kind: 'leave', id: 'member' },
    { kind: 'join', id: 'member', epic: 'two' },
    { kind: 'mark', id: 'member' },
  ]) {
    assert.equal(editEpics(data, [...ids, 'one'], action), undefined);
    assert.equal(editEpics(data, [...ids, 'two'], action), undefined);
  }
});

test('a stale membership cannot displace a newer assignment', () => {
  const data = { epics: initial };
  for (const action of [
    { kind: 'mark', id: 'member' },
    { kind: 'leave', id: 'member' },
    { kind: 'join', id: 'member', epic: 'two' },
  ]) {
    assert.equal(editEpics(data, ids, { ...action, expectedEpic: null }), undefined);
    assert.equal(editEpics(data, ids, { ...action, expectedEpic: 'two' }), undefined);
    assert.ok(editEpics(data, ids, { ...action, expectedEpic: 'one' }));
  }
  assert.equal(editEpics(data, ids, { kind: 'mark', id: 'free', expectedEpic: 'one' }), undefined);
  assert.ok(editEpics(data, ids, { kind: 'mark', id: 'free', expectedEpic: null }));
});
