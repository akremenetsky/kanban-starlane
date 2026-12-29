import { fromMarkdown } from 'mdast-util-from-markdown';
import { toString } from 'mdast-util-to-string';
import { visit } from 'unist-util-visit';
import { parse } from 'yaml';

import { blockidExtension, blockidFromMarkdown } from './blockId.js';
import { statusMark, statusTransition } from './cards.js';
import { cardEvents } from './history.js';
import { isRecordOfArrays, jsonBlock } from './jsonBlock.js';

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
      if (lane && !archived) lanes.push({ title: lane });
    }
    if (node.type === 'list') beforeList = false;
    if (lane && !archived && beforeList) {
      const target = lanes[lanes.length - 1];
      if (node.type === 'paragraph' && completeMarkers.has(toString(node))) {
        target.shouldMarkItemsComplete = true;
      }
      // A description can follow the marker. Insert after the entire lane preamble.
      if (target.shouldMarkItemsComplete) target.insert = start + node.position!.end.offset!;
    }
    if (node.type !== 'list' || !lane) continue;
    for (const entry of node.children) {
      const begin = start + entry.position!.start.offset!;
      const text = source.slice(begin, start + entry.position!.end.offset!);
      const match = /^- \[([^\r\n])\](?: |$)/.exec(text);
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
  return { source, cards, footer, lanes };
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
  const { cards, footer, lanes } = readBoard(source);
  const matches = cards.filter((t) => t.id === cmd.blockId);
  if (
    !cmd.blockId ||
    !cmd.actor ||
    !cmd.operationId ||
    typeof cmd.done !== 'boolean' ||
    matches.length !== 1
  )
    throw Error('Invalid or ambiguous request');
  const [card] = matches;
  const requestedMark = statusMark(cmd.done ? 'complete' : 'reopen', card.mark, {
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
  const type = cmd.done ? 'checked' : 'unchecked';
  let recorded = false;
  for (const [id, events] of Object.entries(history)) {
    for (const event of events) {
      if (event.operationId !== cmd.operationId || event.actor !== cmd.actor) continue;
      if (recorded || id !== cmd.blockId || event.type !== type)
        throw Error('Operation ID was reused');
      recorded = true;
    }
  }
  if (recorded) return { source, outcome: 'replayed' };
  // Only a recorded retry can succeed against an older revision.
  if (!revisionMatches) throw Error('Stale revision');
  const destination =
    'completion-destination' in options ? options['completion-destination'] : undefined;
  const transition = statusTransition({
    previous: card.mark,
    mark: requestedMark,
    doneMarks: ['x'],
    lanes,
    destination: typeof destination === 'string' ? destination : undefined,
  });
  if (!transition.changed) return { source, outcome: 'unchanged' };
  const { mark } = transition;
  let changed = source.slice(0, card.offset) + mark + source.slice(card.offset + 1);
  const target = lanes[transition.destination];
  const move = target && target.title !== card.lane;
  if (move) {
    const begin = card.offset - 3;
    const end = begin + card.text.length;
    const eol = source.startsWith('\r\n', end) ? '\r\n' : '\n';
    const insert = target.insert!;
    if (!source.startsWith(eol, end) || !source.startsWith(eol, insert))
      throw Error('Requires host integration');
    const row = changed.slice(begin, end) + eol;
    const without = changed.slice(0, begin) + changed.slice(end + eol.length);
    const at = insert + eol.length - (insert > begin ? row.length : 0);
    changed = without.slice(0, at) + row + without.slice(at);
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
      event.type === 'moved'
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
