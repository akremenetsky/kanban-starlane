import { reservedBlockIds } from './creation.js';
import { type JsonBlock, isRecordOfArrays, jsonBlock } from './jsonBlock.js';
import { isCardEvent, isEpics, isRelation } from './metadata.js';

interface Event {
  at: string;
  type: string;
  lane?: string;
  to?: string;
  operationId?: string;
  actor?: string;
}
type History = Record<string, Event[]>;
type Relations = Record<string, { card: string; type: string }[]>;
type Epics = Record<string, { cards: string[]; color?: string }>;

const historyMarker = '%% kanban-starlane:history';
const relationsMarker = '%% kanban-starlane:relations';
const epicsMarker = '%% kanban-starlane:epics';
const historyCodec = jsonBlock(historyMarker, (v): v is History =>
  isRecordOfArrays(v, isCardEvent)
);
const relationsCodec = jsonBlock(relationsMarker, (v): v is Relations =>
  isRecordOfArrays(v, isRelation)
);
const epicsCodec = jsonBlock(epicsMarker, (v): v is Epics => isEpics(v));

function verified<T>(source: string, marker: string, codec: JsonBlock<T>) {
  const { value, raw } = codec.extract(source);
  if (
    raw !== undefined ||
    source.includes(marker) !== Boolean(value) ||
    source.split(marker).length > 2
  )
    throw Error('Cannot verify ' + marker.split(':')[1]);
  return value;
}

/** Movements need only history. A new ID must also be absent from unreadable or orphaned links. */
export function reservedForCreation(tail: string, ids: ReadonlySet<string>, history: History) {
  return reservedBlockIds(
    ids,
    history,
    verified(tail, relationsMarker, relationsCodec),
    verified(tail, epicsMarker, epicsCodec)
  );
}

/** Keep the settings check and the single history block common to all write operations. */
export function boardMetadata(tail: string, frontmatter: object) {
  if (tail.match(/^%% kanban-starlane:settings\r?$/gm)?.length !== 1)
    throw Error('Cannot verify board settings');
  const settings =
    /^%% kanban-starlane:settings\r?\n\x60{3}\r?\n([\s\S]*?)\r?\n\x60{3}\r?\n%%\s*$/.exec(
      tail.slice(tail.lastIndexOf('%% kanban-starlane:settings'))
    );
  if (!settings) throw Error('Cannot verify board settings');
  const options: unknown = JSON.parse(settings[1]);
  if (!options || typeof options !== 'object' || Array.isArray(options))
    throw Error('Invalid settings');
  // The Obsidian reader gives board-level YAML settings precedence over the footer.
  const historySettings = 'card-history' in frontmatter ? frontmatter : options;
  const recordHistory = !(
    'card-history' in historySettings && historySettings['card-history'] === false
  );
  const value = verified(tail, historyMarker, historyCodec);
  const history: History = { ...value };
  return {
    options,
    recordHistory,
    history,
    render: (eol: string) => {
      const block = historyCodec.toCodeblock(history, undefined).slice(2).split('\n').join(eol);
      if (!value) return block + eol + eol + tail;
      // A hand-edited board can have relations or epics before its history.
      const at = tail.indexOf(historyMarker);
      return tail.slice(0, at) + block + historyCodec.strip(tail).slice(at);
    },
  };
}

/** Only a single matching history event can acknowledge a stale request. */
export function recordedOperation(
  history: History,
  cmd: { actor: string; operationId: string; blockId: string },
  matches: (event: Event) => boolean
) {
  let recorded = false;
  for (const [id, events] of Object.entries(history)) {
    for (const event of events) {
      if (event.operationId !== cmd.operationId || event.actor !== cmd.actor) continue;
      if (recorded || id !== cmd.blockId || !matches(event)) throw Error('Operation ID was reused');
      recorded = true;
    }
  }
  return recorded;
}

/** Store command times in UTC with the same explicit offset as desktop history. */
export function eventTime(clock: () => Date) {
  return clock()
    .toISOString()
    .replace(/\.\d{3}Z$/, '+00:00');
}
