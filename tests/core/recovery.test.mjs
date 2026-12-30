import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';

import { command } from '../../packages/cli/dist/commands.js';

const source = await readFile('tests/fixtures/boards/card-history.md', 'utf8');
async function fixture(t, guarded = true) {
  const dir = await mkdtemp(join(tmpdir(), 'sl-recovery-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const board = 'Board.md';
  const file = join(dir, board);
  const config = join(dir, 'policy.json');
  const session = join(dir, '.starlane-session');
  if (guarded) await mkdir(session);
  const policy = {
    vault: dir,
    boards: [board],
    profile: 'autonomous',
    actor: 'local',
    guarded: guarded || undefined,
  };
  await writeFile(config, JSON.stringify(policy));
  await writeFile(file, source);
  const { revision } = await command(config, { action: 'list', board });
  const edit = { board, action: 'complete', blockId: 'k3f9a2', operationId: 'once', revision };
  const fault = (name) =>
    spawnSync(
      process.execPath,
      [
        '--import',
        './tests/core/interrupt.mjs',
        'packages/cli/dist/index.js',
        config,
        JSON.stringify(edit),
      ],
      {
        env: { ...process.env, TEST_BOARD: file, TEST_WRITE_FAULT: name },
        encoding: 'utf8',
        timeout: 15000,
      }
    );
  return {
    dir,
    board,
    file,
    config,
    session,
    policy,
    edit,
    fault,
    lock: file + '.starlane-lock',
    writer: join(session, 'writer.lock'),
  };
}

for (const failure of ['board', 'temp', 'lock']) {
  test('refuses concurrent changes to ' + failure + ' before rename', async (t) => {
    const { file, fault, lock, dir } = await fixture(t);
    const result = fault(failure);
    assert.equal(result.status, 1, result.stderr);
    assert.equal(
      await readFile(file, 'utf8'),
      source + (failure === 'board' ? '\nExternal edit\n' : '')
    );
    if (failure === 'lock') assert.equal(await readFile(lock, 'utf8'), 'another writer');
    if (failure === 'temp') {
      const pending = (await readdir(dir)).find((n) => n.endsWith('.tmp'));
      assert.equal(await readFile(join(dir, pending), 'utf8'), 'new external contents');
    }
  });
}

for (const stage of ['before', 'after']) {
  test('process exit ' + stage + ' rename leaves a paired revision journal', async (t) => {
    const { file, fault, lock, writer, edit } = await fixture(t);
    const crashed = fault(stage);
    assert.equal(crashed.signal, 'SIGKILL', crashed.stderr);
    const record = JSON.parse(await readFile(lock, 'utf8'));
    assert.equal(record.request.revision, edit.revision);
    assert.equal(record.request.operationId, edit.operationId);
    assert.equal(record.token, await readFile(writer, 'utf8'));
    assert.equal(record.guarded, true);
    assert.ok(!JSON.stringify(record).includes('Write report'));
    const actual = await readFile(file, 'utf8');
    if (stage === 'before') assert.equal(actual, source);
    else assert.match(actual, /\[x\] Write report/);
  });
}

function recover(f, token) {
  return spawnSync(
    process.execPath,
    ['packages/cli/dist/recover.js', f.config, f.board, ...(token ? [token] : [])],
    { encoding: 'utf8', timeout: 15000 }
  );
}
function success(result) {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

for (const guarded of [true, false]) {
  for (const stage of ['before', 'after']) {
    test('operator recovery ' + stage + ' rename with guard ' + guarded, async (t) => {
      const f = await fixture(t, guarded);
      assert.equal(f.fault(stage).signal, 'SIGKILL');
      const saved = await readFile(f.file, 'utf8');
      const files = await readdir(f.dir);
      const report = success(recover(f));
      assert.equal(report.state, stage === 'before' ? 'pending' : 'committed');
      assert.equal(report.released, false);
      assert.deepEqual(await readdir(f.dir), files);
      await assert.rejects(command(f.config, f.edit), { code: 'EEXIST' });
      assert.equal(recover(f, 'wrong-token').status, 1);
      assert.deepEqual(await readdir(f.dir), files);
      assert.equal(success(recover(f, report.token)).released, true);
      assert.equal(await readFile(f.file, 'utf8'), saved);
      assert.ok(
        !(await readdir(f.dir)).some((n) => n.endsWith('.tmp') || n.includes('starlane-lock'))
      );
      if (guarded) assert.deepEqual(await readdir(f.session), []);
      const retry = await command(f.config, f.edit);
      assert.equal(retry.outcome, stage === 'before' ? 'applied' : 'replayed');
      assert.equal((await readFile(f.file, 'utf8')).match(/"operationId":"once"/g).length, 1);
    });
  }
}

for (const fault of [
  'live',
  'foreign',
  'host',
  'writer',
  'board',
  'temp',
  'policy',
  'malformed',
  'symlink',
  'competing',
]) {
  test('preserves interrupted files on ' + fault + ' conflict', async (t) => {
    const f = await fixture(t);
    assert.equal(f.fault('before').signal, 'SIGKILL');
    const record = JSON.parse(await readFile(f.lock, 'utf8'));
    const temp = f.file + '.' + record.token + '.tmp';
    if (fault === 'live') await writeFile(f.lock, JSON.stringify({ ...record, pid: process.pid }));
    if (fault === 'foreign')
      await writeFile(f.lock, JSON.stringify({ ...record, host: 'another-host' }));
    if (fault === 'host') await writeFile(join(f.session, 'host-test'), '');
    if (fault === 'writer') await writeFile(f.writer, 'different');
    if (fault === 'board') await writeFile(f.file, source + 'newer');
    if (fault === 'temp') await writeFile(temp, 'unrelated');
    if (fault === 'policy') await writeFile(f.config, JSON.stringify({ ...f.policy, boards: [] }));
    if (fault === 'malformed') await writeFile(f.lock, '');
    if (fault === 'symlink') {
      const { rename, symlink } = await import('node:fs/promises');
      await rename(temp, temp + '.external');
      await symlink(temp + '.external', temp);
    }
    if (fault === 'competing') await writeFile(f.lock + '.recover', 'busy');
    const snapshot = () =>
      Promise.all([f.file, f.lock, f.writer, temp].map((p) => readFile(p, 'utf8')));
    const before = await snapshot();
    const result = recover(f, record.token);
    assert.equal(result.status, 1);
    assert.doesNotMatch(result.stderr, /MODULE_NOT_FOUND/);
    assert.deepEqual(await snapshot(), before);
  });
}

test('a live MCP writer blocks recovery and competing CLI writes until interrupted', async (t) => {
  const f = await fixture(t);
  const other = 'Other.md';
  await writeFile(join(f.dir, other), source);
  await writeFile(f.config, JSON.stringify({ ...f.policy, boards: [f.board, other] }));
  const { action, ...args } = f.edit;
  const child = spawn(
    process.execPath,
    ['--import', './tests/core/interrupt.mjs', 'packages/mcp/dist/index.js', f.config],
    {
      stdio: ['pipe', 'ignore', 'inherit', 'ipc'],
      env: { ...process.env, TEST_BOARD: f.file, TEST_WRITE_FAULT: 'pause' },
      timeout: 20000,
    }
  );
  const stopped = once(child, 'exit');
  const ready = once(child, 'message', { signal: globalThis.AbortSignal.timeout(10000) });
  child.stdin.write(
    JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: action, arguments: args },
    }) + '\n'
  );
  try {
    assert.equal((await ready)[0], 'staged');
    const record = JSON.parse(await readFile(f.lock, 'utf8'));
    assert.equal(record.pid, child.pid);
    assert.match(recover(f, record.token).stderr, /Writer may still be running/);
    for (const board of [f.board, other]) {
      const competing = spawnSync(
        process.execPath,
        ['packages/cli/dist/index.js', f.config, JSON.stringify({ ...f.edit, board })],
        { encoding: 'utf8', timeout: 5000 }
      );
      assert.equal(competing.status, 1);
      assert.match(competing.stderr, /EEXIST/);
    }
    assert.equal(await readFile(f.file, 'utf8'), source);
    assert.equal(await readFile(join(f.dir, other), 'utf8'), source);
    assert.equal(await readFile(f.writer, 'utf8'), record.token);
  } finally {
    child.kill('SIGKILL');
    await stopped;
  }
  const report = success(recover(f));
  assert.equal(report.state, 'pending');
  assert.equal(success(recover(f, report.token)).released, true);
  assert.equal((await command(f.config, f.edit)).outcome, 'applied');
  assert.equal((await command(f.config, f.edit)).outcome, 'replayed');
});

test('post-rename recovery recognizes bytes without creating a history receipt', async (t) => {
  const f = await fixture(t);
  const disabled = source.replace(
    '"kanban-starlane":"board"',
    '"kanban-starlane":"board","card-history":false'
  );
  await writeFile(f.file, disabled);
  f.edit.revision = (await command(f.config, { action: 'list', board: f.board })).revision;
  assert.equal(f.fault('after').signal, 'SIGKILL');
  const report = success(recover(f));
  assert.equal(report.state, 'committed');
  assert.equal(success(recover(f, report.token)).released, true);
  await assert.rejects(command(f.config, f.edit), /Stale revision/);
  assert.equal(await readFile(f.file, 'utf8'), disabled.replace('[ ] Write', '[x] Write'));
});

test('an approval changed after staging prevents an edit from replacing the board', async (t) => {
  const f = await fixture(t);
  Object.assign(f.edit, { action: 'edit', expectedTitle: 'Write report', title: 'Check report' });
  await writeFile(
    f.config,
    JSON.stringify({ ...f.policy, profile: 'assistant', approval: f.edit })
  );
  const failed = f.fault('change-approval');
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /Requires trusted approval/);
  assert.equal(await readFile(f.file, 'utf8'), source);
  assert.deepEqual(await readdir(f.session), []);
  assert.deepEqual((await readdir(f.dir)).sort(), ['.starlane-session', 'Board.md', 'policy.json']);
});

for (const proposal of [
  { action: 'create', blockId: 'new-1', destination: 'Doing', title: 'Check report' },
  { action: 'edit', blockId: 'k3f9a2', expectedTitle: 'Write report', title: 'Check report' },
]) {
  for (const stage of ['before', 'after']) {
    test(
      proposal.action + ' recovery rechecks the approved proposal ' + stage + ' rename',
      async (t) => {
        const f = await fixture(t);
        Object.assign(f.edit, proposal);
        const grant = (patch = {}) =>
          writeFile(
            f.config,
            JSON.stringify({
              ...f.policy,
              profile: 'assistant',
              approval: { ...f.edit, ...patch },
            })
          );
        await grant();
        const crash = f.fault(stage);
        assert.equal(crash.signal, 'SIGKILL', crash.stderr);
        const record = JSON.parse(await readFile(f.lock, 'utf8'));
        assert.deepEqual(record.request, f.edit);
        const persisted = await readFile(f.file, 'utf8');
        const mismatch =
          proposal.action === 'edit' ? { expectedTitle: 'Old' } : { destination: 'Todo' };
        for (const patch of [mismatch, { title: 'Different' }]) {
          await grant(patch);
          assert.equal(recover(f, record.token).status, 1);
        }
        await grant();
        const report = success(recover(f));
        assert.equal(report.state, stage === 'before' ? 'pending' : 'committed');
        assert.equal(report.title, f.edit.title);
        if (proposal.action === 'edit') assert.equal(report.expectedTitle, proposal.expectedTitle);
        else assert.equal(report.destination, proposal.destination);
        assert.equal(success(recover(f, report.token)).released, true);
        assert.equal(await readFile(f.file, 'utf8'), persisted);
        const retry = await command(f.config, f.edit);
        assert.equal(retry.outcome, stage === 'before' ? 'applied' : 'replayed');
        const saved = await readFile(f.file, 'utf8');
        assert.equal(saved.split('Check report ^' + proposal.blockId).length, 2);
        assert.equal(saved.match(/"operationId":"once"/g).length, 1);
      }
    );
  }
}

test('move recovery checks the approved destination before releasing a committed write', async (t) => {
  const f = await fixture(t);
  Object.assign(f.edit, { action: 'move', destination: 'Doing' });
  const grant = (destination) =>
    writeFile(
      f.config,
      JSON.stringify({ ...f.policy, profile: 'assistant', approval: { ...f.edit, destination } })
    );
  await grant('Doing');
  const crash = f.fault('after');
  assert.equal(crash.signal, 'SIGKILL', crash.stderr);
  const record = JSON.parse(await readFile(f.lock, 'utf8'));
  assert.deepEqual(record.request, f.edit);
  await grant('Different');
  assert.equal(recover(f, record.token).status, 1);
  await grant('Doing');
  const report = success(recover(f));
  assert.equal(report.state, 'committed');
  assert.equal(report.destination, 'Doing');
  assert.equal(success(recover(f, report.token)).released, true);
  assert.equal((await command(f.config, f.edit)).outcome, 'replayed');
});
