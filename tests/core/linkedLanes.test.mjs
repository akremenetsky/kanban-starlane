import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  SELF_TOKEN,
  cardRef,
  laneEntries,
  mergeLane,
  readLinkedLanes,
  refFile,
  removeOwnSlot,
  renameLinkedLane,
  renameLinkedSourceLane,
  resolveLaneSources,
  retargetLinkedFile,
  setLaneSources,
  setLinkedOrders,
} from '../../packages/core/dist/index.js';

const card = (id, blockId) => ({ id, data: { blockId } });
const lane = (title, children) => ({ data: { title }, children });
const file = 'Things#^old/Work.md';
const other = 'Home.md';
const work = { file, lane: 'Work' };
const home = { file: other, lane: 'Home' };
const own = [card('first'), card('last')];
const a = card('a', 'shared');
const b = card('b', 'b');
const c = card('c', 'shared');
const ids = (entries) => entries.map(({ item }) => item.id);
const aRef = cardRef(file, 'shared');
const bRef = cardRef(file, 'b');
const cRef = cardRef(other, 'shared');

test('stored slots follow source file order and ignore repeated, missing and excess tokens', () => {
  const sources = [
    { file, items: [a, b] },
    { file: other, items: [c] },
  ];
  assert.deepEqual(ids(mergeLane(own, sources)), ['first', 'last', 'a', 'b', 'c']);
  const order = Object.freeze([bRef, 'self', bRef, 'missing', cRef, aRef, 'self', 'self']);
  const entries = mergeLane(own, sources, order);
  assert.deepEqual(ids(entries), ['a', 'first', 'c', 'b', 'last']);
  assert.deepEqual(
    entries.map((e) => e.source),
    [file, null, other, file, null]
  );
  assert.equal(entries[0].item, a);
  assert.equal(entries[1].item, own[0]);
});

test('place new cards beside neighbours, respecting temporary IDs without mutation', () => {
  const fresh = card('new');
  const linked = [{ file, items: [card('before'), a, fresh, b] }];
  const order = [aRef, SELF_TOKEN, cardRef(file, 'temporary'), bRef];
  assert.deepEqual(ids(mergeLane(own, linked, order)), [
    'before',
    'a',
    'new',
    'first',
    'last',
    'b',
  ]);
  const preview = mergeLane(own, linked, order, (item) =>
    item === fresh ? 'temporary' : item.data.blockId
  );
  assert.deepEqual(ids(preview), ['before', 'a', 'first', 'last', 'new', 'b']);
  assert.equal(fresh.data.blockId, undefined);
});

test('resolve each source lane once, skipping missing files and using the first matching title', () => {
  const next = card('next', 'n');
  const boards = new Map([
    [file, { children: [lane('Work', [a]), lane('Work', [b]), lane('Next', [next])] }],
  ]);
  const sources = [home, work, { file, lane: 'Gone' }, work, { file, lane: 'Next' }];
  const config = { sources, order: [cRef, 'self', aRef] };
  assert.deepEqual(resolveLaneSources(config, boards), [
    { file, laneIndex: 0, items: [a] },
    { file, laneIndex: 2, items: [next] },
  ]);
  const host = {
    children: [lane('Today', own)],
    data: { settings: { 'linked-lanes': { Today: config } } },
  };
  assert.equal(laneEntries(host, 0, new Map()), null);
  assert.equal(laneEntries(host, 1, boards), null);
  assert.deepEqual(ids(laneEntries(host, 0, boards)), ['first', 'last', 'a', 'next']);
  assert.deepEqual(config.order, [cRef, 'self', aRef]);
});

test('source and file changes preserve unrelated lanes and order tokens', () => {
  const linked = {
    Work: { sources: [work, home], order: [aRef, SELF_TOKEN, cRef] },
    Today: { sources: [home] },
  };
  assert.equal(refFile(aRef), file);
  assert.equal(refFile(SELF_TOKEN), '');
  assert.equal(renameLinkedLane(linked, 'Work', 'Today'), linked);
  assert.equal(renameLinkedLane(linked, 'Work', 'New').New, linked.Work);
  assert.equal(retargetLinkedFile(linked, 'Absent.md', 'Elsewhere.md'), linked);
  const next = retargetLinkedFile(linked, file, 'Next.md');
  assert.equal(next.Today, linked.Today);
  assert.deepEqual(next.Work.order, [cardRef('Next.md', 'shared'), 'self', cRef]);
  const renamed = renameLinkedSourceLane(linked, file, 'Work', 'Doing');
  assert.equal(renamed.Work.order, linked.Work.order);
  assert.deepEqual(renamed.Work.sources, [{ file, lane: 'Doing' }, home]);
  assert.deepEqual(setLaneSources(linked, 'Work', [home]).Work, {
    sources: [home],
    order: ['self', cRef],
  });
  assert.deepEqual(setLaneSources(linked, 'Work', []), { Today: linked.Today });
});

test('read hand-edited settings without retaining malformed sources or tokens', () => {
  assert.deepEqual(readLinkedLanes({ 'linked-lanes': [] }), {});
  const settings = {
    'linked-lanes': {
      Empty: { sources: [null, { file, lane: '' }] },
      Invalid: { sources: 'bad' },
      Today: { sources: [work, 42, { file: '', lane: 'Work' }], order: ['self', '', null, aRef] },
    },
  };
  assert.deepEqual(readLinkedLanes(settings), {
    Today: { sources: [work], order: ['self', aRef] },
  });
});

test('titles matching inherited properties remain ordinary settings keys after renames', () => {
  const initial = setLaneSources({}, '__proto__', [work]);
  const linked = readLinkedLanes({ 'linked-lanes': initial });
  assert.deepEqual(linked, { ['__proto__']: { sources: [work] } });
  assert.equal(Object.getPrototypeOf(linked), Object.prototype);
  const renamed = renameLinkedLane(linked, '__proto__', 'constructor');
  assert.deepEqual(renamed, { constructor: { sources: [work] } });
  assert.equal(renameLinkedLane(renamed, 'toString', 'New'), renamed);
  const moved = retargetLinkedFile(linked, file, 'Elsewhere.md');
  assert.deepEqual(moved['__proto__'].sources, [{ file: 'Elsewhere.md', lane: 'Work' }]);
});

test('release just the departing own slot and preserve existing orders on replay', () => {
  const sources = [{ file: 'Work.md', lane: 'Tasks' }];
  const order = ['self', 'Work.md#^task', 'self'];
  const linked = { A: { sources, order }, B: { sources } };
  assert.equal(setLinkedOrders(linked, { A: [...order], unknown: [] }), linked);
  assert.equal(removeOwnSlot(linked, 'A', 2), linked);
  const result = removeOwnSlot(linked, 'A', 0);
  assert.deepEqual(result.A.order, ['Work.md#^task', 'self']);
  assert.equal(result.B, linked.B);
  assert.deepEqual(linked.A.order, ['self', 'Work.md#^task', 'self']);
});
