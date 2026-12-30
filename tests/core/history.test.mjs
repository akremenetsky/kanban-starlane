import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  EDIT_MERGE_MS,
  appendCardEvent,
  recordCardHistory,
} from '../../packages/core/dist/index.js';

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

const at = next.at;
const placed = (id, blockId, laneId = 'Todo', checkChar = ' ', titleRaw = 'Report') => ({
  item: { id, data: { blockId, titleRaw, checkChar } },
  laneId,
  laneTitle: laneId,
});
const archived = (id, blockId) => ({ item: placed(id, blockId).item });
const unexpectedId = () => assert.fail('unexpected ID allocation');

test('reserve restored, current and dangling IDs before allocating a new card', () => {
  const original = placed('a', 'restored');
  const rebuilt = placed('a', undefined, 'Finished', 'x', 'Report ✅ 2026-09-25');
  const current = archived('b', 'archived');
  const created = [placed('new-1'), placed('new-2')];
  const data = {
    history: { old: [first] },
    relations: { owner: [{ card: 'other' }] },
    epics: { group: { cards: ['member'] } },
  };
  const candidates = [
    'restored',
    'archived',
    'old',
    'owner',
    'other',
    'group',
    'member',
    'new-a',
    'new-b',
  ];
  const result = recordCardHistory(
    [original, current],
    [...created, rebuilt, current],
    data.history,
    data,
    at,
    (used) => candidates.find((id) => !used.has(id))
  );
  assert.deepEqual(
    [...result.changes],
    [
      [created[0], 'new-a'],
      [created[1], 'new-b'],
      [rebuilt, 'restored'],
    ]
  );
  assert.deepEqual(result.history, {
    old: [first],
    'new-a': [{ type: 'created', lane: 'Todo', at }],
    'new-b': [{ type: 'created', lane: 'Todo', at }],
    restored: [
      { type: 'moved', from: 'Todo', to: 'Finished', at },
      { type: 'checked', mark: 'x', at },
    ],
  });
  assert.deepEqual(data.history, { old: [first] });
  assert.equal(rebuilt.item.data.blockId, undefined);
});

test('copies get a separate creation and the original retains its edit history', () => {
  const original = placed('a', 'saved');
  const copy = placed('copy', 'saved');
  const changed = placed('a', 'saved', 'Todo', ' ', 'Updated');
  const history = { saved: [first] };
  const result = recordCardHistory(
    [original],
    [copy, changed],
    history,
    { history },
    at,
    () => 'fresh'
  );
  assert.deepEqual([...result.changes], [[copy, 'fresh']]);
  assert.deepEqual(result.history.saved, [next]);
  assert.deepEqual(result.history.fresh, [{ at, type: 'created', lane: 'Todo' }]);
  assert.deepEqual(history, { saved: [first] });
});

test('a transfer with carried history is not a new creation, and archives retain identity', () => {
  const incoming = placed('arrived', 'incoming');
  const old = placed('local', 'stable');
  const stored = archived('local', 'stable');
  const moved = [{ type: 'moved', board: 'Work.md', from: 'Doing', to: 'Todo', at }];
  const history = { incoming: moved };
  const result = recordCardHistory(
    [old],
    [incoming, stored],
    undefined,
    { history },
    at,
    unexpectedId
  );
  assert.equal(result.changes.size, 0);
  assert.equal(result.history.incoming, moved);
  assert.deepEqual(result.history.stable, [{ type: 'archived', at, lane: 'Todo' }]);
  const restored = recordCardHistory([stored], [old], result.history, result, at, unexpectedId);
  assert.deepEqual(restored.history.stable, [
    ...result.history.stable,
    { type: 'restored', at, lane: 'Todo' },
  ]);
  assert.equal(
    recordCardHistory([], [incoming], undefined, { history }, at, unexpectedId),
    undefined
  );
});

test('return only ID repairs when no events changed, and bypass unreadable or unchanged history', () => {
  const original = placed('local', 'stable');
  const rebuilt = placed('local');
  const copy = archived('copy', 'stable');
  const result = recordCardHistory([original], [copy, rebuilt], undefined, {}, at, unexpectedId);
  assert.deepEqual(
    [...result.changes],
    [
      [copy, undefined],
      [rebuilt, 'stable'],
    ]
  );
  assert.deepEqual(result.history, {});
  assert.equal(
    recordCardHistory([original], [original], undefined, {}, at, unexpectedId),
    undefined
  );
  assert.equal(
    recordCardHistory([], [placed('fresh')], undefined, { historyRaw: '' }, at, unexpectedId),
    undefined
  );
});

test('ordinary Markdown IDs matching object properties cannot supply or replace inherited history', () => {
  for (const id of ['constructor', 'toString', '__proto__']) {
    const card = placed('one', id);
    const created = recordCardHistory([], [card], undefined, {}, at, unexpectedId);
    assert.deepEqual(created.history, { [id]: [{ type: 'created', at, lane: 'Todo' }] });
    assert.equal(Object.getPrototypeOf(created.history), Object.prototype);
    const checked = recordCardHistory(
      [card],
      [placed('one', id, 'Todo', 'x')],
      created.history,
      created,
      at,
      unexpectedId
    );
    assert.deepEqual(checked.history[id], [
      ...created.history[id],
      { type: 'checked', at, mark: 'x' },
    ]);
    assert.equal(recordCardHistory([], [card], undefined, created, at, unexpectedId), undefined);
  }
});
