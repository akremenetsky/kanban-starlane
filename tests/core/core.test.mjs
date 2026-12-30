import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  authorize,
  cardEvents,
  completionChange,
  jsonBlock,
  moveCard,
  parseSizeTag,
  reservedBlockIds,
  sizeTotals,
  statusTransition,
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

test('completion selects a unique flagged list only on entry into a done status', () => {
  const lanes = [
    { title: 'Ship', shouldMarkItemsComplete: true },
    { title: 'Closed', shouldMarkItemsComplete: true },
  ];
  const input = { previous: '/', mark: 'D', doneMarks: ['D', 'x'], lanes, destination: 'Closed' };
  assert.deepEqual(statusTransition(input), { changed: true, mark: 'D', destination: 1 });
  assert.deepEqual(statusTransition({ ...input, previous: 'D' }), { changed: false });
  assert.equal(statusTransition({ ...input, previous: 'x' }).destination, -1);
  assert.equal(statusTransition({ ...input, lanes: [...lanes, lanes[1]] }).destination, -1);
  assert.equal(statusTransition({ ...input, lanes: [] }).destination, -1);
  assert.deepEqual(statusTransition({ ...input, previous: 'x', mark: ' ' }), {
    changed: true,
    mark: ' ',
    destination: -1,
  });
});

test('status policies bind trusted approval to each field and keep overrides in scope', () => {
  const edit = {
    board: 'Board.md',
    blockId: 'id',
    revision: 'r1',
    operationId: 'one',
    action: 'complete',
  };
  for (const profile of ['advisor', 'assistant', 'autonomous']) {
    const base = { boards: [edit.board, 'Other.md'], profile, actor: 'local' };
    if (profile === 'autonomous') authorize(base, edit);
    else assert.throws(() => authorize(base, { ...edit, approval: edit, approved: true }));
    const confirmed = {
      ...base,
      overrides: { complete: 'confirm', reopen: 'confirm' },
      approval: edit,
    };
    authorize(confirmed, edit);
    for (const patch of [
      { board: 'Other.md' },
      { action: 'reopen' },
      { blockId: 'other' },
      { operationId: 'two' },
      { revision: 'r2' },
    ])
      assert.throws(() => authorize(confirmed, { ...edit, ...patch }), /Requires trusted approval/);
    assert.throws(
      () => authorize({ ...confirmed, overrides: { complete: 'deny' } }, edit),
      /Operation denied/
    );
    const allowed = { ...base, overrides: { complete: 'allow' } };
    authorize(allowed, edit);
    assert.throws(() => authorize(allowed, { ...edit, board: 'Linked.md' }), /Scope denied/);
  }
});

test('malformed overrides or blank operation IDs never fall back to autonomous writes', () => {
  const policy = { boards: ['Board.md'], profile: 'autonomous', actor: 'local' };
  const edit = {
    board: 'Board.md',
    blockId: 'one',
    revision: 'r1',
    operationId: 'op',
    action: 'complete',
  };
  for (const overrides of [
    null,
    [],
    false,
    'deny',
    { complete: null },
    { complete: 'yes' },
    { complet: 'deny' },
  ]) {
    assert.throws(() => authorize({ ...policy, overrides }, edit));
  }
  for (const field of ['blockId', 'operationId', 'revision'])
    assert.throws(() => authorize(policy, { ...edit, [field]: '   ' }));
});

test('history distinguishes lane identity from title and keeps Tasks changes together', () => {
  const at = '2026-01-01T00:00:00Z';
  const card = { laneId: '1', laneTitle: 'A', text: 'Task', mark: ' ' };
  assert.deepEqual(cardEvents(undefined, card, at), [{ at, type: 'created', lane: 'A' }]);
  assert.deepEqual(cardEvents(undefined, card, at, true), []);
  assert.deepEqual(cardEvents(card, { ...card, laneTitle: 'B' }, at), []);
  assert.deepEqual(
    cardEvents(card, { ...card, laneId: '2', mark: '/', text: 'Task with date' }, at),
    [
      { at, type: 'moved', from: 'A', to: 'A' },
      { at, type: 'checked', mark: '/' },
    ]
  );
  const archived = { text: 'dated', mark: ' ' };
  assert.deepEqual(cardEvents(card, archived, at), [{ at, type: 'archived', lane: 'A' }]);
  assert.deepEqual(cardEvents(archived, { ...card, text: 'dated' }, at), [
    { at, type: 'restored', lane: 'A' },
  ]);
});

test('card slots refer to the original lane and only a lane change resolves Tasks', () => {
  const lanes = [{ children: ['a', 'b', 'c'] }, { children: ['d'] }, { children: [] }];
  let calls = 0;
  const resolve = (card) => {
    calls++;
    return { next: card + '!', replacement: 'next' };
  };
  for (const to of [
    [0, 0],
    [0, 1],
    [1, -1],
    [1, 2],
    [2, 0.5],
    [3, 0],
  ])
    assert.equal(moveCard(lanes, [0, 0], to, resolve), lanes);
  assert.deepEqual(moveCard(lanes, [0, 0], [0, 3], resolve)[0].children, ['b', 'c', 'a']);
  assert.deepEqual(moveCard(lanes, [0, 2], [0, 0], resolve)[0].children, ['c', 'a', 'b']);
  assert.equal(calls, 0);
  assert.equal(
    moveCard(lanes, [0, 1], [1, 1], () => undefined),
    lanes
  );
  const result = moveCard(lanes, [0, 1], [1, 1], resolve);
  assert.equal(calls, 1);
  assert.equal(result[2], lanes[2]);
  assert.deepEqual(
    result.map((l) => l.children),
    [['a', 'next', 'c'], ['d', 'b!'], []]
  );
  assert.deepEqual(
    lanes.map((l) => l.children),
    [['a', 'b', 'c'], ['d'], []]
  );
});

test('move approval always binds the exact destination independently of status grants', () => {
  const request = {
    board: 'B.md',
    action: 'move',
    destination: 'Work',
    blockId: 'card',
    operationId: 'move',
    revision: 'v1',
  };
  for (const profile of ['advisor', 'assistant', 'autonomous']) {
    const policy = {
      profile,
      boards: [request.board],
      actor: 'local',
      overrides: { move: 'confirm', complete: 'allow' },
      approval: request,
    };
    authorize(policy, request);
    for (const destination of [null, undefined, 2, '', 'A\nB', 'work', 'Other'])
      assert.throws(() => authorize(policy, { ...request, destination }));
    assert.throws(() =>
      authorize({ ...policy, approval: { ...request, action: 'complete' } }, request)
    );
    assert.throws(() => authorize(policy, { ...request, revision: 'v2' }));
    assert.throws(() => authorize({ ...policy, overrides: { move: 'deny' } }, request));
  }
});

test('both hosts reserve identities still named by metadata even without a live card', () => {
  const used = new Set(['open', 'archived']);
  const reserved = reservedBlockIds(
    used,
    { past: [] },
    { source: [{ card: 'target' }] },
    { epic: { cards: ['member', 'open'] } }
  );
  assert.deepEqual(
    reserved,
    new Set(['open', 'archived', 'past', 'source', 'target', 'epic', 'member'])
  );
  assert.deepEqual(used, new Set(['open', 'archived']));
  assert.deepEqual(reservedBlockIds(used), used);
});
