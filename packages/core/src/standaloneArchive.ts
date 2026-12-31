import { limitArchive } from './archive.js';
import { relocateArchive } from './archiveLayout.js';
import { type SourceCard, type StatusEdit, readBoard } from './board.js';
import { requireOrdinaryCard } from './cards.js';
import { cardEvents } from './history.js';
import { type ArchiveCommand, type RestoreCommand } from './policy.js';
import { boardMetadata, eventTime, recordedOperation } from './standaloneMetadata.js';

function placement(card: SourceCard, lane?: string) {
  return { laneId: lane, laneTitle: lane, mark: card.mark, text: card.text };
}

/** Only the authorized placement changes. Neither operation runs the completion rules. */
export function prepareArchiveEdit(
  source: string,
  command: ArchiveCommand | RestoreCommand,
  actor: string,
  clock: () => Date,
  revisionMatches: boolean
): StatusEdit {
  const board = readBoard(source);
  const { blockId, operationId } = command;
  const card = board.cards.find((item) => item.id === blockId);
  if (!card) throw Error('Invalid or ambiguous request');
  const destination = command.action === 'restore' ? command.destination : undefined;
  const tail = source.slice(board.footer);
  const { options, history, recordHistory, render } = boardMetadata(tail, board.frontmatter);
  const recorded = recordedOperation(history, { actor, blockId, operationId }, (event) =>
    command.action === 'archive'
      ? event.type === 'archived'
      : event.type === 'restored' && event.lane === destination
  );
  if (recorded) return { source, outcome: 'replayed' };
  if (!revisionMatches) throw Error('Stale revision');

  requireOrdinaryCard(card.mark, false, card.text);
  if (!board.ordinaryLayout || 'linked-lanes' in options) throw Error('Requires host integration');
  if (command.action === 'archive') {
    if (card.archived) return { source, outcome: 'unchanged' };
    const settings = 'archive-with-date' in board.frontmatter ? board.frontmatter : options;
    if ('archive-with-date' in settings && settings['archive-with-date'] !== false)
      throw Error('Requires host integration');
  } else if (!card.archived) {
    // Restoring an active card must never turn into an unapproved move.
    if (
      card.lane !== destination ||
      board.lanes.filter((lane) => lane.title === destination).length !== 1
    )
      throw Error('Card is not archived');
    return { source, outcome: 'unchanged' };
  }

  const after = relocateArchive(board, blockId, destination);
  // If the plugin would trim another card on reopen, this would amount to a deletion.
  const settings = 'max-archive-size' in board.frontmatter ? board.frontmatter : options;
  if ('max-archive-size' in settings) {
    const limit = settings['max-archive-size'];
    const archived = after.cards.filter((item) => item.archived);
    if (
      typeof limit !== 'number' ||
      !Number.isSafeInteger(limit) ||
      limit < -1 ||
      limitArchive(archived, limit) !== archived
    )
      throw Error('Requires host integration');
  }
  if (!recordHistory) return { source: after.source, outcome: 'applied' };
  const before = placement(card, card.archived ? undefined : card.lane);
  const events = cardEvents(before, placement(card, destination), eventTime(clock));
  history[blockId] = [
    ...(history[blockId] ?? []),
    ...events.map((event) => ({ ...event, actor, operationId })),
  ];
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  return { source: after.source.slice(0, after.footer) + render(eol), outcome: 'applied' };
}
