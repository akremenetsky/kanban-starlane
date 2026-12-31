import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { test } from 'node:test';

import { command } from '../../packages/cli/dist/commands.js';
import { prepareWriteCommand, readBoard } from '../../packages/core/dist/index.js';
import { source, toolFixture } from './toolFixture.mjs';

const board = 'Board.md';
const policy = { actor: 'local', boards: [board], profile: 'autonomous' };
const archive = { board, action: 'archive', blockId: 'k3f9a2', operationId: 'a', revision: 'v1' };
const restore = { ...archive, action: 'restore', destination: 'Doing', operationId: 'r' };
const at = '2030-01-02T03:04:05+00:00';
const clock = () => new Date(at);
const noClock = () => assert.fail('No event expected');
const apply = (source, req, revision = 'v1', now = clock) =>
  prepareWriteCommand({ board, source, revision }, req, policy, now);
const settings = (values) => source.replace('{"kanban-starlane":"board"}', JSON.stringify(values));

test('archive and restore record only placement and keep the original open mark', () => {
  const before = source.replace('## Doing\n', '## Doing\n\n**Complete**');
  const archived = apply(before, { ...archive, done: true, destination: 'Doing', actor: 'spoof' });
  assert.equal(archived.outcome, 'applied');
  const row = '- [ ] Write report ^k3f9a2';
  const event = (type, lane, operationId) =>
    JSON.stringify({ at, type, lane, actor: 'local', operationId });
  const archiveEvent = event('archived', 'Todo', 'a');
  assert.equal(
    archived.source,
    before
      .replace(row + '\n', '')
      .replace('Old card ^m1x2c3', 'Old card ^m1x2c3\n' + row)
      .replace('"type":"edited"}]', '"type":"edited"},' + archiveEvent + ']')
  );
  const restored = apply(archived.source, restore);
  assert.equal(restored.outcome, 'applied');
  assert.equal(
    restored.source,
    archived.source
      .replace(row + '\n', '')
      .replace('**Complete**\n', '**Complete**\n' + row + '\n')
      .replace(archiveEvent, archiveEvent + ',' + event('restored', 'Doing', 'r'))
  );
  assert.equal(
    readBoard(restored.source).cards.find((c) => c.id === archive.blockId).archived,
    false
  );
});

test('retries cannot undo a later transfer or change the approved restoration list', () => {
  const archived = apply(source, archive).source;
  const active = apply(archived, restore).source;
  const again = apply(active, { ...archive, operationId: 'a2' }).source;
  for (const [current, req] of [
    [active, archive],
    [again, restore],
  ]) {
    assert.deepEqual(apply(current, req, 'v2', noClock), { source: current, outcome: 'replayed' });
  }
  for (const req of [
    { ...restore, destination: 'Todo' },
    { ...archive, operationId: 'r' },
    { ...archive, blockId: 'm1x2c3' },
  ])
    assert.throws(() => apply(active, req, 'v2', noClock), /Operation ID was reused/);
  assert.throws(() => apply(source, restore, 'v1', noClock));
  assert.deepEqual(apply(active, { ...restore, operationId: 'another' }, 'v1', noClock), {
    source: active,
    outcome: 'unchanged',
  });
  assert.deepEqual(apply(archived, { ...archive, operationId: 'another' }, 'v1', noClock), {
    source: archived,
    outcome: 'unchanged',
  });
});

test('history off preserves earlier events and rejects stale retries without reading a clock', () => {
  for (const before of [
    settings({ 'card-history': false }),
    source.replace('kanban-starlane: board', 'kanban-starlane: board\ncard-history: false'),
  ]) {
    const archived = apply(before, archive, 'v1', noClock).source;
    const active = apply(archived, restore, 'v1', noClock).source;
    for (const [md, req] of [
      [archived, archive],
      [active, restore],
    ]) {
      assert.equal(md.slice(readBoard(md).footer), before.slice(readBoard(before).footer));
      assert.throws(() => apply(md, req, 'v2', noClock), /Stale revision/);
    }
  }
});

test('archive capacity and date preferences honor YAML precedence without deleting data', () => {
  const dated = settings({ 'archive-with-date': true, 'max-archive-size': 1 });
  const yaml = dated.replace(
    'kanban-starlane: board',
    'kanban-starlane: board\narchive-with-date: false\nmax-archive-size: 2'
  );
  for (const before of [
    yaml,
    settings({ 'max-archive-size': 0 }),
    settings({ 'max-archive-size': -1 }),
  ]) {
    assert.equal(apply(before, archive).outcome, 'applied');
  }
  const datedText = dated.replace('Old card', '2026-12-30 | Old card');
  const active = apply(datedText, { ...restore, blockId: 'm1x2c3' });
  assert.match(active.source, /## Doing\n\n- \[x\] 2026-12-30 \| Old card \^m1x2c3/);
});

test('requires host support or a unique identity before any write or journal staging', async (t) => {
  const { file, grant, config } = await toolFixture(t);
  await grant({ profile: 'autonomous' });
  const archived = { ...restore, blockId: 'm1x2c3' };
  for (const [before, req] of [
    [source.replace('Write report', '🔁 Daily'), archive],
    [source.replace('[ ] Write', '[/] Write'), archive],
    [source.replace('Old card', 'Repeat [repeat:: daily]'), archived],
    [source.replace('[x] Old', '[-] Old'), archived],
    [source.replace('^m1x2c3', '^k3f9a2'), archive],
    [source.replace('"created"', 'bad'), archive],
    [source.replace('## Todo', '## Doing'), archived],
    [source, { ...archived, destination: 'Missing' }],
    [settings({ 'max-archive-size': 1 }), archive],
    [settings({ 'max-archive-size': '1' }), archive],
    [settings({ 'archive-with-date': true }), archive],
    [
      source.replace('kanban-starlane: board', 'kanban-starlane: board\narchive-with-date: true'),
      archive,
    ],
    [settings({ 'linked-lanes': {} }), archive],
    [settings({ 'linked-lanes': {} }), archived],
  ]) {
    await writeFile(file, before);
    const { revision } = await command(config, { board, action: 'list' });
    await assert.rejects(command(config, { ...req, revision }));
    assert.equal(await readFile(file, 'utf8'), before);
    assert.deepEqual((await readdir(dirname(file))).sort(), ['Board.md', 'policy.json']);
  }
});

test('archive history does not swallow an earlier block in a hand-edited footer', () => {
  const relations =
    '%% kanban-starlane:relations\n```\n{\n"k3f9a2":[{"type":"blocks","card":"m1x2c3"}]\n}\n```\n%%\n\n';
  const input = source.replace(
    '%% kanban-starlane:history',
    relations + '%% kanban-starlane:history'
  );
  const archived = apply(input, archive).source;
  assert.ok(archived.includes('\n\n' + relations + '%% kanban-starlane:history'));
  assert.equal(apply(archived, archive, 'v2', noClock).outcome, 'replayed');
});

test('a duplicate settings block cannot hide archive restrictions', () => {
  const before = source.replace(
    '%% kanban-starlane:settings',
    '%% kanban-starlane:settings\n```\n{"max-archive-size":1}\n```\n%%\n\n%% kanban-starlane:settings'
  );
  assert.throws(() => apply(before, archive, 'v1', noClock), /Cannot verify board settings/);
});

test('CLI and MCP fail closed when a history-free retry refers to stale bytes', async (t) => {
  const { file, config, grant, run, mcp } = await toolFixture(t);
  const original = settings({ 'card-history': false });
  await writeFile(file, original);
  await grant({ profile: 'autonomous' });
  const cli = (request) => run('cli', '', [JSON.stringify(request)]);
  const revision = cli({ action: 'list', board }).revision;
  const stored = cli({ ...archive, revision });
  const archived = await readFile(file, 'utf8');
  assert.equal(stored.outcome, 'applied');
  const call = (name, args) => mcp('tools/call', { name, arguments: args });
  const args = { board, blockId: archive.blockId, operationId: archive.operationId, revision };
  assert.equal(call('archive', args).isError, true);
  assert.equal(await readFile(file, 'utf8'), archived);
  const { action, ...request } = { ...restore, revision: stored.revision };
  assert.equal(JSON.parse(call(action, request).content[0].text).outcome, 'applied');
  const active = await readFile(file, 'utf8');
  await assert.rejects(command(config, { action, ...request }), /Stale revision/);
  assert.equal(await readFile(file, 'utf8'), active);
  assert.equal(active.slice(readBoard(active).footer), original.slice(readBoard(original).footer));
});
