import assert from 'node:assert/strict';
import { test } from 'node:test';

import { currentPlacement } from '../../packages/core/dist/index.js';

const card = (id, blockId) => ({ id, data: { blockId } });
const moved = { item: card('a', 'id'), laneIndex: 1 };
const archived = { item: card('b', 'archived'), laneIndex: -1 };

test('a selection follows a moved card and accepts its first persistent ID', () => {
  assert.equal(currentPlacement([archived, moved], card('a')), moved);
  assert.equal(currentPlacement([archived, moved], card('b', 'archived')), archived);
});

test('missing, reassigned and ambiguous identities do not resolve', () => {
  const expected = card('a', 'id');
  for (const placements of [
    [archived],
    [{ item: card('a') }],
    [{ item: card('a', 'replacement') }],
    [{ item: card('replacement', 'id') }],
    [moved, { item: card('a', 'other') }],
    [moved, { ...archived, item: card('b', 'id') }],
  ]) {
    assert.equal(currentPlacement(placements, expected), undefined);
  }
});
