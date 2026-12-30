// Fault injection inside a disposable CLI child only. Never patch the test runner.
import { dirname, join } from 'node:path';
import process from 'node:process';

const fs = process.getBuiltinModule('node:fs/promises');
const { open, rename } = fs;
const fault = process.env.TEST_WRITE_FAULT;
const board = process.env.TEST_BOARD;
if (!board || !fault) throw Error('Missing test board or fault');

fs.open = async (path, ...args) => {
  const handle = await open(path, ...args);
  if (typeof path === 'string' && path.startsWith(board + '.') && path.endsWith('.tmp')) {
    const sync = handle.sync.bind(handle);
    handle.sync = async () => {
      await sync();
      if (fault === 'temp') await fs.writeFile(path, 'new external contents');
      if (fault === 'board') await fs.appendFile(board, '\nExternal edit\n');
      if (fault === 'change-approval') {
        const config = join(dirname(board), 'policy.json');
        const policy = JSON.parse(await fs.readFile(config, 'utf8'));
        if (policy.approval.action === 'restore') policy.approval.destination = 'Todo';
        else policy.approval.title = 'Approved a different edit';
        await fs.writeFile(config, JSON.stringify(policy));
      }
      if (fault === 'lock') {
        await fs.unlink(board + '.starlane-lock');
        await fs.writeFile(board + '.starlane-lock', 'another writer');
      }
    };
  }
  return handle;
};
fs.rename = async (from, to) => {
  if (to === board && fault === 'pause') {
    process.send('staged');
    await new Promise((resolve) => process.once('message', resolve));
  }
  if (to === board && fault === 'before') process.kill(process.pid, 'SIGKILL');
  await rename(from, to);
  if (to === board && fault === 'after') process.kill(process.pid, 'SIGKILL');
};
