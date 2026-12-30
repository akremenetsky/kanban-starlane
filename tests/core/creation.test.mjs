import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  duplicateEntry,
  insertCards,
  insertPreparedCards,
  splitCard,
} from '../../packages/core/dist/index.js';

const card = { id: 'source', data: { blockId: 'original', checkChar: '/', titleRaw: 'Same' } };
const lanes = [
  { id: 'todo', children: [card] },
  { id: 'empty', children: [] },
];

test('create in order without taking a reserved or repeated block ID', () => {
  const first = { ...card, id: '1' },
    second = { id: '2', data: { blockId: 'available' } },
    third = { ...second, id: '3' };
  const reserved = new Set(['original']);
  const allocate = (used) => 'fresh' + used.size;
  const result = insertCards(lanes, 0, 0, [first, second, third], reserved, allocate);
  assert.deepEqual(
    result[0].children.map((i) => i.data.blockId),
    ['fresh2', 'available', 'fresh3', 'original']
  );
  assert.equal(result[1], lanes[1]);
  assert.equal(first.data.blockId, 'original');
  assert.equal(reserved.size, 1);
  assert.equal(insertCards(lanes, 1, 1, [first], reserved, allocate), lanes);
  assert.equal(insertCards(lanes, 0, 1, [first], reserved, allocate)[0].children[0], card);
});

test('copy cards and lists before their source with independent IDs', () => {
  let id = 0;
  const allocate = () => String(++id);
  const copy = duplicateEntry(lanes, [0, 0], allocate);
  assert.equal(copy[0].children[1], card);
  assert.deepEqual(copy[0].children[0], { id: '1', data: { checkChar: '/', titleRaw: 'Same' } });
  const batch = duplicateEntry(lanes, [0], allocate);
  assert.equal(batch[1], lanes[0]);
  assert.notEqual(batch[0].id, lanes[0].id);
  assert.notEqual(batch[0].children[0].id, card.id);
  assert.equal(batch[0].children[0].data.blockId, undefined);
  assert.equal(duplicateEntry(lanes, [0, 1], allocate), lanes);
  assert.equal(card.data.blockId, 'original');
});

test('split reads current text once and gives the remaining lines independent identities', () => {
  const original = { ...card, data: { ...card.data, titleRaw: 'One\r\n Two \n\nThree' } };
  const source = [{ ...lanes[0], children: [original] }];
  const host = {
    edit: (item, titleRaw) => ({ ...item, data: { ...item.data, titleRaw } }),
    create: (titleRaw, checkChar) => ({ id: titleRaw, data: { titleRaw, checkChar } }),
    reserved: new Set(['original']),
    allocate: () => assert.fail(),
  };
  const next = splitCard(source, [0, 0], original.id, host);
  assert.deepEqual(
    next[0].children.map((i) => [i.id, i.data.blockId, i.data.checkChar, i.data.titleRaw]),
    [
      ['source', 'original', '/', 'One'],
      ['Two', undefined, ' ', 'Two'],
      ['Three', undefined, ' ', 'Three'],
    ]
  );
  assert.equal(splitCard(next, [0, 0], original.id, host), next);
  assert.equal(splitCard(source, [0, 0], 'missing', host), source);
  assert.equal(source[0].children.length, 1);
});

test('a prepared arrival keeps its assigned ID and a bad slot never allocates', () => {
  const incoming = { id: 'ready', data: { blockId: 'kept' } };
  for (const path of [[0], [0, 1, 0], [2, 0], [0, 2], [0, -1], [0, 0.5]]) {
    assert.equal(insertPreparedCards(lanes, path, [incoming]), lanes);
  }
  assert.equal(
    insertCards(lanes, 0, 2, [card], new Set(['original']), () => assert.fail()),
    lanes
  );
  const next = insertPreparedCards(lanes, [0, 1], [incoming]);
  assert.equal(next[0].children[1], incoming);
  assert.equal(next[1], lanes[1]);
});
