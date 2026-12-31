import { type StatusEdit, type StatusRequest, readBoard } from './board.js';
import { requireOrdinaryCard } from './cards.js';
import { cardEvents } from './history.js';
import { validateEditFields } from './policy.js';
import { boardMetadata, eventTime, recordedOperation } from './standaloneMetadata.js';

type TextRequest = Omit<StatusRequest, 'done'> & { expectedTitle: string; title: string };

/** Replace just the approved title, retaining the mark, placement and persistent identity. */
export function prepareTextEdit(
  source: string,
  cmd: TextRequest,
  clock: () => Date,
  revisionMatches: boolean
): StatusEdit {
  validateEditFields(cmd);
  const board = readBoard(source);
  const { cards, footer, frontmatter } = board;
  const card = cards.find((c) => c.id === cmd.blockId);
  // readBoard omits every ambiguous ID, including those shadowed by continuation lines.
  if (!card || !cmd.actor || !cmd.operationId) throw Error('Invalid or ambiguous request');
  if (!board.ordinaryLayout || /[\r\n]/.test(card.text)) throw Error('Requires host integration');
  requireOrdinaryCard(card.mark, card.archived, card.text);
  requireOrdinaryCard(card.mark, false, cmd.title);
  const { history, recordHistory, render } = boardMetadata(source.slice(footer), frontmatter);
  const row = (title: string) => '- [' + card.mark + '] ' + title + ' ^' + cmd.blockId;
  const replacement = row(cmd.title);
  // History omits titles. Only the latest recorded text edit can attest to the current one.
  const latestEdit = history[cmd.blockId]?.filter((event) => event.type === 'edited').at(-1);
  const recorded = recordedOperation(
    history,
    cmd,
    (event) => event === latestEdit && card.text === replacement
  );
  if (recorded) return { source, outcome: 'replayed' };
  if (!revisionMatches) throw Error('Stale revision');
  if (card.text !== row(cmd.expectedTitle)) throw Error('Card title changed');
  if (card.text === replacement) return { source, outcome: 'unchanged' };

  const start = card.offset - 3;
  const changed = source.slice(0, start) + replacement + source.slice(start + card.text.length);
  const after = readBoard(changed);
  if (
    !after.ordinaryLayout ||
    after.footer !== footer + replacement.length - card.text.length ||
    after.cards.length !== cards.length ||
    cards.some((item, i) => {
      const current = after.cards[i];
      return (
        current.id !== item.id ||
        current.lane !== item.lane ||
        current.archived !== item.archived ||
        current.text !== (item === card ? replacement : item.text)
      );
    })
  )
    throw Error('Requires host integration');

  if (!recordHistory) return { source: changed, outcome: 'applied' };
  const before = {
    laneId: card.lane,
    laneTitle: card.lane,
    mark: card.mark,
    text: cmd.expectedTitle,
  };
  const events = cardEvents(before, { ...before, text: cmd.title }, eventTime(clock));
  history[cmd.blockId] = [
    ...(history[cmd.blockId] ?? []),
    ...events.map((event) => ({ ...event, actor: cmd.actor, operationId: cmd.operationId })),
  ];
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  return { source: changed.slice(0, after.footer) + render(eol), outcome: 'applied' };
}
