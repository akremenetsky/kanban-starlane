import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';

import { command } from '../../packages/cli/dist/commands.js';
import { changeStatus } from '../../packages/core/dist/index.js';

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
  assert.equal(JSON.parse(call('complete', approval).content[0].text).changed, true);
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
