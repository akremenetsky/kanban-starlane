import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';

import { command } from '../../packages/cli/dist/commands.js';
import { changeStatus, prepareStatusCommand } from '../../packages/core/dist/index.js';

const source = await readFile('tests/fixtures/boards/card-history.md', 'utf8');
const request = { blockId: 'k3f9a2', operationId: 'r1', actor: 'test', done: true };
const clock = () => new Date(0);
test('rejects unsupported inputs without writing', () => {
  for (const md of [
    source.replace('Write', '🔁 Write'),
    source.replace('No history yet', 'Copy ^k3f9a2'),
    source.replace('Write', '[repeat:: daily] Write'),
    source.replace('"created"', 'bad'),
    source.replace('kanban-starlane: board', 'kanban-plugin: board'),
  ]) {
    assert.throws(() => changeStatus(md, request, clock));
  }
});
test('retry after reopening never replays completion', () => {
  const completed = changeStatus(source, request, clock);
  const reopened = changeStatus(completed, { ...request, operationId: 'r2', done: false }, clock);
  assert.equal(changeStatus(reopened, request, clock), reopened);
  assert.throws(() => changeStatus(reopened, { ...request, done: false }, clock));
});
test('disposable vault, authorization, concurrent revisions and persisted retries', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'sl-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const file = join(dir, 'Board.md');
  await writeFile(file, source);
  const config = join(dir, 'policy.json');
  const policy = { vault: dir, boards: ['Board.md'], actor: 'test', profile: 'assistant' };
  await writeFile(config, JSON.stringify(policy));
  const read = { action: 'list', board: 'Board.md' };
  const { revision } = await command(config, read);
  const edit = { ...read, action: 'complete', blockId: 'k3f9a2', revision, operationId: '1' };
  await assert.rejects(command(config, { ...read, board: '../Board.md' }));
  await assert.rejects(command(config, { ...edit, approved: true }));
  await writeFile(config, JSON.stringify({ ...policy, profile: 'autonomous' }));
  const results = await Promise.allSettled([
    command(config, edit),
    command(config, { ...edit, operationId: '2' }),
  ]);
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  const success = results.findIndex((r) => r.status === 'fulfilled');
  assert.equal(
    (await command(config, { ...edit, operationId: String(success + 1) })).changed,
    false
  );
  await assert.rejects(command(config, { ...edit, operationId: '3' }));
  const saved = await readFile(file, 'utf8');
  assert.equal(saved.match(/"actor":"test"/g).length, 1);
  assert.ok(saved.includes('[x] Write report'));
});

test('MCP uses host policy, honors revocation and denies agent-supplied approvals', async (t) => {
  const { spawnSync } = await import('node:child_process');
  const dir = await mkdtemp(join(tmpdir(), 'sl-mcp-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const config = join(dir, 'policy.json');
  const file = join(dir, 'Board.md');
  await writeFile(file, source);
  const policy = { vault: dir, actor: 'hermes', boards: ['Board.md'], profile: 'assistant' };
  await writeFile(config, JSON.stringify(policy));
  const call = (name, args) => {
    const input =
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name, arguments: args },
      }) + '\n';
    const child = spawnSync(process.execPath, ['packages/mcp/dist/index.js', config], {
      input,
      encoding: 'utf8',
    });
    assert.equal(child.status, 0, child.stderr);
    return JSON.parse(child.stdout).result;
  };
  const revision = JSON.parse(call('list', { board: 'Board.md' }).content[0].text).revision;
  const approval = {
    board: 'Board.md',
    revision,
    blockId: 'k3f9a2',
    operationId: 'a1',
    action: 'complete',
  };
  assert.equal(call('complete', { ...approval, approved: true }).isError, true);
  await writeFile(config, JSON.stringify({ ...policy, approval }));
  assert.equal(call('complete', { ...approval, operationId: 'different' }).isError, true);
  const session = join(dir, '.starlane-session');
  const marker = join(session, 'host-obsidian');
  await mkdir(session);
  await writeFile(marker, '');
  assert.equal(call('complete', { ...approval, guarded: false }).isError, true);
  assert.equal(await readFile(file, 'utf8'), source);
  await unlink(marker);
  const modified = source.replace('No history yet', 'Edited in Obsidian');
  await writeFile(file, modified);
  assert.equal(call('complete', approval).isError, true);
  assert.equal(await readFile(file, 'utf8'), modified);
  await writeFile(file, source);
  const first = JSON.parse(call('complete', approval).content[0].text);
  assert.equal(first.outcome, 'applied');
  assert.equal(JSON.parse(call('complete', approval).content[0].text).outcome, 'replayed');
  const reopen = { ...approval, action: 'reopen', revision: first.revision, operationId: 'a2' };
  assert.equal(call('reopen', reopen).isError, true);
  await writeFile(config, JSON.stringify({ ...policy, approval: reopen }));
  assert.equal(call('complete', approval).isError, true);
  const result = JSON.parse(call('reopen', { ...reopen, actor: 'spoof' }).content[0].text);
  assert.equal(result.outcome, 'applied');
  const saved = await readFile(file, 'utf8');
  assert.equal(saved.match(/"actor":"hermes"/g).length, 2);
  assert.ok(saved.includes('[ ] Write report'));
  assert.deepEqual(await command(config, reopen), {
    changed: false,
    revision: result.revision,
    outcome: 'replayed',
  });
  await writeFile(
    config,
    JSON.stringify({ ...policy, profile: 'autonomous', overrides: { complete: null } })
  );
  assert.equal(
    call('complete', { ...approval, revision: result.revision, operationId: 'bad' }).isError,
    true
  );
  assert.equal(await readFile(file, 'utf8'), saved);
  await writeFile(config, JSON.stringify({ ...policy, boards: [] }));
  assert.equal(call('list', { board: 'Board.md' }).isError, true);
  assert.equal(call('complete', approval).isError, true);
});

test('refuses a recurring task without changing the board or leaving a lock', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'sl-recurrence-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const board = 'Board.md';
  const file = join(dir, board);
  const config = join(dir, 'policy.json');
  const recurring = source.replace('Write report', 'Write report 🔁 every week');
  await writeFile(file, recurring);
  await writeFile(
    config,
    JSON.stringify({ vault: dir, boards: [board], actor: 'test', profile: 'autonomous' })
  );
  const { revision } = await command(config, { action: 'list', board });
  const edit = { action: 'complete', board, revision, blockId: 'k3f9a2', operationId: 'repeat' };
  await assert.rejects(command(config, edit), /Requires host integration/);
  assert.equal(await readFile(file, 'utf8'), recurring);
  await assert.rejects(readFile(file + '.starlane-lock'), { code: 'ENOENT' });
});

test('guarded commands fail closed on missing or busy sessions and resume after cleanup', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'sl-session-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const board = 'Board.md';
  const config = join(dir, 'policy.json');
  const file = join(dir, board);
  const session = join(dir, '.starlane-session');
  const host = join(session, 'host-crash');
  const writer = join(session, 'writer.lock');
  await writeFile(file, source);
  const policy = { vault: dir, boards: [board], actor: 'test', profile: 'autonomous' };
  await writeFile(config, JSON.stringify({ ...policy, guarded: true }));
  const { revision } = await command(config, { action: 'list', board });
  const edit = { action: 'complete', board, revision, blockId: 'k3f9a2', operationId: 'guarded' };
  await assert.rejects(command(config, edit), /Invalid Starlane session/);
  await mkdir(session);
  await writeFile(host, '');
  await assert.rejects(command(config, edit), /unresolved Starlane session/);
  await writeFile(config, JSON.stringify(policy));
  await assert.rejects(command(config, edit), /unresolved Starlane session/);
  await unlink(host);
  await writeFile(writer, 'other');
  await assert.rejects(command(config, edit), { code: 'EEXIST' });
  assert.equal(await readFile(writer, 'utf8'), 'other');
  assert.equal(await readFile(file, 'utf8'), source);
  await unlink(writer);
  await writeFile(config, JSON.stringify({ ...policy, guarded: true }));
  assert.equal((await command(config, edit)).changed, true);
  assert.deepEqual(await readdir(session), []);
});

test('CLI refuses archived status changes on a localized board without writing', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'sl-archive-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const board = 'Board.md';
  const file = join(dir, board);
  const config = join(dir, 'policy.json');
  const original = (await readFile('tests/fixtures/boards/completion-rules.md', 'utf8')).replace(
    '## Archive',
    '## Архивировать'
  );
  await writeFile(file, original);
  await writeFile(
    config,
    JSON.stringify({ vault: dir, boards: [board], actor: 'test', profile: 'autonomous' })
  );
  const { revision } = await command(config, { action: 'list', board });
  await assert.rejects(
    command(config, {
      action: 'complete',
      board,
      revision,
      blockId: 's9p1ke',
      operationId: 'archived',
    }),
    /Requires host integration/
  );
  assert.equal(await readFile(file, 'utf8'), original);
});

test('CLI distinguishes a persisted transition, a no-op and an old retry after reopening', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'sl-outcome-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const board = 'Board.md';
  const file = join(dir, board);
  const config = join(dir, 'policy.json');
  await writeFile(file, source);
  await writeFile(
    config,
    JSON.stringify({ vault: dir, boards: [board], actor: 'local', profile: 'autonomous' })
  );
  const list = () => command(config, { action: 'list', board });
  const edit = {
    action: 'complete',
    board,
    revision: (await list()).revision,
    blockId: request.blockId,
    operationId: 'first',
  };
  const first = await command(config, edit);
  assert.equal(first.outcome, 'applied');
  assert.equal(first.changed, true);
  assert.equal(first.revision, (await list()).revision);
  const completed = await readFile(file, 'utf8');
  assert.deepEqual(
    await command(config, { ...edit, revision: first.revision, operationId: 'second' }),
    { changed: false, outcome: 'unchanged', revision: first.revision }
  );
  assert.equal(await readFile(file, 'utf8'), completed);
  const reopen = { ...edit, revision: first.revision, operationId: 'third', action: 'reopen' };
  const last = await command(config, reopen);
  assert.equal(last.outcome, 'applied');
  const reopened = await readFile(file, 'utf8');
  for (const retry of [edit, reopen]) {
    assert.deepEqual(await command(config, retry), {
      changed: false,
      outcome: 'replayed',
      revision: last.revision,
    });
  }
  await assert.rejects(command(config, { ...edit, operationId: 'fresh' }), /Stale revision/);
  assert.equal(await readFile(file, 'utf8'), reopened);
});

test('rejects conflicting recorded identities even when the first event matches', () => {
  const completed = changeStatus(source, request, clock);
  const conflict = completed.replace(
    '"m1x2c3":[{',
    '"m1x2c3":[{"operationId":"r1","actor":"test",'
  );
  assert.throws(() => changeStatus(conflict, request, clock, false), /Operation ID was reused/);
});

test('binds a command to its board, policy actor and clock and never treats list as reopen', () => {
  const policy = { boards: ['A.md', 'B.md'], actor: 'owner', profile: 'autonomous' };
  const snapshot = { board: 'A.md', source, revision: 'before' };
  const edit = {
    board: 'A.md',
    revision: 'before',
    action: 'complete',
    blockId: request.blockId,
    operationId: 'c1',
    actor: 'spoof',
  };
  let ticks = 0;
  const apply = (cmd, board = snapshot) =>
    prepareStatusCommand(board, cmd, policy, () => new Date(++ticks * 1000));
  assert.throws(() => apply({ ...edit, board: 'B.md' }), /Wrong board/);
  assert.throws(() => apply({ ...edit, action: 'list' }), /Unsupported action/);
  const result = apply(edit);
  assert.match(
    result.source,
    /"at":"1970-01-01T00:00:01\+00:00","type":"checked","mark":"x","actor":"owner","operationId":"c1"/
  );
  const after = { ...snapshot, source: result.source, revision: 'after' };
  assert.equal(apply(edit, after).outcome, 'replayed');
  assert.equal(ticks, 1);
  const disabled = {
    ...snapshot,
    source: source.replace(
      '"kanban-starlane":"board"',
      '"kanban-starlane":"board","card-history":false'
    ),
  };
  const changed = apply(edit, disabled);
  assert.equal(changed.source, disabled.source.replace('[ ] Write', '[x] Write'));
  assert.throws(() => apply(edit, { ...after, source: changed.source }), /Stale revision/);
  assert.equal(ticks, 1);
});

test('access to a linked view never authorizes edits to its source cards', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'sl-linked-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const config = join(dir, 'policy.json');
  const board = 'Linked.md';
  const linked = await readFile('tests/fixtures/boards/linked-lanes.md', 'utf8');
  await mkdir(join(dir, 'Boards'));
  await writeFile(join(dir, board), linked);
  await writeFile(join(dir, 'Boards/Work.md'), source);
  await writeFile(
    config,
    JSON.stringify({ vault: dir, actor: 'local', profile: 'autonomous', boards: [board] })
  );
  const { revision } = await command(config, { action: 'list', board });
  const edit = { action: 'complete', board, revision, operationId: 'one', blockId: 'k3f9a2' };
  await assert.rejects(command(config, edit), /Invalid or ambiguous request/);
  await assert.rejects(command(config, { ...edit, board: 'Boards/Work.md' }), /Scope denied/);
  assert.equal(await readFile(join(dir, board), 'utf8'), linked);
  assert.equal(await readFile(join(dir, 'Boards/Work.md'), 'utf8'), source);
});
