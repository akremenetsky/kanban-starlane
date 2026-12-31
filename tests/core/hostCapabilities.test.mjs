import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

import { command } from '../../packages/cli/dist/commands.js';
import { source, toolFixture } from './toolFixture.mjs';

test('both adapters list owned cards but every exposed writer respects an active host', async (t) => {
  const { board, config, file, grant, listed, mcp, run } = await toolFixture(t);
  const session = join(dirname(file), '.starlane-session');
  await mkdir(session);
  await writeFile(join(session, 'host-active'), '');
  await grant({ profile: 'autonomous', guarded: true });
  const write = { board, blockId: 'k3f9a2', revision: listed.revision, operationId: 'held' };
  const requests = {
    list: { board },
    create: { ...write, blockId: 'new1', title: 'New', destination: 'Todo' },
    complete: write,
    reopen: write,
    edit: { ...write, expectedTitle: 'Write report', title: 'New' },
    move: { ...write, destination: 'Doing' },
    archive: write,
    restore: { ...write, blockId: 'm1x2c3', destination: 'Doing' },
  };
  const { tools } = mcp('tools/list');
  assert.deepEqual(tools.map((tool) => tool.name).sort(), Object.keys(requests).sort());
  for (const { name, inputSchema } of tools) {
    const args = requests[name];
    assert.deepEqual(inputSchema.required.sort(), Object.keys(args).sort());
    const result = mcp('tools/call', { name, arguments: args });
    if (name === 'list') {
      assert.deepEqual(
        JSON.parse(result.content[0].text),
        run('cli', '', [JSON.stringify({ action: name, board })])
      );
      continue;
    }
    assert.equal(result.isError, true, name);
    await assert.rejects(command(config, { ...args, action: name }), /unresolved Starlane session/);
  }
  assert.deepEqual(await readdir(session), ['host-active']);
  assert.equal(await readFile(file, 'utf8'), source);
});
