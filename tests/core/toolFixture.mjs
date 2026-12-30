import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';

import { command } from '../../packages/cli/dist/commands.js';

export const source = await readFile('tests/fixtures/boards/card-history.md', 'utf8');

export async function toolFixture(t) {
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
