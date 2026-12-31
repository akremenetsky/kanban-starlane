import assert from 'node:assert/strict';
import { test } from 'node:test';

import { lastTimerEvent, setCardTimer } from '../../packages/core/dist/index.js';

const placed = (id, blockId) => ({ item: { id, data: { blockId } } });
const active = { ...placed('a', 'first'), laneId: 'Todo' };
const archived = placed('b', 'second');
const fresh = placed('c');
const at = '2026-12-01T12:00:00+03:00';
const start = { enabled: true, at, running: true };
const stop = { ...start, running: false };
const started = { type: 'timer-start', at };
const stopped = { type: 'timer-stop', at };
const unexpectedId = () => assert.fail('unexpected ID allocation');
const change = (events, intent) =>
  setCardTimer([active], active.item, { history: { first: events } }, intent, unexpectedId);

test('reserve active, archived and dangling IDs only when starting an unassigned card', () => {
  const placements = [active, archived, fresh];
  const data = {
    history: { old: [started] },
    relations: { owner: [{ card: 'other' }] },
    epics: { group: { cards: ['member'] } },
  };
  const result = setCardTimer(placements, fresh.item, data, start, (used) => {
    assert.deepEqual(
      used,
      new Set(['first', 'second', 'old', 'owner', 'other', 'group', 'member'])
    );
    return 'new';
  });
  assert.equal(result.placement, fresh);
  assert.equal(result.blockId, 'new');
  assert.deepEqual(result.history, { old: [started], new: [started] });
  assert.deepEqual(data.history, { old: [started] });
  assert.equal(fresh.item.data.blockId, undefined);
});

test('skip no-ops, disabled and unreadable history, and invalid instants before allocation', () => {
  for (const [data, intent] of [
    [{}, stop],
    [{}, { ...start, enabled: false }],
    [{}, { ...start, enabled: 'false' }],
    [{}, { ...start, running: undefined }],
    [{ historyRaw: '' }, start],
    [{}, { ...start, expectedTimer: started }],
  ]) {
    assert.equal(setCardTimer([fresh], fresh.item, data, intent, unexpectedId), undefined);
  }
  for (const invalid of [
    'bad',
    '2026-02-29T12:00:00Z',
    '2026-12-01T12:00:00',
    '2026-12-01T12:00:00+25:00',
  ]) {
    assert.equal(
      setCardTimer([fresh], fresh.item, {}, { ...start, at: invalid }, unexpectedId),
      undefined
    );
    assert.equal(change([started], { ...stop, at: invalid }), undefined);
  }
});

test('reject missing, stale and ambiguous identities across active and archived cards', () => {
  for (const placements of [
    [],
    [placed('a', 'changed')],
    [placed('new', 'first')],
    [active, placed('a', 'other')],
    [active, placed('other', 'first')],
  ]) {
    assert.equal(setCardTimer(placements, active.item, {}, start, unexpectedId), undefined);
  }
  const result = setCardTimer(
    [active, archived],
    placed('b').item,
    { history: { first: [started] } },
    start,
    unexpectedId
  );
  assert.equal(result.placement, archived);
  assert.deepEqual(result.history, { first: [started], second: [started] });
});

test('compare instants across offsets and ignore repeated requests', () => {
  const events = Object.freeze([started]);
  assert.equal(change(events, start), undefined);
  assert.equal(change(events, { ...stop, at: '2026-12-01T12:59:59+04:00' }), undefined);
  const end = '2026-12-01T09:00:00Z';
  const result = change(events, { ...stop, at: end });
  assert.deepEqual(result.history.first, [started, { ...stopped, at: end }]);
  assert.equal(change(result.history.first, stop), undefined);
});

test('reject stale actions after a same-second restart but allow unrelated edits', () => {
  const edit = { type: 'edited', actor: 'owner', at, extra: 42 };
  assert.equal(lastTimerEvent([edit]), null);
  const initial = change([edit], { ...start, expectedTimer: null }).history.first;
  const observed = lastTimerEvent(initial);
  assert.equal(observed, initial[1]);
  const afterEdit = [...initial, edit];
  assert.equal(lastTimerEvent(afterEdit), observed);
  const request = { ...stop, expectedTimer: observed };
  const ended = change(afterEdit, request).history.first;
  assert.equal(change(ended, { ...start, expectedTimer: null }), undefined);
  const restarted = change(ended, { ...start, expectedTimer: lastTimerEvent(ended) }).history.first;
  assert.deepEqual(restarted, [edit, started, edit, stopped, started]);
  assert.notEqual(lastTimerEvent(restarted), observed);
  assert.equal(change(restarted, request), undefined);
});

test('retain invalid imported events while acting on the latest timer state', () => {
  const bad = [stopped, { ...started, at: 'bad' }];
  assert.equal(change(bad, stop), undefined);
  assert.deepEqual(change(bad, start).history.first, [...bad, started]);
  assert.deepEqual(change([...bad, started], stop).history.first, [...bad, started, stopped]);
});

test('block IDs matching inherited property names keep their own timer history', () => {
  for (const id of ['constructor', 'toString', '__proto__']) {
    const card = placed('x', id);
    const running = setCardTimer([card], card.item, {}, start, unexpectedId);
    const ended = setCardTimer([card], card.item, running, stop, unexpectedId);
    assert.deepEqual(ended.history, { [id]: [started, stopped] });
    assert.deepEqual(running.history, { [id]: [started] });
    assert.equal(Object.getPrototypeOf(ended.history), Object.prototype);
  }
});
