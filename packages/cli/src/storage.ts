import type { WriteCommand } from '@starlane/core';

const { createHash } = process.getBuiltinModule('node:crypto');
const { open, lstat, readFile, unlink } = process.getBuiltinModule('node:fs/promises');
const paths = process.getBuiltinModule('node:path');
const { hostname } = process.getBuiltinModule('node:os');

export const revision = (text: string) => createHash('sha256').update(text).digest('hex');

export async function read(file: string) {
  const bytes = await readFile(file);
  const text = bytes.toString('utf8');
  if (!Buffer.from(text).equals(bytes)) throw Error('Expected UTF-8');
  return text;
}

/** Keep the journal and the operator report limited to the fields of the requested action. */
export function actionFields(request: WriteCommand) {
  const { action } = request;
  switch (action) {
    case 'create':
      return { action, destination: request.destination, title: request.title };
    case 'move':
    case 'restore':
      return { action, destination: request.destination };
    case 'edit':
      return { action, expectedTitle: request.expectedTitle, title: request.title };
    default:
      return { action };
  }
}

export function journal(
  request: WriteCommand,
  actor: string,
  token: string,
  guarded: boolean,
  next: string
) {
  const { board, operationId, blockId, revision: before } = request;
  return {
    version: 1,
    token,
    guarded,
    host: hostname(),
    pid: process.pid,
    actor,
    request: {
      board,
      operationId,
      blockId,
      revision: before,
      ...actionFields(request),
    },
    after: revision(next),
  };
}

// Sync directory entries where Node supports opening directories.
export async function syncParent(path: string) {
  if (process.platform === 'win32') return;
  const dir = await open(paths.dirname(path), 'r');
  try {
    await dir.sync();
  } finally {
    await dir.close();
  }
}

/** Hold the original handle so a replacement cannot reuse its inode during cleanup. */
export async function exclusive(path: string, mode = 0o600) {
  const handle = await open(path, 'wx', mode);
  let expected = '';
  async function verify() {
    const original = await handle.stat({ bigint: true });
    const current = await lstat(path, { bigint: true });
    if (
      !current.isFile() ||
      current.dev !== original.dev ||
      current.ino !== original.ino ||
      (await read(path)) !== expected
    )
      throw Error('Write reservation changed');
  }
  return {
    verify,
    async write(text: string) {
      expected = text;
      await handle.writeFile(text);
      await handle.sync();
    },
    async release(remove = true) {
      try {
        if (remove) {
          await verify();
          await unlink(path);
        }
      } finally {
        await handle.close();
      }
    },
  };
}
