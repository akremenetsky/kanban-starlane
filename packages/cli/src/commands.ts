import { type Request, WRITER_FILE, prepareWriteCommand, readBoard } from '@starlane/core';

import { load, resolveBoard, sessionDirectory } from './access.js';
import { exclusive, journal, read, revision, syncParent } from './storage.js';

const { randomUUID } = process.getBuiltinModule('node:crypto');
const { readdir, rename, stat } = process.getBuiltinModule('node:fs/promises');
const paths = process.getBuiltinModule('node:path');

async function reserveSession(vault: string, required: boolean | undefined, token: string) {
  const dir = await sessionDirectory(vault, required);
  if (!dir) return;
  const writer = paths.join(dir, WRITER_FILE);
  const reservation = await exclusive(writer);
  try {
    await reservation.write(token);
    await syncParent(writer);
    if ((await readdir(dir)).some((entry) => entry.startsWith('host-')))
      throw Error('Active or unresolved Starlane session');
    return reservation;
  } catch (error) {
    await reservation.release();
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
    const { cards, lanes } = readBoard(source);
    return {
      revision: revision(source),
      cards,
      lanes: lanes.map(({ title, shouldMarkItemsComplete }) => ({
        title,
        shouldMarkItemsComplete: !!shouldMarkItemsComplete,
      })),
    };
  }
  const lock = file + '.starlane-lock';
  const token = randomUUID();
  const reservation = await exclusive(lock);
  let session: Awaited<ReturnType<typeof reserveSession>>;
  try {
    session = await reserveSession(policy.vault, policy.guarded, token);
    const source = await read(file);
    const snapshot = { board: req.board, source, revision: revision(source) };
    const { source: next, outcome } = prepareWriteCommand(snapshot, req, policy, () => new Date());
    if (outcome !== 'applied') return { changed: false, outcome, revision: snapshot.revision };
    const record = journal(req, policy.actor, token, !!session, next);
    await reservation.write(JSON.stringify(record));
    await syncParent(lock);
    const temp = file + '.' + token + '.tmp';
    const out = await exclusive(temp, (await stat(file)).mode & 0o777);
    let committed = false;
    try {
      await out.write(next);
      await out.verify();
      await reservation.verify();
      await session?.verify();
      const current = await load(config);
      if (
        current.actor !== policy.actor ||
        current.guarded !== policy.guarded ||
        (await resolveBoard(current, req)) !== file ||
        (await read(file)) !== source
      )
        throw Error('Board or grant changed');
      await rename(temp, file);
      committed = true;
      await syncParent(file);
    } finally {
      await out.release(!committed);
    }
    return { changed: true, outcome, revision: record.after };
  } finally {
    try {
      await session?.release();
    } finally {
      await reservation.release();
    }
  }
}
