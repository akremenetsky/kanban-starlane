import { type StatusEdit, prepareBoardEdit, prepareCreateEdit } from './board.js';
import { type Policy, type StatusCommand, type WriteCommand, authorize } from './policy.js';
import { prepareArchiveEdit } from './standaloneArchive.js';
import { prepareTextEdit } from './standaloneEdit.js';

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
  if (command.action !== 'complete' && command.action !== 'reopen')
    throw Error('Unsupported action');
  return prepareWriteCommand(snapshot, command, policy, clock);
}

/** Never copy fields from an untrusted request into an edit of another kind. */
export function prepareWriteCommand(
  snapshot: BoardSnapshot,
  command: WriteCommand,
  policy: Policy,
  clock: () => Date
): StatusEdit {
  authorize(policy, command);
  if (snapshot.board !== command.board) throw Error('Wrong board');
  const target = {
    actor: policy.actor,
    blockId: command.blockId,
    operationId: command.operationId,
  };
  switch (command.action) {
    case 'complete':
    case 'reopen':
      return prepareBoardEdit(
        snapshot.source,
        { ...target, done: command.action === 'complete' },
        clock,
        command.revision === snapshot.revision
      );
    case 'move':
      return prepareBoardEdit(
        snapshot.source,
        { ...target, destination: command.destination },
        clock,
        command.revision === snapshot.revision
      );
    case 'archive':
    case 'restore':
      return prepareArchiveEdit(
        snapshot.source,
        command,
        policy.actor,
        clock,
        command.revision === snapshot.revision
      );
    case 'edit':
      return prepareTextEdit(
        snapshot.source,
        { ...target, expectedTitle: command.expectedTitle, title: command.title },
        clock,
        command.revision === snapshot.revision
      );
    case 'create':
      return prepareCreateEdit(
        snapshot.source,
        { ...target, destination: command.destination, title: command.title },
        clock,
        command.revision === snapshot.revision
      );
    default:
      throw Error('Unsupported action');
  }
}
