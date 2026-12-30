import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { URL } from 'node:url';

import { prepareBoardEdit, prepareCreateEdit, readBoard } from '../../packages/core/dist/index.js';

const fixture = (name) =>
  readFileSync(new URL('../fixtures/boards/' + name + '.md', import.meta.url), 'utf8');
const original = fixture('card-history');
const request = {
  blockId: 'new-1',
  actor: 'local',
  operationId: 'created-1',
  destination: 'Todo',
  title: 'План #size/M',
};
const row = '- [ ] План #size/M ^new-1';
const clock = () => new Date('2026-12-30T16:40:00Z');
const noClock = () => assert.fail('unexpected event');
const disabled = (source) =>
  source.replace('"kanban-starlane":"board"', '"kanban-starlane":"board","card-history":false');

test('creation preserves the description, existing cards and CRLF and retries without writing', () => {
  const source = original.replace('## Todo', '## Todo (3)\n\nDetails').replaceAll('\n', '\r\n');
  const result = prepareCreateEdit(source, request, clock, true);
  assert.equal(result.outcome, 'applied');
  const event = {
    at: '2026-12-30T16:40:00+00:00',
    type: 'created',
    lane: 'Todo',
    actor: 'local',
    operationId: 'created-1',
  };
  assert.equal(
    result.source,
    source
      .replace('- [ ] Write', row + '\r\n- [ ] Write')
      .replace('\r\n}', ',\r\n"new-1":' + JSON.stringify([event]) + '\r\n}')
  );
  assert.deepEqual(prepareCreateEdit(result.source, request, noClock, false), {
    source: result.source,
    outcome: 'replayed',
  });
  for (const change of [{ title: 'other' }, { blockId: 'another' }, { destination: 'Doing' }]) {
    assert.throws(() => prepareCreateEdit(result.source, { ...request, ...change }, clock, true));
  }
  assert.throws(() =>
    prepareCreateEdit(result.source.replace(row, row.replace('План', 'New')), request, clock, true)
  );
  assert.throws(() =>
    prepareCreateEdit(
      result.source.replace(
        '"type":"created","lane":"Todo","actor"',
        '"type":"moved","lane":"Todo","actor"'
      ),
      request,
      clock,
      true
    )
  );
  assert.throws(() => prepareCreateEdit(source, request, noClock, false), /Stale/);
});

test('empty lane and disabled history keep the existing footer byte-identical', () => {
  const source = disabled(original);
  const command = { ...request, destination: 'Doing' };
  const result = prepareCreateEdit(source, command, noClock, true);
  assert.equal(result.source, source.replace('## Doing\n\n', '## Doing\n\n' + row + '\n'));
  assert.throws(() => prepareCreateEdit(result.source, command, noClock, false), /Stale/);
  assert.throws(() => prepareCreateEdit(result.source, command, clock, true));
});

test('frontmatter history preference takes precedence over the footer', () => {
  const source = original.replace(
    'kanban-starlane: board',
    'kanban-starlane: board\ncard-history: false'
  );
  const result = prepareCreateEdit(source, request, noClock, true);
  assert.equal(result.source, source.replace('- [ ] Write', row + '\n- [ ] Write'));
  const enabled = disabled(source.replace('card-history: false', 'card-history: true'));
  assert.match(
    prepareCreateEdit(enabled, request, clock, true).source,
    /"operationId":"created-1"/
  );
});

test('new history goes before relations and epics without rewriting their bytes', () => {
  for (const kind of ['relations', 'epics']) {
    const source = fixture('card-' + kind);
    const { source: next } = prepareCreateEdit(source, request, clock, true);
    assert.equal(readBoard(next).cards[0].text, row);
    assert.ok(next.endsWith('\n\n' + source.slice(readBoard(source).footer)));
    assert.deepEqual(prepareCreateEdit(next, request, noClock, false), {
      source: next,
      outcome: 'replayed',
    });
  }
});

test('block IDs in cards, the Markdown tree and orphaned metadata remain reserved', () => {
  for (const source of [
    original.replace('^k3f9a2', '^new-1'),
    original.replace('^m1x2c3', '^new-1'),
    original.replace('^k3f9a2', '^k3f9a2\n    nested ^new-1'),
    original.replace('"k3f9a2"', '"new-1"'),
    fixture('card-relations').replace('"m7p2q1"', '"new-1"'),
    fixture('card-relations').replace('"k3f9a2"', '"new-1"'),
    fixture('card-epics').replace('"ep1mpt"', '"new-1"'),
    fixture('card-epics').replace('"k3f9a2"', '"new-1"'),
    fixture('card-epics').replace('"cards"', '"unknown"'),
    fixture('card-relations').replace('"card"', '"unknown"'),
    original.replace('"type"', '"unknown"'),
  ])
    assert.throws(() => prepareCreateEdit(disabled(source), request, clock, true));
});

test('creation refuses unsupported lanes, layout, recurrence and unsafe titles', () => {
  for (const source of [
    original.replace('## Doing', '## Todo'),
    original.replace('## Todo', '## Unknown'),
    original.replace('## Todo', '## Todo\n\n**Выполнено**'),
    original.replace('## Todo', '# Todo'),
    original.replace('## Todo', '## Todo\n\n1. Other'),
    original.replace('"kanban-starlane":"board"', '"kanban-starlane":"board","linked-lanes":{}'),
  ])
    assert.throws(() => prepareCreateEdit(source, request, clock, true));
  for (const title of [
    'Daily 🔁',
    'Daily [repeat:: day]',
    'a\n- [x] another',
    '%% kanban-starlane:history',
    'a ^b',
  ])
    assert.throws(() => prepareCreateEdit(original, { ...request, title }, clock, true));
});

test('later moves and status edits keep the history preference used for creation', () => {
  const source = original.replace(
    'kanban-starlane: board',
    'kanban-starlane: board\ncard-history: false'
  );
  const created = prepareCreateEdit(source, request, noClock, true).source;
  const moved = prepareBoardEdit(
    created,
    { ...request, operationId: 'next', destination: 'Doing' },
    noClock,
    true
  ).source;
  const checked = prepareBoardEdit(
    moved,
    { blockId: request.blockId, actor: request.actor, operationId: 'check', done: true },
    noClock,
    true
  ).source;
  assert.ok(checked.includes('## Doing\n\n- [x] План #size/M ^new-1'));
  assert.equal(checked.slice(readBoard(checked).footer), source.slice(readBoard(source).footer));
});
