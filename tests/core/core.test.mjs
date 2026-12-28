import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  completionChange,
  jsonBlock,
  parseSizeTag,
  sizeTotals,
} from '../../packages/core/dist/index.js';

test('core loads without Obsidian, DOM or prototype patches', () => {
  assert.equal(typeof document, 'undefined');
  assert.equal(parseSizeTag('#size/m', 'size'), 'M');
  assert.deepEqual(sizeTotals(['M', undefined, 'M'], { M: 3 }), { counts: { M: 2 }, total: 6 });
  assert.equal(sizeTotals([], {}), null);
});

test('corrupt blocks survive serialization', () => {
  const codec = jsonBlock('%% sample', Array.isArray);
  const text = codec.toCodeblock(undefined, 'broken');
  assert.equal(codec.extract(text).raw, 'broken');
  assert.equal(codec.strip(text).trim(), '');
});

test('ordinary moves preserve status and completion lanes respect a custom done mark', () => {
  assert.equal(completionChange(false, false, true), undefined);
  assert.equal(completionChange(true, false, true), false);
  assert.equal(completionChange(false, true, false), true);
  assert.equal(completionChange(false, true, true), undefined);
});
