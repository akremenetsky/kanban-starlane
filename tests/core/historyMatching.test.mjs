import assert from 'node:assert/strict';
import { test } from 'node:test';

import { matchHistoryCards } from '../../packages/core/dist/index.js';

function placement(id, blockId, laneIndex = 0, titleRaw = 'Same title') {
  const data = Object.freeze({ titleRaw, blockId });
  return Object.freeze({ laneIndex, item: Object.freeze({ id, data }) });
}

test('runtime identities take priority over earlier copies, including a Tasks rebuild in the archive', () => {
  const original = placement('first', 'stable');
  const copy = placement('copy', 'stable');
  const rebuilt = placement('first', undefined, -1, 'Completed with date');
  for (const order of [
    [copy, rebuilt],
    [rebuilt, copy],
  ]) {
    const matches = matchHistoryCards([original], Object.freeze(order));
    assert.deepEqual(
      matches.map((m) => m.current),
      order
    );
    const owner = matches.find((m) => m.current === rebuilt);
    assert.equal(owner.previous, original);
    assert.equal(owner.blockId, 'stable');
    const duplicate = matches.find((m) => m.current === copy);
    assert.equal(duplicate.previous, undefined);
    assert.equal(duplicate.blockId, undefined);
    assert.equal(copy.item.data.blockId, 'stable');
    assert.equal(rebuilt.item.data.blockId, undefined);
  }
});

test('a rebuilt instance claims its previous placement by block ID once, never by title', () => {
  const archived = placement('old', 'stored', -1);
  const anonymous = placement('removed');
  const restored = placement('new', 'stored');
  const duplicate = placement('other', 'stored');
  const namesake = placement('namesake');
  const matches = matchHistoryCards([archived, anonymous], [restored, duplicate, namesake]);
  assert.equal(matches[0].previous, archived);
  assert.equal(matches[0].blockId, 'stored');
  assert.equal(matches[1].previous, undefined);
  assert.equal(matches[1].blockId, undefined);
  assert.equal(matches[2].previous, undefined);
  assert.equal(matches[2].blockId, undefined);
});

test('a split keeps the original history on the surviving part and preserves new IDs', () => {
  const source = placement('parent', 'old-id', 1, 'First\nSecond');
  const first = placement('parent', 'old-id', 1, 'First');
  const second = placement('child', undefined, 1, 'Second');
  const incoming = placement('arrival', 'moved-id');
  const matches = matchHistoryCards([source], [first, second, incoming]);
  assert.deepEqual(
    matches.map((m) => m.blockId),
    ['old-id', undefined, 'moved-id']
  );
  assert.deepEqual(
    matches.map((m) => m.previous),
    [source, undefined, undefined]
  );
  assert.deepEqual(matchHistoryCards([source], []), []);
});

test('an explicit new ID wins over fallback, and the first fresh claimant keeps a shared ID', () => {
  const old = placement('one', 'previous');
  const changed = placement('one', 'requested');
  const duplicate = placement('two', 'requested');
  const matches = matchHistoryCards([old], [changed, duplicate]);
  assert.equal(matches[0].previous, old);
  assert.deepEqual(
    matches.map((m) => m.blockId),
    ['requested', undefined]
  );
});

test('duplicate IDs already in the file retain the previous adapter’s deterministic tie breaks', () => {
  const one = placement('one', 'duplicate');
  const two = placement('two', 'duplicate', -1);
  const retained = matchHistoryCards([one, two], [one, two]);
  assert.deepEqual(
    retained.map((m) => m.previous),
    [one, two]
  );
  assert.deepEqual(
    retained.map((m) => m.blockId),
    [undefined, 'duplicate']
  );
  const replaced = matchHistoryCards([one, two], [placement('new', 'duplicate')]);
  assert.equal(replaced[0].previous, two);
});
