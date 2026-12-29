import { type StatusEdit, prepareStatusEdit } from './board.js';
import { type Policy, type StatusCommand, authorize } from './policy.js';

export interface BoardSnapshot {
  board: string;
  source: string;
  revision: string;
}

/** Bind the requested operation to the owning board and trusted actor before planning a write. */
export function prepareStatusCommand(
  snapshot: BoardSnapshot,
  command: StatusCommand,
  policy: Policy,
  clock: () => Date
): StatusEdit {
  authorize(policy, command);
  if (command.action !== 'complete' && command.action !== 'reopen')
    throw Error('Unsupported action');
  if (snapshot.board !== command.board) throw Error('Wrong board');
  return prepareStatusEdit(
    snapshot.source,
    {
      actor: policy.actor,
      blockId: command.blockId,
      operationId: command.operationId,
      done: command.action === 'complete',
    },
    clock,
    command.revision === snapshot.revision
  );
}
