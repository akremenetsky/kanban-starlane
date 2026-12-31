import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';

import { command } from '../../packages/cli/dist/commands.js';
import { authorize } from '../../packages/core/dist/index.js';
import { source, toolFixture } from './toolFixture.mjs';

const base = { actor: 'local', boards: ['Board.md', 'Other.md'], profile: 'autonomous' };
const target = { board: 'Board.md', revision: 'before', blockId: 'k3f9a2', operationId: 'first' };
const archive = { ...target, action: 'archive' };
const restore = { ...target, action: 'restore', blockId: 'm1x2c3', destination: 'Doing' };

for (const request of [archive, restore]) {
  test(request.action + ' requires a scoped grant and binds every write argument', () => {
    authorize(base, request);
    for (const profile of ['advisor', 'assistant']) {
      const policy = { ...base, profile };
      assert.throws(
        () => authorize(policy, { ...request, approved: true, approval: request }),
        /Requires trusted approval/
      );
      const approved = { ...policy, approval: request };
      authorize(approved, request);
      for (const change of [
        { action: 'complete' },
        { board: 'Other.md' },
        { revision: 'after' },
        { operationId: 'new' },
        { blockId: 'other' },
        ...(request.action === 'restore' ? [{ destination: 'doing' }] : []),
      ])
        assert.throws(
          () => authorize(approved, { ...request, ...change }),
          /Requires trusted approval/
        );
      authorize({ ...policy, overrides: { [request.action]: 'allow' } }, request);
    }
    assert.throws(() => authorize({ ...base, boards: [] }, request), /Scope denied/);
    assert.throws(
      () =>
        authorize({ ...base, overrides: { [request.action]: 'deny' }, approval: request }, request),
      /Operation denied/
    );
    for (const blockId of ['^id', 'a b', 'constructor', 'a\n', 'a'.repeat(129)]) {
      assert.throws(() => authorize(base, { ...request, blockId }));
    }
  });
}

test('restore requires a literal single-line destination and deletion remains unsupported', () => {
  for (const destination of [undefined, 0, '', ' Todo', 'Todo ', 'A\nB', 'A\u2028B', 'A\ud800']) {
    assert.throws(() => authorize(base, { ...restore, destination }), /Expected destination list/);
  }
  assert.throws(() => authorize(base, { ...archive, action: 'delete' }), /Unsupported action/);
});

test('MCP archives and CLI restores one authorized card, with replay across adapters', async (t) => {
  const { file, grant, listed, mcp, run } = await toolFixture(t);
  const tools = mcp('tools/list').tools;
  assert.ok(!tools.some(({ name }) => name === 'delete'));
  const call = ({ action, ...args }) => mcp('tools/call', { name: action, arguments: args });
  const cli = (request) => run('cli', '', [JSON.stringify(request)]);
  const parse = (response) => JSON.parse(response.content[0].text);
  for (const { action, ...args } of [archive, restore]) {
    const schema = tools.find(({ name }) => name === action)?.inputSchema;
    assert.ok(schema);
    assert.deepEqual(schema.required.sort(), Object.keys(args).sort());
    assert.equal(schema.additionalProperties, false);
  }
  const first = { ...archive, revision: listed.revision };
  assert.equal(call({ ...first, approved: true, approval: first }).isError, true);
  assert.equal(await readFile(file, 'utf8'), source);
  await grant({ approval: first });
  const staged = parse(call({ ...first, actor: 'other', destination: 'Doing', done: true }));
  assert.equal(staged.outcome, 'applied');
  assert.equal(cli(first).outcome, 'replayed');
  const archived = await readFile(file, 'utf8');
  assert.match(archived, /## Archive[\s\S]*- \[ \] Write report \^k3f9a2/);
  assert.match(archived, /"actor":"local","operationId":"first"/);

  const next = {
    ...restore,
    blockId: first.blockId,
    revision: staged.revision,
    operationId: 'second',
  };
  await grant({ approval: next });
  assert.equal(call({ ...next, destination: 'Todo' }).isError, true);
  assert.equal(await readFile(file, 'utf8'), archived);
  const saved = cli(next);
  assert.equal(saved.outcome, 'applied');
  assert.deepEqual(parse(call(next)), {
    outcome: 'replayed',
    changed: false,
    revision: saved.revision,
  });
  const current = await readFile(file, 'utf8');
  assert.match(current, /## Doing\n\n- \[ \] Write report \^k3f9a2/);
  assert.equal(current.match(/\^k3f9a2/g).length, 1);
  assert.match(current, /"actor":"local","operationId":"second"/);
  await grant({ overrides: { restore: 'deny' }, approval: next });
  assert.equal(call(next).isError, true);
  assert.equal(await readFile(file, 'utf8'), current);
});

function interrupt(file, config, request, stage) {
  return spawnSync(
    process.execPath,
    [
      '--import',
      './tests/core/interrupt.mjs',
      'packages/cli/dist/index.js',
      config,
      JSON.stringify(request),
    ],
    {
      env: { ...process.env, TEST_BOARD: file, TEST_WRITE_FAULT: stage },
      encoding: 'utf8',
      timeout: 15000,
    }
  );
}

test('changing the approved restoration list during staging cancels the write', async (t) => {
  const { file, config, grant, listed } = await toolFixture(t);
  const request = { ...restore, revision: listed.revision };
  await grant({ approval: request });
  const child = interrupt(file, config, request, 'change-approval');
  assert.equal(child.status, 1);
  assert.match(child.stderr, /Requires trusted approval/);
  assert.equal(await readFile(file, 'utf8'), source);
  assert.deepEqual((await readdir(dirname(file))).sort(), ['Board.md', 'policy.json']);
});

for (const operation of [archive, restore]) {
  for (const stage of ['before', 'after']) {
    test(
      operation.action + ' recovery ' + stage + ' rename rechecks the original grant',
      async (t) => {
        const { board, file, config, grant, listed } = await toolFixture(t);
        const request = { ...operation, revision: listed.revision };
        await grant({ approval: request });
        const child = interrupt(
          file,
          config,
          { title: 'Unrelated', destination: 'Unused', ...request },
          stage
        );
        assert.equal(child.signal, 'SIGKILL', child.stderr);
        const lock = file + '.starlane-lock';
        const raw = await readFile(lock, 'utf8');
        const record = JSON.parse(raw);
        assert.deepEqual(record.request, request);
        const saved = await readFile(file, 'utf8');
        const recover = (...args) =>
          spawnSync(process.execPath, ['packages/cli/dist/recover.js', config, board, ...args], {
            encoding: 'utf8',
            timeout: 15000,
          });
        const report = recover();
        assert.equal(report.status, 0, report.stderr);
        const result = JSON.parse(report.stdout);
        assert.equal(result.state, stage === 'before' ? 'pending' : 'committed');
        assert.equal(result.action, request.action);
        assert.equal(result.destination, request.destination);
        const approval =
          request.action === 'restore'
            ? { ...request, destination: 'Todo' }
            : { ...request, action: 'complete' };
        await grant({ approval });
        assert.match(recover(result.token).stderr, /Requires trusted approval/);
        assert.equal(await readFile(lock, 'utf8'), raw);
        await grant({ approval: request });
        const release = recover(result.token);
        assert.equal(release.status, 0, release.stderr);
        assert.equal(JSON.parse(release.stdout).released, true);
        assert.equal(await readFile(file, 'utf8'), saved);
        assert.equal(
          (await command(config, request)).outcome,
          stage === 'before' ? 'applied' : 'replayed'
        );
      }
    );
  }
}
