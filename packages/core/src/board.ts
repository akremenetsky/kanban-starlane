import { fromMarkdown } from 'mdast-util-from-markdown';
import { toString } from 'mdast-util-to-string';
import { visit } from 'unist-util-visit';
import { parse } from 'yaml';

import { blockidExtension, blockidFromMarkdown } from './blockId.js';
import { completionChange, requireOrdinaryCard, statusMark, statusTransition } from './cards.js';
import { cardEvents } from './history.js';
import { isRecordOfArrays, jsonBlock } from './jsonBlock.js';
import { moveCard } from './movement.js';

// Legacy files used UI translations. Parity tests check these against all bundled locales.
const archiveHeadings = new Set([
  'Archive',
  'Archiv',
  'Archivio',
  'アーカイブ',
  '보관됨',
  'Arquivado',
  'Архивировать',
  '归档',
]);

const completeMarkers = new Set([
  'Complete',
  'Fertiggestellt',
  'Completato',
  '完了',
  '완료됨',
  'Concluído',
  'Выполнено',
  '完成',
]);

interface Event {
  from?: string;
  to?: string;
  at: string;
  type: string;
  mark?: string;
  operationId?: string;
  actor?: string;
}
type History = Record<string, Event[]>;
const historyMarker = '%% kanban-starlane:history';
const historyCodec = jsonBlock(historyMarker, (v): v is History =>
  isRecordOfArrays(
    v,
    (e) =>
      typeof e === 'object' &&
      e !== null &&
      'at' in e &&
      typeof e.at === 'string' &&
      'type' in e &&
      typeof e.type === 'string'
  )
);
export interface SourceCard {
  id?: string;
  lane: string;
  archived: boolean;
  mark: string;
  text: string;
  offset: number;
}

/** Index top-level source items only. Never serialize unrelated Markdown through the AST. */
export function readBoard(source: string) {
  const header = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n/.exec(source);
  const meta: unknown = header ? parse(header[1]) : null;
  if (
    !header ||
    !meta ||
    typeof meta !== 'object' ||
    !('kanban-starlane' in meta) ||
    typeof meta['kanban-starlane'] !== 'string' ||
    !['board', 'list', 'table', 'basic'].includes(meta['kanban-starlane'])
  )
    throw Error('Not a Starlane board');
  const start = header[0].length;
  const body = source.slice(start);
  const cards: SourceCard[] = [];
  const lanes: { title: string; shouldMarkItemsComplete?: boolean; insert?: number }[] = [];
  let ordinaryLayout = true;
  let lane = '',
    beforeList = false,
    archived = false,
    footer = source.length;
  const root = fromMarkdown(body, {
    extensions: [blockidExtension()],
    mdastExtensions: [blockidFromMarkdown()],
  });
  // A continuation or an unsupported list item can shadow an otherwise unique ID.
  const counts = new Map<string, number>();
  visit(root, 'blockid', (node) => {
    counts.set(node.value, (counts.get(node.value) ?? 0) + 1);
  });
  const nodes = root.children;
  for (const [index, node] of nodes.entries()) {
    const offset = start + node.position!.start.offset!;
    const line = source.slice(offset, start + node.position!.end.offset!).split(/\r?\n/, 1)[0];
    if (
      node.type === 'paragraph' &&
      /^%% kanban-starlane:(history|relations|epics|settings)\s*$/.test(line)
    ) {
      footer = offset;
      break;
    }
    if (node.type === 'thematicBreak') {
      lane = '';
      continue;
    }
    if (node.type === 'heading') {
      beforeList = true;
      const heading = toString(node, { includeImageAlt: false });
      archived = nodes[index - 1]?.type === 'thematicBreak' && archiveHeadings.has(heading);
      lane = archived
        ? heading
        : node.depth === 2
          ? line.replace(/^##\s+/, '').replace(/\s+\(\d+\)$/, '')
          : '';
      // The plugin consumes one list per lane. Do not move across unsupported headings.
      if (
        !archived &&
        (!lane || !line.startsWith('## ') || /<br|\s#+$|\s$|[^ ]\(\d+\)$/i.test(line))
      )
        ordinaryLayout = false;
      if (lane && !archived) lanes.push({ title: lane });
    }
    if (node.type === 'list') {
      if (!beforeList || node.ordered || !lane) ordinaryLayout = false;
      beforeList = false;
    }
    if (lane && !archived && beforeList) {
      const target = lanes[lanes.length - 1];
      if (node.type === 'paragraph' && completeMarkers.has(toString(node))) {
        target.shouldMarkItemsComplete = true;
      }
      // A description can follow the marker. Insert after the entire lane preamble.
      target.insert = start + node.position!.end.offset!;
    }
    if (node.type !== 'list' || !lane) continue;
    for (const entry of node.children) {
      const begin = start + entry.position!.start.offset!;
      const text = source.slice(begin, start + entry.position!.end.offset!);
      const match = /^- \[([^\r\n])\](?: |$)/.exec(text);
      if (!match || source[begin - 1] !== '\n') ordinaryLayout = false;
      if (!match) continue;
      const id = / \^([A-Za-z0-9-]+)$/.exec(text.split(/\r?\n/, 1)[0])?.[1];
      const ids: string[] = [];
      visit(entry, 'blockid', (node) => {
        ids.push(node.value);
      });
      cards.push({
        id: id && ids.length === 1 && ids[0] === id && counts.get(id) === 1 ? id : undefined,
        lane,
        archived,
        mark: match[1],
        text,
        offset: begin + 3,
      });
    }
  }
  return { source, cards, footer, lanes, ordinaryLayout };
}

export interface StatusRequest {
  blockId: string;
  done: boolean;
  actor: string;
  operationId: string;
}
export type StatusOutcome = 'applied' | 'unchanged' | 'replayed';
export interface StatusEdit {
  source: string;
  outcome: StatusOutcome;
}

/** Compatibility entry point for callers that only need the resulting Markdown. */
export function changeStatus(
  source: string,
  cmd: StatusRequest,
  clock: () => Date,
  revisionMatches = true
) {
  return prepareStatusEdit(source, cmd, clock, revisionMatches).source;
}

/** Prepare the edit in memory. Only the storage adapter can confirm persistence. */
export function prepareStatusEdit(
  source: string,
  cmd: StatusRequest,
  clock: () => Date,
  revisionMatches: boolean
): StatusEdit {
  if (typeof cmd.done !== 'boolean') throw Error('Invalid or ambiguous request');
  return prepareBoardEdit(
    source,
    { actor: cmd.actor, blockId: cmd.blockId, operationId: cmd.operationId, done: cmd.done },
    clock,
    revisionMatches
  );
}

type MoveRequest = Omit<StatusRequest, 'done'> & { destination: string };

/** Separate explicit movement from completion routing so approval cannot change a checkbox. */
function moveTarget(
  board: ReturnType<typeof readBoard>,
  card: SourceCard,
  destination: string,
  options: object
) {
  const { lanes, ordinaryLayout } = board;
  if (!ordinaryLayout || 'linked-lanes' in options) throw Error('Requires host integration');
  const find = (title: string) => {
    const matches = lanes.filter((l) => l.title === title);
    if (matches.length !== 1) throw Error('Missing or ambiguous list');
    return matches[0];
  };
  const from = find(card.lane),
    to = find(destination);
  if (from === to) return;
  if (
    completionChange(
      from.shouldMarkItemsComplete,
      to.shouldMarkItemsComplete,
      card.mark === 'x'
    ) !== undefined
  )
    throw Error('Requires host integration');
  return to;
}

/** Reparse the splice before staging it. A Markdown boundary must not absorb adjacent text. */
function verifyMove(
  before: ReturnType<typeof readBoard>,
  changed: string,
  card: SourceCard,
  title: string
) {
  const after = readBoard(changed);
  const group = (board: ReturnType<typeof readBoard>) => {
    const byTitle = new Map<string, SourceCard[]>();
    for (const item of board.cards) {
      if (item.archived) continue;
      const list = byTitle.get(item.lane);
      if (list) list.push(item);
      else byTitle.set(item.lane, [item]);
    }
    return board.lanes.map((l) => ({ children: byTitle.get(l.title) ?? [] }));
  };
  const lanes = group(before);
  const from = before.lanes.findIndex((l) => l.title === card.lane);
  const to = before.lanes.findIndex((l) => l.title === title);
  const expected = moveCard(lanes, [from, lanes[from].children.indexOf(card)], [to, 0]);
  const actual = group(after);
  if (
    !after.ordinaryLayout ||
    after.footer !== before.footer ||
    before.cards.length !== after.cards.length ||
    lanes.length !== actual.length ||
    expected.some(
      (lane, index) =>
        before.lanes[index].title !== after.lanes[index].title ||
        lane.children.length !== actual[index].children.length ||
        lane.children.some(
          (item, i) =>
            item.text !== actual[index].children[i].text || item.id !== actual[index].children[i].id
        )
    )
  )
    throw Error('Requires host integration');
}

/** Plan one checked status or movement operation without touching storage. */
export function prepareBoardEdit(
  source: string,
  cmd: StatusRequest | MoveRequest,
  clock: () => Date,
  revisionMatches: boolean
): StatusEdit {
  const board = readBoard(source);
  const { cards, footer, lanes } = board;
  const matches = cards.filter((t) => t.id === cmd.blockId);
  if (!cmd.blockId || !cmd.actor || !cmd.operationId || matches.length !== 1)
    throw Error('Invalid or ambiguous request');
  const [card] = matches;
  const explicit = 'destination' in cmd;
  let mark = card.mark;
  if (explicit) requireOrdinaryCard(mark, card.archived, card.text);
  else
    mark = statusMark(cmd.done ? 'complete' : 'reopen', mark, {
      kind: 'standalone',
      archived: card.archived,
      text: card.text,
    });
  const tail = source.slice(footer);
  const settings =
    /^%% kanban-starlane:settings\r?\n\x60{3}\r?\n([\s\S]*?)\r?\n\x60{3}\r?\n%%\s*$/.exec(
      tail.slice(tail.lastIndexOf('%% kanban-starlane:settings'))
    );
  if (!settings) throw Error('Cannot verify board settings');
  const options: unknown = JSON.parse(settings[1]);
  if (!options || typeof options !== 'object' || Array.isArray(options))
    throw Error('Invalid settings');
  const { value, raw } = historyCodec.extract(tail);
  if (
    raw !== undefined ||
    tail.includes(historyMarker) !== Boolean(value) ||
    tail.split(historyMarker).length > 2
  )
    throw Error('Cannot verify history');
  const history: History = { ...value };
  const type = explicit ? 'moved' : cmd.done ? 'checked' : 'unchecked';
  let recorded = false;
  for (const [id, events] of Object.entries(history)) {
    for (const event of events) {
      if (event.operationId !== cmd.operationId || event.actor !== cmd.actor) continue;
      if (
        recorded ||
        id !== cmd.blockId ||
        event.type !== type ||
        (explicit && event.to !== cmd.destination)
      )
        throw Error('Operation ID was reused');
      recorded = true;
    }
  }
  if (recorded) return { source, outcome: 'replayed' };
  // Only a recorded retry can succeed against an older revision.
  if (!revisionMatches) throw Error('Stale revision');
  let target: (typeof lanes)[number] | undefined;
  if (explicit) {
    target = moveTarget(board, card, cmd.destination, options);
    if (!target) return { source, outcome: 'unchanged' };
  } else {
    const destination =
      'completion-destination' in options ? options['completion-destination'] : undefined;
    const transition = statusTransition({
      previous: card.mark,
      mark,
      doneMarks: ['x'],
      lanes,
      destination: typeof destination === 'string' ? destination : undefined,
    });
    if (!transition.changed) return { source, outcome: 'unchanged' };
    target = lanes[transition.destination];
  }
  let changed = source.slice(0, card.offset) + mark + source.slice(card.offset + 1);
  const move = target && target.title !== card.lane;
  if (move) {
    const begin = card.offset - 3;
    const end = begin + card.text.length;
    const eol = source.startsWith('\r\n', end) ? '\r\n' : '\n';
    const insert = target.insert!;
    const gap = explicit && !target.shouldMarkItemsComplete ? eol + eol : eol;
    if (!source.startsWith(eol, end) || !source.startsWith(gap, insert))
      throw Error('Requires host integration');
    const row = changed.slice(begin, end) + eol;
    const without = changed.slice(0, begin) + changed.slice(end + eol.length);
    const at = insert + gap.length - (insert > begin ? row.length : 0);
    changed = without.slice(0, at) + row + without.slice(at);
    if (explicit) verifyMove(board, changed, card, target.title);
  }
  if ('card-history' in options && options['card-history'] === false)
    return { source: changed, outcome: 'applied' };
  const at = clock()
    .toISOString()
    .replace(/\.\d{3}Z$/, '+00:00');
  const before = { laneId: card.lane, laneTitle: card.lane, mark: card.mark, text: card.text };
  const lane = move ? target.title : card.lane;
  const events = cardEvents(before, { ...before, laneId: lane, laneTitle: lane, mark }, at);
  history[cmd.blockId] = [
    ...(Object.prototype.hasOwnProperty.call(history, cmd.blockId) ? history[cmd.blockId] : []),
    ...events.map((event) =>
      event.type === 'moved' && !explicit
        ? { ...event, actor: cmd.actor }
        : { ...event, actor: cmd.actor, operationId: cmd.operationId }
    ),
  ];
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const block = historyCodec.toCodeblock(history, undefined).slice(2).split('\n').join(eol);
  const stripped = historyCodec.strip(tail);
  return {
    source: changed.slice(0, footer) + block + (value ? '' : eol + eol) + stripped,
    outcome: 'applied',
  };
}
