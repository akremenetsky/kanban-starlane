import {
  type Policy,
  type Request,
  SESSION_DIR,
  WRITER_FILE,
  authorize,
  prepareStatusCommand,
  readBoard,
} from '@starlane/core';

const { createHash, randomUUID } = process.getBuiltinModule('node:crypto');
const { open, lstat, readdir, readFile, realpath, rename, stat, unlink } =
  process.getBuiltinModule('node:fs/promises');
const paths = process.getBuiltinModule('node:path');

const revision = (text: string) => createHash('sha256').update(text).digest('hex');
const load = async (path: string) =>
  JSON.parse(await readFile(path, 'utf8')) as Policy & { vault: string; guarded?: boolean };
async function resolveBoard(policy: Policy & { vault: string; guarded?: boolean }, req: Request) {
  authorize(policy, req);
  const root = await realpath(policy.vault);
  const file = paths.join(root, req.board);
  const rel = paths.relative(root, await realpath(file));
  if (
    !req.board.endsWith('.md') ||
    rel !== req.board ||
    paths.isAbsolute(rel) ||
    rel.startsWith('..' + paths.sep) ||
    rel.split(paths.sep).some((x) => x.startsWith('.'))
  )
    throw Error('Invalid board path');
  return file;
}
async function read(file: string) {
  const bytes = await readFile(file);
  const text = bytes.toString('utf8');
  if (!Buffer.from(text).equals(bytes)) throw Error('Expected UTF-8');
  return text;
}
async function reserveSession(vault: string, required: boolean | undefined) {
  const dir = paths.join(await realpath(vault), SESSION_DIR);
  const info = await lstat(dir).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (!info && required === undefined) return;
  if (!info || !info.isDirectory() || (required !== undefined && required !== true))
    throw Error('Invalid Starlane session directory or policy');
  const writer = paths.join(dir, WRITER_FILE);
  const handle = await open(writer, 'wx', 0o600);
  const release = async () => {
    await handle.close();
    await unlink(writer);
  };
  try {
    if ((await readdir(dir)).some((entry) => entry.startsWith('host-')))
      throw Error('Active or unresolved Starlane session');
    return release;
  } catch (error) {
    await release();
    throw error;
  }
}

export async function command(config: string, input: unknown) {
  if (
    !input ||
    typeof input !== 'object' ||
    !('board' in input) ||
    typeof input.board !== 'string' ||
    !('action' in input) ||
    typeof input.action !== 'string'
  )
    throw Error('Invalid request');
  const req = input as Request;
  const policy = await load(config);
  const file = await resolveBoard(policy, req);
  if (req.action === 'list') {
    const source = await read(file);
    return { revision: revision(source), cards: readBoard(source).cards };
  }
  const lock = file + '.starlane-lock';
  const handle = await open(lock, 'wx', 0o600);
  let release: (() => Promise<void>) | undefined;
  try {
    release = await reserveSession(policy.vault, policy.guarded);
    const source = await read(file);
    const snapshot = { board: req.board, source, revision: revision(source) };
    const { source: next, outcome } = prepareStatusCommand(snapshot, req, policy, () => new Date());
    if (outcome !== 'applied') return { changed: false, outcome, revision: snapshot.revision };
    const temp = file + '.' + randomUUID() + '.tmp';
    const out = await open(temp, 'wx', (await stat(file)).mode & 0o777);
    try {
      try {
        await out.writeFile(next);
        await out.sync();
      } finally {
        await out.close();
      }
      const current = await load(config);
      if (
        current.actor !== policy.actor ||
        current.guarded !== policy.guarded ||
        (await resolveBoard(current, req)) !== file ||
        (await read(file)) !== source
      )
        throw Error('Board or grant changed');
      await rename(temp, file);
    } catch (error) {
      await unlink(temp).catch(() => {});
      throw error;
    }
    return { changed: true, outcome, revision: revision(next) };
  } finally {
    try {
      await release?.();
    } finally {
      await handle.close();
      await unlink(lock);
    }
  }
}
