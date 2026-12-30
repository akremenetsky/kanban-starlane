import assert from 'node:assert/strict';
import { test } from 'node:test';

import { EDIT_MERGE_MS, appendCardEvent } from '../../packages/core/dist/index.js';

const edit = (at, fields) => ({ at, type: 'edited', ...fields });
const first = edit('2026-09-25T13:00:00+03:00');
const next = edit('2026-09-25T10:01:59.999Z');

test('the rolling edit window compares instants and excludes exactly two minutes', () => {
  assert.equal(EDIT_MERGE_MS, 120000);
  const events = appendCardEvent([], first);
  const merged = appendCardEvent(events, next);
  assert.deepEqual(merged, [next]);
  const latest = edit('2026-09-25T06:03:59-04:00');
  assert.deepEqual(appendCardEvent(merged, latest), [latest]);
  const edge = edit('2026-09-25T10:02:00Z');
  assert.deepEqual(appendCardEvent(events, edge), [first, edge]);
  const same = edit('2026-09-25T10:00:00Z');
  assert.deepEqual(appendCardEvent(events, same), [same]);
});

test('coalescing preserves unknown fields and never mutates a prior event or array', () => {
  const original = Object.freeze({ ...first, actor: 'local', extra: { task: 42 } });
  const started = { at: first.at, type: 'created', lane: 'Todo' };
  const events = Object.freeze([started, original]);
  const result = appendCardEvent(events, { ...next, actor: 'local' });
  assert.deepEqual(result, [started, { ...original, at: next.at }]);
  assert.equal(events[1].at, first.at);
});

test('backward or malformed timestamps cannot replace an edit', () => {
  for (const [before, after] of [
    [next, first],
    [edit('not a date'), next],
    [first, edit('not a date')],
    [edit('2026-02-29T10:00:00Z'), edit('2026-03-01T10:00:01Z')],
    [edit('2026-09-25T24:00:00Z'), edit('2026-09-26T00:00:01Z')],
    [edit('2026-09-25T10:00:00'), edit('2026-09-25T10:00:01')],
  ])
    assert.deepEqual(appendCardEvent([before], after), [before, after]);
});

test('a change of actor, any operation receipt or an intervening event ends a burst', () => {
  for (const [before, after] of [
    [{ ...first, actor: 'local' }, next],
    [first, { ...next, actor: 'local' }],
    [
      { ...first, actor: 'one' },
      { ...next, actor: 'two' },
    ],
    [{ ...first, operationId: 'one' }, next],
    [first, { ...next, operationId: 'two' }],
    [
      { ...first, operationId: 'one' },
      { ...next, operationId: 'one' },
    ],
  ])
    assert.deepEqual(appendCardEvent([before], after), [before, after]);
  for (const type of ['checked', 'moved', 'timer-start', 'unknown']) {
    const middle = { at: first.at, type };
    const events = appendCardEvent([first], middle);
    assert.deepEqual(appendCardEvent(events, next), [first, middle, next]);
  }
});
