import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addCrossRelation } from '../../packages/core/dist/crossBoardCards.js';
import { readCrossNote, writeCrossNote } from '../../packages/core/dist/crossBoardNote.js';

const empty = { relations: [], memberships: [] };
const from = { board: 'Home.md', id: 'goal' };
const to = { board: 'Office.md', id: 'task' };
const edge = { from, to, type: 'blocks' };
const marker = '```kanban-starlane-card-links';
const block = (data) => [marker, JSON.stringify(data), '```'].join('\n');

test('a new note is a versioned Markdown document with one readable graph', () => {
  const links = { relations: [edge], memberships: [{ epic: from, member: to }] };
  const note = writeCrossNote(links);
  assert.ok(note.startsWith('# Card links\n\n' + marker + '\n'));
  assert.deepEqual(JSON.parse(note.split('\n').slice(3, -2).join('\n')), { version: 1, ...links });
  assert.deepEqual(readCrossNote(note), links);
  assert.equal(writeCrossNote(links, note), note);
});

test('an edited note keeps surrounding bytes, line endings and extensions', () => {
  const prefix = '\uFEFF# Notes\r\n\r\n```json\r\n{}\r\n```\r\n';
  const suffix = '\r\n\r\nAfter  ';
  const links = {
    ...empty,
    extra: { future: true },
    memberships: [{ epic: { ...from, x: 1 }, member: to, n: 3 }],
  };
  const note = prefix + block({ version: 1, ...links }).replaceAll('\n', '\r\n') + suffix;
  assert.equal(writeCrossNote(readCrossNote(note), note), note);
  const next = writeCrossNote(addCrossRelation(readCrossNote(note), edge), note);
  assert.ok(next.startsWith(prefix + marker + '\r\n'));
  assert.ok(next.endsWith('\r\n```' + suffix));
  assert.ok(!next.replaceAll('\r\n', '').includes('\n'));
  assert.deepEqual(readCrossNote(next), { ...links, relations: [edge] });
  assert.deepEqual(readCrossNote(writeCrossNote(empty, note)), { ...empty, extra: links.extra });
});

test('a foreign, ambiguous or damaged file is never overwritten', () => {
  const graph = { version: 1, ...empty };
  const good = block(graph);
  for (const note of [
    '',
    '# Card links',
    '```json\n{}\n```',
    '````md\n' + good + '\n````',
    good.slice(0, -3),
    good.replace(marker, marker + ' extra'),
    good + '\n' + good,
    good + '\n' + marker.toUpperCase(),
    block(null),
    block(empty),
    block({ ...graph, version: 2 }),
    block({ ...graph, memberships: null }),
    block({ ...graph, relations: [{ ...edge, type: 'future' }] }),
    marker + '\n{\n```',
  ]) {
    assert.equal(readCrossNote(note), undefined);
    assert.throws(() => writeCrossNote(empty, note));
  }
  assert.throws(() => writeCrossNote({ ...empty, relations: [{}] }));
});
