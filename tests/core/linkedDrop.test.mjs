import assert from 'node:assert/strict';
import { test } from 'node:test';

import { planLinkedDrop, resolveDisplayPath, toOwnSlot } from '../../packages/core/dist/index.js';

const card = (id, blockId) => ({ id, data: { blockId } });
const lane = (title, ...children) => ({ data: { title }, children });
const ref = (file, lane = 'A') => ({ file, lane });
function setup(sources = [ref('D2'), ref('D2')]) {
  const host = {
    data: {
      settings: {
        'linked-lanes': {
          A: { sources },
          B: { sources: [ref('D2', 'B')] },
        },
      },
    },
    children: [lane('A', card('own'), card('other')), lane('B', card('last')), lane('constructor')],
  };
  const boards = new Map([
    ['D2', { children: [lane('A', card('one'), card('two')), lane('B')] }],
    ['D3', { children: [lane('A', card('one'))] }],
  ]);
  const reserved = new Map([
    ['D2', new Set(['first'])],
    ['D3', new Set(['second'])],
  ]);
  const drop = (drag, slot) =>
    planLinkedDrop(
      host,
      boards,
      drag,
      slot,
      (file) => reserved.get(file),
      (used) => ['first', 'second', 'third'].find((id) => !used.has(id))
    );
  return { host, boards, drop, reserved };
}

test('repeated sources share one set of slots and resolve by owner file', () => {
  const { host, boards, drop } = setup();
  assert.deepEqual(resolveDisplayPath(host, [0, 3], boards), { file: 'D2', path: [0, 1] });
  assert.equal(resolveDisplayPath(host, [0, 4], boards), null);
  assert.deepEqual(toOwnSlot(host, [0, 4], boards), [0, 2]);
  assert.deepEqual(toOwnSlot(host, [0], boards), [0]);
  assert.deepEqual(drop([0, 0], [0]), {
    move: { file: null, from: [0, 0], to: [0, 2] },
    orders: { A: ['self', 'D2#^second', 'D2#^third', 'self'] },
    blockIds: [
      { file: 'D2', path: [0, 0], itemId: 'one', id: 'second' },
      { file: 'D2', path: [0, 1], itemId: 'two', id: 'third' },
    ],
  });
});

test('two files with matching runtime IDs reserve separately without mutating inputs', () => {
  const { host, boards, drop, reserved } = setup([ref('D2'), ref('D3')]);
  const snapshot = globalThis.structuredClone({ host, boards, reserved });
  const plan = drop([0, 4], [0, 1]);
  assert.equal(plan.move, null);
  assert.deepEqual(plan.orders.A, ['self', 'D3#^first', 'self', 'D2#^second', 'D2#^third']);
  assert.deepEqual({ host, boards, reserved }, snapshot);
});

test('cross-lane drops simulate a file move and assign IDs only where needed', () => {
  const { drop } = setup();
  assert.deepEqual(drop([0, 3], [1, 0]), {
    move: { file: 'D2', from: [0, 1], to: [1, 0] },
    blockIds: [{ file: 'D2', path: [1, 0], itemId: 'two', id: 'second' }],
    orders: { A: ['self', 'self'], B: ['D2#^second', 'self'] },
  });
  assert.equal(drop([0, 2], [2]), null);
  assert.deepEqual(drop([0, 0], [2]).orders, { A: ['self'] });
});

test('two views of one source lane cannot move the same card into its own second slot', () => {
  const { host, drop } = setup();
  host.data.settings['linked-lanes'].B.sources.push(ref('D2'));
  assert.equal(drop([0, 2], [1, 0]), null);
  assert.equal(drop([1, 2], [0]), null);
  assert.deepEqual(drop([0, 0], [1, 0]).move, { file: null, from: [0, 0], to: [1, 0] });
});

test('unresolved files and missing lanes keep their stored slots intact', () => {
  for (const missing of [ref('D4'), ref('D2', 'Unknown')]) {
    const { host, drop } = setup([ref('D2'), missing]);
    host.data.settings['linked-lanes'].A.order = ['self', 'D4#^old', 'self'];
    assert.deepEqual(drop([0, 1], [0, 0]), {
      move: { file: null, from: [0, 1], to: [0, 0] },
      orders: {},
      blockIds: [],
    });
  }
});

test('stale, negative and fractional positions cannot resolve or shift a drop', () => {
  const { host, boards, drop } = setup();
  for (const path of [[], [0, -1], [0, 1.5], [0, 1, 2], [0, 5], [8, 0]]) {
    assert.equal(resolveDisplayPath(host, path, boards), null);
    assert.equal(toOwnSlot(host, path, boards), null);
    assert.equal(drop(path, [0, 0]), null);
    assert.equal(drop([0, 0], path), null);
  }
});
