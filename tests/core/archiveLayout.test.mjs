import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { relocateArchive } from '../../packages/core/dist/archiveLayout.js';
import { readBoard } from '../../packages/core/dist/board.js';

const fixture = (name) => readFileSync('tests/fixtures/boards/' + name + '.md', 'utf8');
const original = fixture('completion-rules');
const archive = '***\n\n## Archive\n\n';
const old = '- [ ] Old spike ^s9p1ke';
const active = '- [ ] Parse CSV #size/M ^k3f9a2';
const relocate = (source, id, lane) => relocateArchive(readBoard(source), id, lane).source;

test('create a canonical archive and remove it on restore, preserving every other byte', () => {
  for (const eol of ['\n', '\r\n']) {
    const input = fixture('card-history').replace(archive + '- [x] Old card ^m1x2c3', '');
    const row = '- [ ] Write report ^k3f9a2';
    const expected = input
      .replace(row + '\n', '')
      .replace('\n\n%% kanban-starlane:history', archive + row + '\n\n%% kanban-starlane:history');
    const source = input.replaceAll('\n', eol);
    const archived = relocate(source, 'k3f9a2');
    assert.equal(archived, expected.replaceAll('\n', eol));
    assert.equal(relocate(archived, 'k3f9a2', 'Todo'), source);
  }
});

test('append to a translated archive and restore to a completing lane without checking the card', () => {
  const source = original
    .replace('## Archive', '## Архивировать')
    .replace('## Done', '## Done (3)\n\nKeep this description');
  const moved = relocate(source, 'k3f9a2');
  assert.equal(moved, source.replace(active + '\n', '').replace(old, old + '\n' + active));
  const restored = relocate(moved, 's9p1ke', 'Done');
  assert.equal(
    restored,
    moved.replace(old + '\n', '').replace('**Complete**\n', '**Complete**\n' + old + '\n')
  );
  const last = relocate(restored, 'k3f9a2', 'Done');
  assert.equal(
    last,
    restored
      .replace(archive.replace('Archive', 'Архивировать') + active, '')
      .replace(old, active + '\n' + old)
  );
});

test('move nested continuations with the original and keep adjacent cards, descriptions and metadata', () => {
  for (const indent of ['    ', '\t']) {
    const row = active + '\n' + indent + 'detail\n' + indent + '- [ ] nested';
    const source = original
      .replace(active, row)
      .replace('## Todo', '## Todo (4)\n\nDescription')
      .replaceAll('\n', '\r\n');
    const moved = relocate(source, 'k3f9a2');
    const text = row.replaceAll('\n', '\r\n');
    assert.equal(moved, source.replace(text + '\r\n', '').replace(old, old + '\r\n' + text));
    const restored = relocate(moved, 'k3f9a2', 'Todo');
    assert.equal(
      restored,
      source.replace(text + '\r\n', '').replace('- [ ] Importer', text + '\r\n- [ ] Importer')
    );
  }
});

test('restore to an empty lane and re-archive its only card with identical bytes', () => {
  const source = fixture('card-history');
  const restored = relocate(source, 'm1x2c3', 'Doing');
  assert.ok(restored.includes('## Doing\n\n- [x] Old card ^m1x2c3\n'));
  assert.equal(relocate(restored, 'm1x2c3'), source);
});

test('refuse ambiguous IDs and lanes, malformed boundaries, hidden continuations and stray prose', () => {
  for (const source of [
    original.replace('^s9p1ke', '^k3f9a2'),
    original.replace('Unrelated card', 'Unrelated card\n    nested ^k3f9a2'),
    original.replace('## Todo', '# Todo'),
    original.replace(active, active + '\nUnindented continuation'),
    original.replace(old, old + '\n\nText below the archive'),
    original.replace(old, ''),
    original.replace(old, old + '\n\n' + archive + '- [ ] Another'),
    original.replace(old, old + '\n\n## Another lane'),
    original.replace('***', '***\n\ninterruption'),
    original.replace('## Archive', '## Archive\n\nUnexpected description'),
    original.replace('## Done', 'Trailing prose\n\n## Done'),
  ])
    assert.throws(() => relocate(source, 'k3f9a2'));
  assert.throws(() => relocate(original, 's9p1ke', 'Missing'));
  assert.throws(() => relocate(original.replace('## Done', '## Todo'), 's9p1ke', 'Todo'));
  assert.throws(() => relocate(original, 'k3f9a2', 'Done'));
  assert.throws(() => relocate(original, 's9p1ke'));
  assert.throws(() => relocate(original, 'absent'));
});

test('the only card in a canonical board leaves a reusable empty lane, but compact layouts fail closed', () => {
  const header = '---\n\nkanban-starlane: board\n\n---\n\n## Today\n\n';
  const footer = original.slice(original.indexOf('%% kanban-starlane:settings'));
  const source = header + active + '\n\n\n\n\n' + footer;
  const archived = relocate(source, 'k3f9a2');
  assert.equal(archived, header + '\n\n' + archive + active + '\n\n' + footer);
  assert.equal(relocate(archived, 'k3f9a2', 'Today'), source);
  const compact = header + active + '\n\n' + footer;
  assert.throws(() => relocate(compact, 'k3f9a2'), /Requires host integration/);
  assert.throws(
    () => relocate(archived.replace('***\n\n', '***\n'), 'k3f9a2', 'Today'),
    /Requires host integration/
  );
});
