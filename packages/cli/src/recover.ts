import { WRITER_FILE } from '@starlane/core';

import { load, resolveBoard, sessionDirectory } from './access.js';
import { exclusive, type journal, read, revision, syncParent } from './storage.js';

const { lstat, readdir, unlink } = process.getBuiltinModule('node:fs/promises');
const paths = process.getBuiltinModule('node:path');
const { hostname } = process.getBuiltinModule('node:os');

async function regular(path: string) {
  const info = await lstat(path).catch((err: NodeJS.ErrnoException) => {
    if (err.code !== 'ENOENT') throw err;
  });
  if (info && (!info.isFile() || info.nlink !== 1)) throw Error('Expected a private regular file');
  return !!info;
}

function checkOwner(record: ReturnType<typeof journal>, board: string, actor: string) {
  const hex = /^[a-f0-9]{64}$/;
  if (
    record?.version !== 1 ||
    typeof record.token !== 'string' ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(record.token) ||
    record.request?.board !== board ||
    !['complete', 'reopen', 'move', 'create'].includes(record.request.action) ||
    !hex.test(record.request.revision) ||
    typeof record.after !== 'string' ||
    !hex.test(record.after) ||
    record.after === record.request.revision ||
    record.actor !== actor ||
    record.host !== hostname() ||
    !Number.isSafeInteger(record.pid) ||
    record.pid <= 0 ||
    record.pid > 2147483647
  )
    throw Error('Unknown or foreign write journal');
  // PID reuse deliberately blocks automated cleanup. Age is never evidence of process exit.
  try {
    process.kill(record.pid, 0);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ESRCH') return;
    throw error;
  }
  throw Error('Writer may still be running');
}

async function inspect(config: string, board: string) {
  const policy = await load(config);
  const file = await resolveBoard(policy, { action: 'list', board });
  const lock = file + '.starlane-lock';
  if (!(await regular(lock))) throw Error('No board journal');
  const raw = await read(lock);
  const record = JSON.parse(raw) as ReturnType<typeof journal>;
  checkOwner(record, board, policy.actor);
  if ((await resolveBoard(policy, record.request)) !== file) throw Error('Board changed');
  const session = await sessionDirectory(policy.vault, policy.guarded);
  if (record.guarded !== !!session) throw Error('Session guard changed');
  const writer = session && paths.join(session, WRITER_FILE);
  if (session && (await readdir(session)).some((name) => name.startsWith('host-')))
    throw Error('Close Obsidian and resolve host markers first');
  const reserved = writer && (await regular(writer));
  if (writer && reserved && (await read(writer)) !== record.token)
    throw Error('Different session writer');
  const temp = file + '.' + record.token + '.tmp';
  const pending = await regular(temp);
  const current = revision(await read(file));
  const committed = current === record.after;
  if (!committed && current !== record.request.revision) throw Error('Board revision changed');
  if (pending && (committed || revision(await read(temp)) !== record.after))
    throw Error('Unexpected staged file');
  const report = {
    board,
    token: record.token,
    action: record.request.action,
    ...('destination' in record.request ? { destination: record.request.destination } : {}),
    ...(record.request.action === 'create' ? { title: record.request.title } : {}),
    operationId: record.request.operationId,
    blockId: record.request.blockId,
    revision: current,
    state: committed ? 'committed' : 'pending',
  };
  return {
    raw,
    lock,
    temp: pending ? temp : undefined,
    writer: reserved ? writer : undefined,
    report,
  };
}

// This operator entry point is deliberately separate from the agent command dispatcher.
// Recovery removes verified leftovers only. Never roll a staged edit forward or undo a save.
async function recover(config: string, board: string, token?: string) {
  const first = await inspect(config, board);
  if (token === undefined) return { ...first.report, released: false };
  if (token !== first.report.token) throw Error('Inspect the current journal before releasing it');
  const fence = await exclusive(first.lock + '.recover');
  try {
    const current = await inspect(config, board);
    if (JSON.stringify(current) !== JSON.stringify(first)) throw Error('Recovery state changed');
    for (const path of [current.temp, current.writer, current.lock]) {
      if (path) {
        await unlink(path);
        await syncParent(path);
      }
    }
    return { ...current.report, released: true };
  } finally {
    await fence.release();
  }
}

try {
  const [, , config, board, token] = process.argv;
  if (!config || !board || process.argv.length > 5)
    throw Error('Expected policy file, board and optional journal token');
  process.stdout.write(JSON.stringify(await recover(config, board, token)) + '\n');
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Recovery refused');
  process.exitCode = 1;
}
