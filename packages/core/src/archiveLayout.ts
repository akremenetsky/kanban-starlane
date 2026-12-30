import { archiveCards, restoreCard } from './archive.js';
import { type SourceCard, readBoard } from './board.js';

type Board = ReturnType<typeof readBoard>;

function unsupported(): never {
  throw Error('Requires host integration');
}

function begin(card: SourceCard) {
  return card.offset - 3;
}

function section(title: string, eol: string) {
  return ['***', '', '## ' + title, '', ''].join(eol);
}

/** Only remove an archive whose entire span consists of its heading and the indexed cards. */
function layout(board: Board, eol: string) {
  const { source, cards, archiveLayout, footer } = board;
  if (
    !board.ordinaryLayout ||
    !archiveLayout.safe ||
    footer === source.length ||
    !source.slice(0, footer).endsWith(eol + eol)
  )
    unsupported();
  const archive = cards.filter((card) => card.archived);
  const { start } = archiveLayout;
  if (start !== undefined || archive.length) {
    if (
      start === undefined ||
      !archive.length ||
      source.slice(start, footer) !==
        section(archive[0].lane, eol) + archive.map((card) => card.text).join(eol) + eol + eol
    )
      unsupported();
  }
  return archive;
}

/** Compare the reparse with the same occurrence and ordering rules used by the plugin. */
function verify(before: Board, after: Board, selected: SourceCard, destination?: string) {
  const cards = before.cards.map((card) => ({
    id: String(card.offset),
    data: { checkChar: card.mark, blockId: card.id },
    card,
  }));
  const archive = cards.filter((item) => item.card.archived);
  const lanes = before.lanes.map((lane, index) => ({
    id: lane.title,
    data: lane,
    children: cards.filter(
      ({ card }) =>
        !card.archived &&
        card.offset > lane.insert! &&
        card.offset < (before.lanes[index + 1]?.insert ?? before.footer)
    ),
  }));
  const source = lanes.findIndex((lane) => lane.id === selected.lane);
  const id = String(selected.offset);
  const expected =
    destination === undefined
      ? archiveCards(lanes, archive, {
          kind: 'card',
          lane: source,
          index: lanes[source].children.findIndex((item) => item.id === id),
          id,
        })
      : restoreCard(
          { id: 'source', children: lanes, data: { archive } },
          { boardId: 'source', card: { blockId: selected.id! }, laneId: destination, slot: 0 }
        );
  if (
    !expected ||
    before.cards.length !== after.cards.length ||
    before.lanes.length !== after.lanes.length ||
    before.source.slice(before.footer) !== after.source.slice(after.footer)
  )
    unsupported();
  let index = 0;
  const check = (card: SourceCard, archived: boolean, lane: string) => {
    const actual = after.cards[index++];
    if (
      !actual ||
      actual.id !== card.id ||
      actual.text !== card.text ||
      actual.archived !== archived ||
      actual.lane !== lane
    )
      unsupported();
  };
  expected.lanes.forEach((lane, i) => {
    if (
      lane.id !== after.lanes[i].title ||
      lane.data.shouldMarkItemsComplete !== after.lanes[i].shouldMarkItemsComplete
    )
      unsupported();
    for (const item of lane.children) check(item.card, false, lane.id);
  });
  for (const item of expected.archive) check(item.card, true, archive[0]?.card.lane ?? 'Archive');
  if (index !== after.cards.length) unsupported();
}

/** Splice one card verbatim; leave all metadata, attribution and persistence to the caller. */
export function relocateArchive(board: Board, blockId: string, destination?: string): Board {
  const { source, cards, footer, lanes } = board;
  const card = cards.find((item) => item.id === blockId);
  const restore = destination !== undefined;
  if (!blockId || !card || card.archived !== restore) throw Error('Invalid or ambiguous request');
  const matches = lanes.filter((lane) => lane.title === (destination ?? card.lane));
  if (matches.length !== 1) throw Error('Missing or ambiguous list');
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const archive = layout(board, eol);
  const start = begin(card);
  const end = start + card.text.length;
  // A lazy continuation can swallow a following paragraph when moved.
  if (
    !source.startsWith(eol, end) ||
    card.text
      .split(eol)
      .slice(1)
      .some((line) => line && !/^(?: {4}|\t)/.test(line))
  )
    unsupported();

  let changed: string;
  if (restore) {
    const [lane] = matches;
    const gap = lane.shouldMarkItemsComplete ? eol : eol + eol;
    if (lane.insert === undefined || !source.startsWith(gap, lane.insert)) unsupported();
    const at = lane.insert + gap.length;
    const remove = archive.length === 1 ? board.archiveLayout.start! : start;
    const stop = archive.length === 1 ? end : end + eol.length;
    changed = source.slice(0, at) + card.text + eol + source.slice(at, remove) + source.slice(stop);
  } else {
    // Every metadata block starts with two line breaks, independent of the last lane.
    const at = footer - 2 * eol.length;
    if (end + eol.length > at) unsupported();
    const prefix = source.slice(0, start) + source.slice(end + eol.length, at);
    changed =
      prefix + (archive.length ? eol : section('Archive', eol)) + card.text + source.slice(at);
  }
  const after = readBoard(changed);
  layout(after, eol);
  verify(board, after, card, destination);
  return after;
}
