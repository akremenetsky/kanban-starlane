import assert from 'node:assert/strict';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { test } from 'node:test';

import { command } from '../../packages/cli/dist/commands.js';
import { authorize } from '../../packages/core/dist/index.js';
import { source, toolFixture } from './toolFixture.mjs';

const edit = {
  action: 'edit',
  board: 'Board.md',
  blockId: 'k3f9a2',
  revision: 'before',
  operationId: 'edit-1',
  expectedTitle: 'Write report',
  title: 'Сверить отчёт',
};

test('edit approval binds the original and replacement text to one authorized card', () => {
  const base = { boards: [edit.board, 'Second.md'], actor: 'local', profile: 'autonomous' };
  authorize(base, edit);
  for (const profile of ['advisor', 'assistant']) {
    const policy = { ...base, profile };
    assert.throws(
      () => authorize(policy, { ...edit, approval: edit, approved: true }),
      /Requires trusted approval/
    );
    const trusted = { ...policy, approval: edit };
    authorize(trusted, edit);
    for (const patch of [
      { action: 'complete' },
      { board: 'Second.md' },
      { blockId: 'other' },
      { revision: 'after' },
      { operationId: 'edit-2' },
      { expectedTitle: 'write report' },
      { title: 'Сверить отчет' },
    ])
      assert.throws(() => authorize(trusted, { ...edit, ...patch }), /Requires trusted approval/);
    authorize({ ...policy, overrides: { edit: 'allow' } }, edit);
  }
  assert.throws(
    () => authorize({ ...base, overrides: { edit: 'deny' }, approval: edit }, edit),
    /Operation denied/
  );
  assert.throws(
    () => authorize({ ...base, overrides: { edit: 'confirm' } }, edit),
    /Requires trusted approval/
  );
  assert.throws(() => authorize({ ...base, overrides: { edit: null } }, edit), /Invalid policy/);
  assert.throws(() => authorize(base, { ...edit, board: 'Outside.md' }), /Scope denied/);
  for (const key of ['expectedTitle', 'title']) {
    for (const invalid of [
      undefined,
      1,
      '',
      ' ',
      'Line\n- [x] Other',
      'Text ^another',
      'a<br>b',
      'a\ud800',
    ]) {
      assert.throws(() => authorize(base, { ...edit, [key]: invalid }));
    }
  }
});

test('MCP and CLI edit the approved text once and refuse to replay over a later edit', async (t) => {
  const { file, config, grant, listed, run, mcp } = await toolFixture(t);
  const { action, ...args } = { ...edit, revision: listed.revision };
  const approval = { action, ...args };
  const schema = mcp('tools/list').tools.find((tool) => tool.name === action)?.inputSchema;
  assert.ok(schema);
  assert.deepEqual(schema.required.sort(), Object.keys(args).sort());
  const invoke = (extra = {}) =>
    mcp('tools/call', { name: action, arguments: { ...args, ...extra } });
  assert.equal(invoke({ approval, approved: true }).isError, true);
  await grant({ approval });
  assert.equal(invoke({ expectedTitle: 'Old' }).isError, true);
  assert.equal(invoke({ title: 'Other' }).isError, true);
  assert.equal(await readFile(file, 'utf8'), source);
  const result = JSON.parse(
    invoke({ actor: 'spoof', done: true, destination: 'Doing' }).content[0].text
  );
  assert.equal(result.outcome, 'applied');
  const changed = await readFile(file, 'utf8');
  assert.match(changed, /## Todo\n\n- \[ \] Сверить отчёт \^k3f9a2\n- \[ \] No history yet/);
  assert.match(changed, /"type":"edited","actor":"local","operationId":"edit-1"/);
  const cli = (request) => run('cli', '', [JSON.stringify(request)]);
  assert.deepEqual(cli(approval), {
    changed: false,
    outcome: 'replayed',
    revision: result.revision,
  });
  await grant({ approval, boards: [] });
  assert.equal(invoke().isError, true);
  assert.equal(await readFile(file, 'utf8'), changed);

  await grant({ profile: 'autonomous' });
  const next = {
    ...approval,
    operationId: 'edit-2',
    revision: result.revision,
    expectedTitle: edit.title,
  };
  assert.deepEqual(await command(config, next), {
    changed: false,
    outcome: 'unchanged',
    revision: result.revision,
  });
  assert.equal(await readFile(file, 'utf8'), changed);
  assert.equal(cli({ ...next, title: 'Publish report' }).outcome, 'applied');
  const saved = await readFile(file, 'utf8');
  assert.match(saved, /Publish report \^k3f9a2/);
  for (const id of ['edit-1', 'edit-2'])
    assert.equal(saved.split('"operationId":"' + id + '"').length, 2);
  assert.equal(invoke().isError, true);
  await assert.rejects(command(config, approval), /Operation ID was reused/);
  // The second edit must not make its new title look like the first operation's result.
  await assert.rejects(
    command(config, { ...approval, title: 'Publish report' }),
    /Operation ID was reused/
  );
  assert.equal(await readFile(file, 'utf8'), saved);
});

test('a current revision cannot authorize the wrong original title and vice versa', async (t) => {
  const { file, config, grant, listed } = await toolFixture(t);
  const approval = { ...edit, revision: listed.revision };
  await grant({ approval });
  const newer = source.replace('No history yet', 'Unrelated edit');
  await writeFile(file, newer);
  await assert.rejects(command(config, approval), /Stale revision/);
  await grant({ profile: 'autonomous' });
  const { revision } = await command(config, { action: 'list', board: edit.board });
  await assert.rejects(
    command(config, { ...edit, expectedTitle: 'Different', revision }),
    /Card title changed/
  );
  assert.equal(await readFile(file, 'utf8'), newer);
  assert.deepEqual((await readdir(dirname(file))).sort(), ['Board.md', 'policy.json']);
});

test('edit cannot remove or introduce Tasks recurrence or modify custom marks and archived cards', async (t) => {
  const { file, config, grant } = await toolFixture(t);
  await grant({ profile: 'autonomous' });
  for (const [original, patch] of [
    [source.replace('[ ] Write', '[/] Write'), {}],
    [source, { expectedTitle: 'Old card', blockId: 'm1x2c3' }],
    ...['Daily 🔁 every day', 'Daily [repeat:: daily]', 'Daily ( Repeat :: daily)'].flatMap(
      (title) => [
        [source.replace(edit.expectedTitle, title), { expectedTitle: title }],
        [source, { title }],
      ]
    ),
  ]) {
    await writeFile(file, original);
    const { revision } = await command(config, { action: 'list', board: edit.board });
    await assert.rejects(
      command(config, { ...edit, ...patch, revision }),
      /Requires host integration/
    );
    assert.equal(await readFile(file, 'utf8'), original);
    assert.deepEqual((await readdir(dirname(file))).sort(), ['Board.md', 'policy.json']);
  }
});
