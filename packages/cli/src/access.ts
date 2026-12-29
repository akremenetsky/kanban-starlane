import { type Policy, type Request, SESSION_DIR, authorize } from '@starlane/core';

const { lstat, readFile, realpath } = process.getBuiltinModule('node:fs/promises');
const paths = process.getBuiltinModule('node:path');
export const load = async (path: string) =>
  JSON.parse(await readFile(path, 'utf8')) as Policy & { vault: string; guarded?: boolean };
export async function resolveBoard(
  policy: Policy & { vault: string; guarded?: boolean },
  req: Request
) {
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
export async function sessionDirectory(vault: string, required: boolean | undefined) {
  const dir = paths.join(await realpath(vault), SESSION_DIR);
  const info = await lstat(dir).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error;
  });
  if (!info && required === undefined) return;
  if (!info || !info.isDirectory() || (required !== undefined && required !== true))
    throw Error('Invalid Starlane session directory or policy');
  return dir;
}
