import assert from 'node:assert/strict';
import { test } from 'node:test';

import { deleteEntry, pruneCardReferences } from '../../packages/core/dist/index.js';

const card = (id) => ({ id, data: { blockId: id } });
const lanes = [
  { id: 'first', children: [card('a'), card('b')] },
  { id: 'second', children: [card('c')] },
];
const untouched = { type: 'future', card: 'missing', extra: 'keep' };
const data = {
  archive: [card('archived')],
  history: { a: [{ type: 'edited' }], b: [], missing: [], archived: [] },
  relations: {
    a: [{ card: 'c' }],
    b: [{ card: 'c' }],
    c: [{ card: 'a' }, untouched],
    archived: [{ card: 'b' }],
  },
  epics: {
    a: { cards: ['archived'] },
    c: { cards: ['a', 'missing', 'archived'], extra: true },
    missing: { cards: ['a'] },
  },
};
const before = { children: lanes, data };

test('delete requires the selected card or list and shares untouched branches', () => {
  for (const [path, id] of [
    [[0], 'second'],
    [[0, 0], 'b'],
    [[0, 2], 'b'],
    [[0, 0, 0], 'a'],
    [[], 'a'],
    [[2], 'first'],
  ]) {
    assert.equal(deleteEntry(lanes, path, id), lanes);
  }
  const children = deleteEntry(lanes, [0, 0], 'a');
  assert.equal(children[0].children[0], lanes[0].children[1]);
  assert.equal(children[1], lanes[1]);
  assert.equal(lanes[0].children.length, 2);
});

test('list deletion removes only departing IDs, preserving unknown data and empty epics', () => {
  const children = deleteEntry(lanes, [0], 'first');
  const next = pruneCardReferences(before, { children, data }, true);
  assert.deepEqual(next.data.history, { missing: [], archived: [] });
  assert.deepEqual(next.data.relations, { c: [untouched] });
  assert.deepEqual(next.data.epics, {
    c: { cards: ['missing', 'archived'], extra: true },
    missing: { cards: [] },
  });
  assert.equal(next.data.archive, data.archive);
  assert.equal(data.epics.c.cards.length, 3);
  assert.equal(data.relations.c.length, 2);
  assert.equal(data.history.a.length, 1);
});

test('moving to the archive or retaining another occurrence leaves the ID live', () => {
  const children = deleteEntry(lanes, [0, 0], 'a');
  const archived = { children, data: { ...data, archive: [...data.archive, card('a')] } };
  assert.equal(pruneCardReferences(before, archived, true), archived);
  const duplicate = { children: [...lanes, { id: 'extra', children: [card('a')] }], data };
  assert.equal(pruneCardReferences(duplicate, before, true), before);
});

test('history disabled and raw metadata blocks survive cleanup independently', () => {
  const children = deleteEntry(lanes, [0, 0], 'a');
  const disabled = pruneCardReferences(before, { children, data }, false);
  assert.equal(disabled.data.history, data.history);
  assert.deepEqual(disabled.data.relations.c, [untouched]);
  assert.deepEqual(disabled.data.epics.c.cards, ['missing', 'archived']);
  for (const field of ['epics', 'relations', 'history']) {
    const input = { children, data: { ...data, [field + 'Raw']: 'unreadable' } };
    const output = pruneCardReferences(before, input, true);
    assert.equal(output.data[field], data[field]);
    assert.equal(output.data[field + 'Raw'], 'unreadable');
    assert.notEqual(output.data, data);
  }
});

test('a recurring successor replaces only the transferred card at its original slot', () => {
  const replacement = card('next');
  const next = deleteEntry(lanes, [0, 0], 'a', replacement);
  assert.deepEqual(next[0].children, [replacement, lanes[0].children[1]]);
  assert.equal(next[1], lanes[1]);
  assert.equal(deleteEntry(lanes, [0, 1], 'a', replacement), lanes);
  assert.equal(deleteEntry(lanes, [0], 'first', replacement), lanes);
  assert.equal(lanes[0].children[0].id, 'a');
});
