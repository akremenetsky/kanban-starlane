import update from 'immutability-helper';
import type { App } from 'obsidian';
import type { Nestable } from 'src/dnd/types';
import { removeEntity } from 'src/dnd/util/data';
import { type Board, DataTypes } from 'src/model/types';

import type { StateManager } from './StateManager';
import { dropOwnSlot } from './linkedMove';

const key = 'kanban-starlane:board-transfers:v1';
export type TransferContext = { folder: string; week: string; day: string };
export interface TransferRecord {
  id: string;
  source: string;
  destination: string;
  before: string;
  after: string;
  copied: string;
  position: number[];
  linkedSlot: boolean;
  collapsed?: boolean[];
  ids: [string, string][];
  planning?: TransferContext;
}

async function revision(md: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(md));
  return Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('');
}

function valid(record: TransferRecord) {
  return (
    record &&
    typeof record.id === 'string' &&
    typeof record.source === 'string' &&
    typeof record.destination === 'string' &&
    record.source !== record.destination &&
    [record.before, record.after, record.copied].every(
      (s) => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s)
    ) &&
    Array.isArray(record.position) &&
    [1, 2].includes(record.position.length) &&
    record.position.every((i) => Number.isSafeInteger(i) && i >= 0) &&
    typeof record.linkedSlot === 'boolean' &&
    (!record.collapsed ||
      (Array.isArray(record.collapsed) && record.collapsed.every((v) => typeof v === 'boolean'))) &&
    Array.isArray(record.ids) &&
    record.ids.every(
      (pair) =>
        Array.isArray(pair) &&
        pair.length === 2 &&
        pair.every((id: unknown) => typeof id === 'string' && !!id)
    ) &&
    (!record.planning ||
      [record.planning.folder, record.planning.day, record.planning.week].every(
        (v) => typeof v === 'string'
      ))
  );
}

export class TransferJournal {
  private active = new Set<string>();
  constructor(
    private app: App,
    private context?: () => TransferContext
  ) {}
  private all(): TransferRecord[] {
    const data: unknown = this.app.loadLocalStorage(key);
    if (data == null) return [];
    if (!Array.isArray(data) || !data.every(valid)) throw Error('Invalid transfer journal');
    return data as TransferRecord[];
  }
  records() {
    return this.all().filter((r) => !this.active.has(r.id));
  }
  release(id: string) {
    this.active.delete(id);
  }
  clear(id: string) {
    const remaining = this.all().filter((r) => r.id !== id);
    this.app.saveLocalStorage(key, remaining.length ? remaining : null);
  }
  async begin(
    source: StateManager,
    destination: StateManager,
    entity: Nestable,
    remaining: Board,
    inserted: Board,
    ids: Map<string, string>,
    linkedSlot: boolean
  ) {
    const board = source.state;
    const lane = entity.type === DataTypes.Lane;
    const index = board.children.findIndex((l) =>
      lane ? l.id === entity.id : l.children.some((c) => c.id === entity.id)
    );
    if (index < 0) throw Error('Missing source entity');
    const position = lane
      ? [index]
      : [index, board.children[index].children.findIndex((c) => c.id === entity.id)];
    const from = source.file.path,
      to = destination.file.path;
    const [before, after, copied] = await Promise.all([
      revision(source.data),
      revision(source.parser.boardToMd(remaining)),
      revision(destination.parser.boardToMd(inserted)),
    ]);
    if (source.file.path !== from || destination.file.path !== to || before === after)
      throw Error('Transfer changed');
    const record: TransferRecord = {
      id: crypto.randomUUID(),
      source: from,
      destination: to,
      before,
      after,
      copied,
      position,
      linkedSlot,
      ids: [...ids],
      planning: this.context?.(),
    };
    if (lane) record.collapsed = remaining.data.settings['list-collapse'];
    if (!valid(record)) throw Error('Invalid transfer');
    this.app.saveLocalStorage(key, [...this.all(), record]);
    this.active.add(record.id);
    return record.id;
  }
}

// Only an exact reproduction of the planned source edit is eligible. Never insert again.
export async function recoverSource(
  manager: StateManager,
  record: TransferRecord,
  available: (copy?: string) => boolean
) {
  const { vault } = manager.app;
  const source = vault.getFileByPath(record.source),
    destination = vault.getFileByPath(record.destination);
  if (
    !valid(record) ||
    !source ||
    !destination ||
    source !== manager.file ||
    manager.hasError() ||
    !available()
  )
    throw Error('Unavailable transfer');
  const [original, copy] = await Promise.all([vault.read(source), vault.read(destination)]);
  const [current, arrived] = await Promise.all([revision(original), revision(copy)]);
  if (arrived !== record.copied || manager.data !== original) throw Error('Changed board');
  if (current === record.after) {
    if (
      !available(copy) ||
      (await vault.read(source)) !== original ||
      (await vault.read(destination)) !== copy
    )
      throw Error('Changed transfer');
    return;
  }
  if (current !== record.before) throw Error('Changed source');
  const snapshot = manager.state;
  let next = removeEntity(snapshot, record.position);
  if (record.linkedSlot) next = dropOwnSlot(next, record.position);
  if (record.collapsed)
    next = update(next, { data: { settings: { 'list-collapse': { $set: record.collapsed } } } });
  const result = manager.parser.boardToMd(manager.prepareEdit(next));
  if ((await revision(result)) !== record.after) throw Error('Cannot reproduce source edit');
  if ((await vault.read(destination)) !== copy) throw Error('Changed destination');
  const stamp = destination.stat?.mtime;
  await vault.process(source, (md) => {
    if (
      md !== original ||
      manager.state !== snapshot ||
      manager.data !== original ||
      !available(copy) ||
      vault.getFileByPath(record.source) !== source ||
      vault.getFileByPath(record.destination) !== destination ||
      destination.stat?.mtime !== stamp
    )
      throw Error('Changed transfer');
    return result;
  });
  if ((await vault.read(source)) !== result) throw Error('Unconfirmed removal');
}
