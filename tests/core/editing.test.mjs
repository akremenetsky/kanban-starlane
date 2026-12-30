import assert from 'node:assert/strict';
import { test } from 'node:test';

import { editCardText, matchesCardText } from '../../packages/core/dist/index.js';

const live = {
  id: 'current',
  data: { titleRaw: 'Report', blockId: 'report', checkChar: '/', tags: ['work'] },
};
const neighbor = { id: 'other', data: { titleRaw: 'Report', checkChar: ' ' } };
const lanes = [
  { id: 'first', children: [neighbor, live], limit: 3 },
  { id: 'second', children: [] },
];
const path = [0, 1];
const edit = (card, patch) => ({ ...card, data: { ...card.data, ...patch } });
const unexpected = () => assert.fail('unexpected parse');

test('text edits preserve a status and ID assigned while editing and copy only the changed path', () => {
  const expected = edit(live, { blockId: undefined, checkChar: ' ', tags: [] });
  const next = editCardText(lanes, path, expected, 'Budget\nReview', (card, text) => {
    assert.equal(card, live);
    assert.equal(text, 'Budget\nReview');
    return edit(card, { titleRaw: text });
  });
  assert.notEqual(next, lanes);
  assert.notEqual(next[0], lanes[0]);
  assert.notEqual(next[0].children, lanes[0].children);
  assert.equal(next[0].limit, 3);
  assert.equal(next[1], lanes[1]);
  assert.equal(next[0].children[0], neighbor);
  assert.deepEqual(next[0].children[1], edit(live, { titleRaw: 'Budget\nReview' }));
  assert.equal(lanes[0].children[1], live);
  assert.equal(live.data.titleRaw, 'Report');
});

test('missing paths, a same-title neighbor, changed identity and newer text stop before parsing', () => {
  for (const stale of [[], [0], [0, 0], [0, 1, 0], [-1, 1], [1, 0], [0, 2], [0, 0.5], [0, '1']])
    assert.equal(editCardText(lanes, stale, live, 'Budget', unexpected), lanes);
  for (const expected of [
    { ...live, id: 'old' },
    edit(live, { blockId: 'old' }),
    edit(live, { titleRaw: 'Old report' }),
  ])
    assert.equal(editCardText(lanes, path, expected, 'Budget', unexpected), lanes);
  assert.equal(
    editCardText(lanes, [0, 0], edit(neighbor, { blockId: 'gone' }), 'Budget', unexpected),
    lanes
  );
  assert.equal(editCardText(lanes, path, live, 'Report', unexpected), lanes);
});

test('a text parser cannot replace the live identity or status, or trigger a normalized no-op', () => {
  const parsed = edit(live, { titleRaw: 'Budget' });
  for (const result of [
    { ...parsed, id: 'other' },
    edit(parsed, { checkChar: 'x' }),
    edit(parsed, { blockId: 'other' }),
    edit(parsed, { blockId: undefined }),
    edit(live, {}),
  ]) {
    assert.equal(
      editCardText(lanes, path, live, 'Budget', () => result),
      lanes
    );
  }
});

test('resolve host text only once and only after matching the live card', () => {
  assert.equal(matchesCardText(undefined, live), false);
  assert.equal(matchesCardText(live, edit(live, { checkChar: 'x' })), true);
  for (const stale of [neighbor, edit(live, { titleRaw: 'Older' }), edit(live, { blockId: 'old' })])
    assert.equal(editCardText(lanes, path, stale, unexpected, unexpected), lanes);
  let calls = 0;
  const next = editCardText(
    lanes,
    path,
    live,
    (card) => {
      assert.equal(card, live);
      calls++;
      return card.data.titleRaw + '\n- [x] Nested';
    },
    (card, titleRaw) => edit(card, { titleRaw })
  );
  assert.equal(calls, 1);
  assert.equal(next[0].children[1].data.titleRaw, 'Report\n- [x] Nested');
  assert.equal(
    editCardText(lanes, path, live, () => 'Report', unexpected),
    lanes
  );
});
