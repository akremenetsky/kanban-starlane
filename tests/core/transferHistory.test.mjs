import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  hasSharedCardHistory,
  prepareCardTransfer,
  recordCardHistory,
  reservedBlockIds,
  withFreeBlockId,
} from '../../packages/core/dist/index.js';

const move = {
  at: '2026-12-10T12:45:36+03:00',
  board: 'Work.md',
  from: 'In progress',
  to: 'Review',
  recordHistory: true,
};
const moved = { at: move.at, type: 'moved', board: move.board, from: move.from, to: move.to };
const timer = { type: 'timer-start', at: '2026-12-10T12:00:00+03:00' };
const card = (id, blockId) => ({ id, data: { blockId, titleRaw: 'Prepare', checkChar: '/' } });
const unexpectedId = () => assert.fail('unexpected ID allocation');
const ids = (items) => items.map((item) => item.data.blockId);
const allocate = (used) => ['later', 'a1', 'a2', 'a3', 'a4'].find((id) => !used.has(id));

test('a single card keeps its identity unless occupied or explicitly requested for a new card', () => {
  const free = card('one', 'free');
  const anonymous = card('two');
  const reserved = new Set(['later']);
  assert.equal(withFreeBlockId(free, reserved, true, unexpectedId), free);
  assert.equal(withFreeBlockId(anonymous, reserved, false, unexpectedId), anonymous);
  assert.deepEqual(withFreeBlockId(anonymous, reserved, true, allocate), card('two', 'a1'));
  assert.deepEqual(
    withFreeBlockId(card('three', 'later'), reserved, false, allocate),
    card('three', 'a1')
  );
  assert.deepEqual(reserved, new Set(['later']));
  assert.equal(anonymous.data.blockId, undefined);
});

test('a batch reserves later incoming IDs before remapping collisions and carries running timers', () => {
  const edit = { type: 'edited', at: timer.at, actor: 'bot', operationId: '1', extra: true };
  const source = Object.freeze({ old: Object.freeze([edit, timer]), later: [timer] });
  const history = Object.freeze({ old: [timer] });
  const destination = { history };
  const items = [card('one', 'old'), card('two'), card('three', 'later')];
  const result = prepareCardTransfer(items, new Set(['old']), source, destination, move, allocate);
  assert.deepEqual(ids(result.items), ['a1', 'a2', 'later']);
  assert.equal(result.items[2], items[2]);
  assert.deepEqual(result.history, {
    old: [timer],
    a1: [edit, timer, moved],
    a2: [moved],
    later: [timer, moved],
  });
  assert.equal(result.history.old, history.old);
  assert.deepEqual(source.later, [timer]);
  assert.deepEqual(ids(items), ['old', undefined, 'later']);
});

test('disabled and unreadable history still enforce all destination and batch reservations', () => {
  const history = { missing: [timer] };
  const data = {
    history,
    relations: { link: [{ card: 'target' }] },
    epics: { group: { cards: ['member'] } },
  };
  const reserved = reservedBlockIds(
    new Set(['active', 'archive']),
    history,
    data.relations,
    data.epics
  );
  const incoming = [...reserved, 'free', 'free', undefined].map((id, i) => card(String(i), id));
  for (const enabled of [true, false]) {
    const destination = enabled ? { ...data, historyRaw: '' } : data;
    const result = prepareCardTransfer(
      incoming,
      reserved,
      { free: [timer] },
      destination,
      { ...move, recordHistory: enabled },
      (used) => 'new' + used.size
    );
    assert.deepEqual(ids(result.items), [
      'new8',
      'new9',
      'new10',
      'new11',
      'new12',
      'new13',
      'new14',
      'free',
      'new15',
      enabled ? 'new16' : undefined,
    ]);
    assert.equal(result.history, history);
    assert.equal(reserved.size, 7);
  }
});

test('literal property names use only the source card’s own events', () => {
  const source = Object.create({ constructor: [timer] });
  source.toString = [timer];
  const items = ['constructor', 'toString', '__proto__'].map((id) => card(id, id));
  const result = prepareCardTransfer(items, new Set(), source, {}, move, unexpectedId);
  assert.deepEqual(result.history, {
    constructor: [moved],
    toString: [timer, moved],
    ['__proto__']: [moved],
  });
  assert.equal(Object.getPrototypeOf(result.history), Object.prototype);
});

test('empty transfers leave the history reference unchanged', () => {
  const history = { existing: [timer] };
  for (const original of [history, undefined]) {
    const result = prepareCardTransfer(
      [],
      new Set(),
      undefined,
      { history: original },
      move,
      unexpectedId
    );
    assert.deepEqual(result.items, []);
    assert.equal(result.history, original);
  }
});

test('block transfers of any selected card sharing events with an active or archived card', () => {
  const first = card('one', 'same');
  const second = card('two', 'same');
  const unrelated = card('three', 'other');
  const history = { same: [timer], other: [timer] };
  for (const [children, archive] of [
    [[{ children: [first, second, unrelated] }], []],
    [[{ children: [first, unrelated] }, { children: [second] }], []],
    [[{ children: [first, unrelated] }], [second]],
  ]) {
    const source = { children, data: { archive, history } };
    assert.equal(hasSharedCardHistory(source, [first]), true);
    assert.equal(hasSharedCardHistory(source, [unrelated, first, second]), true);
    assert.equal(hasSharedCardHistory(source, [unrelated]), false);
    assert.equal(hasSharedCardHistory(source, []), false);
  }
});

test('shared history requires nonempty events owned by the source history object', () => {
  for (const id of ['constructor', 'toString', '__proto__']) {
    const items = [card('one', id), card('two', id)];
    const shared = (history) =>
      hasSharedCardHistory(
        { children: [{ children: items }], data: { archive: [], history } },
        items
      );
    assert.equal(shared(undefined), false);
    assert.equal(shared({ [id]: [] }), false);
    assert.equal(shared(Object.create({ [id]: [timer] })), false);
    assert.equal(shared({ [id]: [timer] }), true);
  }
});

test('an unrecorded duplicate gets a separate arrival without an extra creation event', () => {
  const incoming = [card('one', 'free'), card('two', 'free')];
  const result = prepareCardTransfer(incoming, new Set(), undefined, {}, move, allocate);
  assert.deepEqual(ids(result.items), ['free', 'later']);
  assert.equal(JSON.stringify(result.history), JSON.stringify({ free: [moved], later: [moved] }));
  const arrivals = result.items.map((item) => ({ item, laneId: 'review', laneTitle: move.to }));
  assert.equal(
    recordCardHistory([], arrivals, undefined, result, move.at, unexpectedId),
    undefined
  );
});
