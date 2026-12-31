import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addCrossRelation,
  assignCrossEpic,
  moveCrossCard,
  refKey,
  removeCrossCard,
  removeCrossEpic,
  removeCrossRelation,
  renameCrossBoard,
  sameRef,
  validatedCrossLinks,
  wouldCreateCrossCycle,
} from '../../packages/core/dist/crossBoardCards.js';

const a = { board: 'Команда/План #1.md', id: 'same' };
const b = { board: 'Home.md', id: 'same' };
const c = { board: 'Other.md', id: 'task-3' };
const d = { board: a.board, id: 'other' };
const edge = (from, to, type = 'blocks') => ({ from, to, type });
const membership = (epic, member) => ({ epic, member });
const empty = Object.freeze({ relations: Object.freeze([]), memberships: Object.freeze([]) });

test('identity uses the complete owner path and block ID, independent of object references', () => {
  assert.ok(sameRef(a, { ...a }));
  assert.ok(!sameRef(a, b));
  assert.ok(!sameRef(a, d));
  assert.equal(refKey(a), refKey({ ...a }));
  assert.notEqual(refKey(a), refKey(b));
  assert.notEqual(
    refKey({ board: 'A.md', id: 'x.md#id' }),
    refKey({ board: 'A.md#x.md', id: 'id' })
  );
});

test('directed links retain their direction and only relates-to is symmetric', () => {
  for (const type of ['relates-to', 'duplicates', 'causes', 'depends-on']) {
    const stored = addCrossRelation(empty, edge(a, b, type));
    assert.deepEqual(stored.relations, [edge(a, b, type)]);
    assert.equal(addCrossRelation(stored, edge({ ...a }, { ...b }, type)), stored);
    const reversed = edge(b, a, type);
    const next = addCrossRelation(stored, reversed);
    if (type === 'relates-to') {
      assert.equal(next, stored);
      assert.deepEqual(removeCrossRelation(stored, reversed), empty);
    } else {
      assert.deepEqual(next.relations, [edge(a, b, type), reversed]);
      assert.equal(removeCrossRelation(stored, reversed), stored);
    }
    assert.deepEqual(removeCrossRelation(stored, edge({ ...a }, { ...b }, type)), empty);
  }
  assert.equal(addCrossRelation(empty, edge(a, a)), empty);
  assert.equal(addCrossRelation(empty, edge(a, b, 'future')), empty);
});

test('blocking cycles can be detected across local segments, added and removed like local links', () => {
  const links = { ...empty, relations: [edge(a, b), edge(b, c), edge(c, d)] };
  for (const candidate of [edge(b, a), edge(c, a), edge(d, b)]) {
    assert.ok(wouldCreateCrossCycle(links, candidate));
    const cycle = addCrossRelation(links, candidate);
    assert.deepEqual(cycle.relations, [...links.relations, candidate]);
    assert.deepEqual(removeCrossRelation(cycle, candidate), links);
  }
  const combined = { ...empty, relations: [edge(d, a), edge(a, b), edge(c, b, 'causes')] };
  assert.ok(wouldCreateCrossCycle(combined, edge(b, d)));
  assert.ok(!wouldCreateCrossCycle(combined, edge(b, c)));
  assert.ok(!wouldCreateCrossCycle(combined, edge(a, b)));
  assert.ok(!wouldCreateCrossCycle(combined, edge(b, d, 'depends-on')));
  const old = { ...links, relations: [...links.relations, edge(c, a)] };
  assert.deepEqual(removeCrossRelation(old, edge(c, a)), links);
  assert.ok(!wouldCreateCrossCycle(old, edge(b, { board: 'End.md', id: 'new' })));
});

test('one parent per member, preserving other claims and rejecting nested epics', () => {
  const first = assignCrossEpic(empty, membership(a, b));
  assert.equal(assignCrossEpic(first, membership({ ...a }, { ...b })), first);
  assert.equal(assignCrossEpic(first, membership(b, c)), first);
  assert.equal(assignCrossEpic(first, membership(c, a)), first);
  assert.equal(assignCrossEpic(first, membership(a, a)), first);
  const second = assignCrossEpic(first, membership(a, c));
  const next = assignCrossEpic(second, membership(d, b));
  assert.deepEqual(next.memberships, [membership(a, c), membership(d, b)]);
  assert.equal(removeCrossEpic(next, membership(a, b)), next);
  assert.deepEqual(removeCrossEpic(next, membership({ ...d }, { ...b })).memberships, [
    membership(a, c),
  ]);
  assert.deepEqual(first.memberships, [membership(a, b)]);
});

test('delete only the requested card across both relation directions and both epic roles', () => {
  const links = {
    relations: [edge(a, b), edge(c, a), edge(d, c)],
    memberships: [membership(a, b), membership(d, c)],
    extra: 1,
  };
  const cleaned = removeCrossCard(links, { ...a });
  assert.deepEqual(cleaned, { relations: [edge(d, c)], memberships: [membership(d, c)], extra: 1 });
  assert.equal(removeCrossCard(cleaned, a), cleaned);
  const memberRemoved = removeCrossCard(links, b);
  assert.deepEqual(memberRemoved.memberships, [membership(d, c)]);
  assert.deepEqual(memberRemoved.relations, [edge(c, a), edge(d, c)]);
});

test('move and rename all roles without losing unknown fields, preserving an existing same-board edge', () => {
  const old = Object.freeze({ ...a, extra: 'extended ref' });
  const links = {
    extra: { version: 2 },
    relations: [{ ...edge(old, b), order: 2 }, edge(c, old), edge(d, c)],
    memberships: [{ ...membership(old, b), flag: true }, membership(d, c)],
  };
  assert.equal(validatedCrossLinks(links), links);
  const moved = moveCrossCard(links, a, { board: b.board, id: 'fresh' });
  const ref = { board: b.board, id: 'fresh', extra: 'extended ref' };
  assert.equal(validatedCrossLinks(moved), moved);
  assert.deepEqual(moved.relations, [{ ...edge(ref, b), order: 2 }, edge(c, ref), edge(d, c)]);
  assert.deepEqual(moved.memberships, [{ ...membership(ref, b), flag: true }, membership(d, c)]);
  assert.equal(moved.extra, links.extra);
  assert.equal(moved.relations[2], links.relations[2]);
  assert.equal(moved.memberships[1], links.memberships[1]);
  const renamed = renameCrossBoard(moved, b.board, 'Folder/New.md');
  assert.equal(renamed.relations[0].from.board, 'Folder/New.md');
  assert.equal(renamed.relations[0].to.board, 'Folder/New.md');
  assert.equal(renamed.memberships[0].member.board, 'Folder/New.md');
  assert.equal(renamed.memberships[0].epic.extra, old.extra);
  assert.equal(links.relations[0].from, old);
  assert.equal(removeCrossRelation(moved, edge(ref, b)).relations.length, 2);
  assert.equal(removeCrossEpic(moved, membership(ref, b)).memberships.length, 1);
});

test('collisions or absent references never merge or erase an existing card or board', () => {
  const links = { relations: [edge(a, b)], memberships: [membership(c, d)] };
  for (const [from, to] of [
    [a, a],
    [a, c],
    [a, b],
    [a, { ...b, id: '' }],
    [{ ...c, id: 'gone' }, d],
  ]) {
    assert.equal(moveCrossCard(links, from, to), links);
  }
  for (const [from, to] of [
    [a.board, a.board],
    [b.board, c.board],
    [a.board, '../Other.md'],
    ['Missing.md', 'Next.md'],
  ]) {
    assert.equal(renameCrossBoard(links, from, to), links);
  }
});

test('reject malformed, unsupported, conflicting or unsafe records as a whole', () => {
  for (const value of [
    null,
    [],
    {},
    { relations: [] },
    { ...empty, memberships: {} },
    { ...empty, relations: [edge(a, b), null] },
    { ...empty, relations: [edge(a, b, 'unsupported')] },
    { ...empty, relations: [edge(a, a)] },
    { ...empty, relations: [edge(a, b), edge(a, b)] },
    { ...empty, relations: [edge(a, b, 'relates-to'), edge(b, a, 'relates-to')] },
    { ...empty, memberships: [membership(a, a)] },
    { ...empty, memberships: [membership(a, b), membership(c, b)] },
    { ...empty, memberships: [membership(a, b), membership(b, c)] },
  ])
    assert.equal(validatedCrossLinks(value), undefined);
  for (const ref of [
    ...[
      '',
      '/root.md',
      './Work.md',
      '../Work.md',
      'Work/../Here.md',
      'Work//Todo.md',
      'C:/Other.md',
      'D\\A.md',
      'Other.txt',
      'Other.md\n',
      ' .md',
    ].map((board) => ({ board, id: 'task' })),
    ...['', ' a', 'two words', 'a\0b', null, 42].map((id) => ({ board: 'Test.md', id })),
    null,
    {},
    [],
  ]) {
    assert.equal(validatedCrossLinks({ ...empty, relations: [edge(a, ref)] }), undefined);
    assert.equal(validatedCrossLinks({ ...empty, memberships: [membership(a, ref)] }), undefined);
    assert.equal(addCrossRelation(empty, edge(a, ref)), empty);
    assert.equal(assignCrossEpic(empty, membership(a, ref)), empty);
  }
});
