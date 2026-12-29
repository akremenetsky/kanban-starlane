import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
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
