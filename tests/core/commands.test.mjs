import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';

import { command } from '../../packages/cli/dist/commands.js';
import {
  authorize,
  changeStatus,
  prepareStatusCommand,
  prepareWriteCommand,
} from '../../packages/core/dist/index.js';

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

async function toolFixture(t) {
  const { spawnSync } = await import('node:child_process');
  const vault = await mkdtemp(join(tmpdir(), 'sl-tools-'));
  t.after(() => rm(vault, { recursive: true, force: true }));
  const board = 'Board.md',
    file = join(vault, board),
    config = join(vault, 'policy.json');
  await writeFile(file, source);
  const policy = { vault, boards: [board], actor: 'local', profile: 'assistant' };
  const grant = (changes) => writeFile(config, JSON.stringify({ ...policy, ...changes }));
  await grant({});
  const listed = await command(config, { action: 'list', board });
  const run = (tool, input, extra = []) => {
    const child = spawnSync(
      process.execPath,
      ['packages/' + tool + '/dist/index.js', config, ...extra],
      { input, encoding: 'utf8' }
    );
    assert.equal(child.status, 0, child.stderr);
    return JSON.parse(child.stdout);
  };
  const mcp = (method, params) =>
    run('mcp', JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) + '\n').result;
  return { board, file, config, grant, listed, run, mcp };
}

test('CLI moves once to an approved lane and MCP recognizes the original destination on retry', async (t) => {
  const { board, file, config, grant, listed, run, mcp } = await toolFixture(t);
  assert.deepEqual(
    listed.lanes.map((l) => l.title),
    ['Todo', 'Doing']
  );
  const approval = {
    action: 'move',
    board,
    blockId: request.blockId,
    operationId: 'm1',
    revision: listed.revision,
    destination: 'Doing',
  };
  assert.ok(
    mcp('tools/list')
      .tools.find((tool) => tool.name === 'move')
      .inputSchema.required.includes('destination')
  );
  const invoke = (args) => mcp('tools/call', { name: 'move', arguments: args });
  assert.equal(invoke({ ...approval, approved: true }).isError, true);
  await grant({ approval });
  assert.equal(invoke({ ...approval, destination: 'Todo' }).isError, true);
  assert.equal(await readFile(file, 'utf8'), source);
  const saved = run('cli', '', [JSON.stringify(approval)]);
  assert.equal(saved.outcome, 'applied');
  const changed = await readFile(file, 'utf8');
  assert.match(changed, /## Doing\n\n- \[ \] Write report \^k3f9a2/);
  assert.match(
    changed,
    /"type":"moved","from":"Todo","to":"Doing","actor":"local","operationId":"m1"/
  );
  assert.equal(JSON.parse(invoke(approval).content[0].text).outcome, 'replayed');
  await grant({ profile: 'autonomous' });
  await assert.rejects(command(config, { ...approval, destination: 'Todo' }), /reused/);
  await assert.rejects(command(config, { ...approval, action: 'complete' }), /reused/);
  await assert.rejects(command(config, { ...approval, operationId: 'new' }), /Stale revision/);
  const next = { ...approval, revision: saved.revision, operationId: 'm2' };
  assert.equal((await command(config, next)).outcome, 'unchanged');
  assert.equal(await readFile(file, 'utf8'), changed);
  const returned = JSON.parse(invoke({ ...next, destination: 'Todo' }).content[0].text);
  assert.equal(returned.outcome, 'applied');
  assert.equal((await command(config, approval)).outcome, 'replayed');
  assert.match(await readFile(file, 'utf8'), /## Todo\n\n- \[ \] Write report/);
  await grant({ profile: 'autonomous', overrides: { move: 'deny' } });
  assert.equal(invoke(approval).isError, true);
});

const create = {
  action: 'create',
  board: 'Board.md',
  blockId: 'new-1',
  operationId: 'add-1',
  revision: 'before',
  destination: 'Todo',
  title: 'Сверить план',
};

test('create checks proactive access, the full proposal and one safe card identity', () => {
  const policy = { boards: [create.board, 'Other.md'], actor: 'local', profile: 'autonomous' };
  authorize(policy, create);
  const advisor = { ...policy, profile: 'advisor', approval: create };
  assert.throws(() => authorize(advisor, create), /Operation denied/);
  authorize({ ...advisor, overrides: { create: 'confirm' } }, create);
  for (const patch of [
    { title: 'Different' },
    { destination: 'Doing' },
    { revision: 'after' },
    { board: 'Other.md' },
    { operationId: 'add-2' },
    { blockId: 'new-2' },
    { action: 'move' },
  ]) {
    assert.throws(
      () =>
        authorize({ ...policy, profile: 'assistant', approval: create }, { ...create, ...patch }),
      /Requires trusted approval/
    );
  }
  for (const title of [
    null,
    false,
    3,
    '',
    ' ',
    ' title',
    'a\nb',
    'a\rb',
    'a\0b',
    'a\u2028b',
    'a<br>b',
    'a ^id',
    '%% kanban-starlane:history',
    'a\ud800',
    '[a](%ff)',
    '[a] [b]',
  ]) {
    assert.throws(() => authorize(policy, { ...create, title }));
  }
  for (const blockId of ['^id', 'id!', 'a b', 'constructor', 'toString', '__proto__'])
    assert.throws(() => authorize(policy, { ...create, blockId }));
  for (const destination of [null, 1, '', 'A\nB'])
    assert.throws(() => authorize(policy, { ...create, destination }));
});

test('MCP creates one approved card and CLI replays the same request after persistence', async (t) => {
  const { file, config, grant, listed, run, mcp } = await toolFixture(t);
  const { action, ...args } = { ...create, revision: listed.revision };
  const approval = { ...args, action };
  const schema = mcp('tools/list').tools.find((tool) => tool.name === action)?.inputSchema;
  assert.ok(schema);
  assert.deepEqual(schema.required.sort(), Object.keys(args).sort());
  const invoke = (extra = {}) =>
    mcp('tools/call', { name: action, arguments: { ...args, ...extra } });
  assert.equal(invoke({ approval, approved: true }).isError, true);
  await grant({ approval });
  assert.equal(invoke({ title: 'Different' }).isError, true);
  assert.equal(invoke({ destination: 'Doing' }).isError, true);
  assert.equal(await readFile(file, 'utf8'), source);
  const saved = JSON.parse(invoke({ actor: 'spoof', done: true }).content[0].text);
  assert.equal(saved.outcome, 'applied');
  const changed = await readFile(file, 'utf8');
  assert.match(changed, /## Todo\n\n- \[ \] Сверить план \^new-1\n- \[ \] Write report/);
  assert.match(changed, /"type":"created","lane":"Todo","actor":"local","operationId":"add-1"/);
  assert.deepEqual(run('cli', '', [JSON.stringify(approval)]), {
    changed: false,
    outcome: 'replayed',
    revision: saved.revision,
  });
  await grant({ profile: 'autonomous' });
  await assert.rejects(
    command(config, { ...approval, blockId: 'new-2', operationId: 'add-2' }),
    /Stale revision/
  );
  await grant({ profile: 'autonomous', overrides: { create: 'deny' } });
  assert.equal(invoke().isError, true);
  assert.equal(await readFile(file, 'utf8'), changed);
});

test('move refuses unsupported layouts, ambiguous lists, custom tasks and status changes', async (t) => {
  const vault = await mkdtemp(join(tmpdir(), 'sl-move-denied-'));
  t.after(() => rm(vault, { recursive: true, force: true }));
  const board = 'Board.md',
    file = join(vault, board),
    config = join(vault, 'policy.json');
  await writeFile(
    config,
    JSON.stringify({ vault, boards: [board], actor: 'local', profile: 'autonomous' })
  );
  for (const md of [
    source.replace('## Doing', '## Later'),
    source.replace(' ^k3f9a2', '').replace(' ^m1x2c3', ' ^k3f9a2'),
    source.replace('## Doing', '## Doing\n\n## Doing (2)'),
    source.replace('## Doing', '## Todo\n\n## Doing'),
    source.replace('## Doing', '## Doing\n\n**Выполнено**'),
    source.replace('## Todo', '## Todo\n\n**Complete**').replace('[ ] Write', '[x] Write'),
    source.replace('"kanban-starlane":"board"', '"kanban-starlane":"board","linked-lanes":{}'),
    source.replace('Write', '🔁 Write'),
    source.replace('[ ] Write', '[/] Write'),
    source.replace('No history yet', 'Other ^k3f9a2'),
    source.replace('## Doing', '## Doing\n\n* unrelated list'),
    source.replace('"created"', 'invalid'),
  ]) {
    await writeFile(file, md);
    const { revision } = await command(config, { action: 'list', board });
    await assert.rejects(
      command(config, {
        action: 'move',
        board,
        revision,
        blockId: request.blockId,
        operationId: 'deny',
        destination: 'Doing',
      })
    );
    assert.equal(await readFile(file, 'utf8'), md);
    assert.deepEqual((await readdir(vault)).sort(), ['Board.md', 'policy.json']);
  }
});

test('a move without history retains CRLF, multiline text, descriptions and unrelated bytes', () => {
  const md = source
    .replace(' ^k3f9a2', ' ^k3f9a2\n    continuation\n    - nested')
    .replace('## Doing\n', '## Doing (3)\n\nKeep *this*.\n\n- [x] Existing\n')
    .replace('"kanban-starlane":"board"', '"kanban-starlane":"board","card-history":false')
    .replaceAll('\n', '\r\n');
  const board = 'Board.md';
  const cmd = {
    board,
    action: 'move',
    revision: 'before',
    blockId: request.blockId,
    operationId: 'once',
    destination: 'Doing',
  };
  const policy = { boards: [board], profile: 'autonomous', actor: 'cli' };
  const apply = (source, revision) =>
    prepareWriteCommand({ board, source, revision }, cmd, policy, () => assert.fail());
  const row = '- [ ] Write report ^k3f9a2\r\n    continuation\r\n    - nested\r\n';
  const result = apply(md, 'before');
  assert.equal(
    result.source,
    md.replace(row, '').replace('- [x] Existing', row + '- [x] Existing')
  );
  assert.throws(() => apply(result.source, 'after'), /Stale revision/);
});
