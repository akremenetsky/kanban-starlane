import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  linkedMenuLane,
  menuMoveSlot,
  moveCard,
  selectedMoveCard,
} from '../../packages/core/dist/index.js';

const card = (id, blockId) => ({ id, data: { titleRaw: id, checkChar: ' ', blockId } });
const selected = card('selected', 'original');
const lane = (id, title, children = []) => ({ id, data: { title }, children });
const todo = lane('one', 'Todo', [card('first'), selected, card('last')]);
const other = lane('two', 'Other', [card('next')]);
const lanes = [todo, other];
const path = [0, 1];

test('resolve either edge once, preserving intervening cards and rejecting a repeated click', () => {
  for (const edge of ['top', 'bottom']) {
    const slot = menuMoveSlot(lanes, path, selected, edge);
    assert.deepEqual(slot, [0, edge === 'top' ? 0 : 3]);
    const moved = moveCard(lanes, path, slot);
    assert.equal(moved[0].children[edge === 'top' ? 0 : 2], selected);
    assert.equal(menuMoveSlot(moved, path, selected, edge), undefined);
    assert.equal(moved[1], other);
  }
});

test('menu moves require the displayed source identity, text, status and position', () => {
  for (const invalid of [[], [0], [0, 1, 1], [0, '1'], [0, -1], [1, 0]]) {
    assert.equal(selectedMoveCard(lanes, invalid, selected), undefined);
  }
  for (const stale of [
    card('other', 'original'),
    card('selected', 'stale'),
    { ...selected, data: { ...selected.data, titleRaw: 'old' } },
    { ...selected, data: { ...selected.data, checkChar: '/' } },
  ]) {
    assert.equal(selectedMoveCard(lanes, path, stale), undefined);
  }
  assert.equal(selectedMoveCard(lanes, path, card('selected')), selected);
});

test('follow a reordered target but never substitute a renamed or replaced lane', () => {
  const reordered = [todo, lane('middle', 'Middle'), other];
  assert.deepEqual(menuMoveSlot(reordered, path, selected, 'bottom', other), [2, 1]);
  for (const invalid of [todo, lane('lost', 'Other'), lane('two', 'Renamed')]) {
    assert.equal(menuMoveSlot(lanes, path, selected, 'top', invalid), undefined);
  }
});

test('a linked target still needs the same file, link, and unique live lane', () => {
  const file = 'Next.md';
  const target = { file, lane: 'Other', laneId: 'two' };
  const links = [{ file, lane: 'Other' }];
  assert.equal(linkedMenuLane(links, lanes, file, target), 1);
  assert.equal(linkedMenuLane(links, [...lanes].reverse(), file, target), 0);
  assert.equal(linkedMenuLane([], lanes, file, target), -1);
  assert.equal(linkedMenuLane(links, lanes, 'Wrong.md', target), -1);
  assert.equal(linkedMenuLane(links, [lane('new', 'Other')], file, target), -1);
  assert.equal(linkedMenuLane(links, [...lanes, lane('new', 'Other')], file, target), -1);
});
