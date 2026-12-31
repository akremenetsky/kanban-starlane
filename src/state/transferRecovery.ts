import update from 'immutability-helper';
import type { App } from 'obsidian';
import type { Nestable } from 'src/dnd/types';
import { type Board, DataTypes } from 'src/model/types';

import type { StateManager } from './StateManager';
import { DesktopTransfers } from './desktopTransfers';
import { dropOwnSlot, removeTransferredEntry } from './linkedMove';

const key = 'kanban-starlane:board-transfers:v1';
export type TransferContext = { folder: string; week: string; day: string };
interface Occurrence {
  dates: [number, string][];
  mark: string;
  blockId?: string;
  at?: string;
}

export interface TransferRecord {
  occurrence?: Occurrence;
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

function validOccurrence(value: Occurrence) {
  return (
    value &&
    typeof value.mark === 'string' &&
    /^.$/u.test(value.mark) &&
    (value.blockId === undefined ||
      (typeof value.blockId === 'string' && /^[a-zA-Z0-9-]+$/.test(value.blockId))) &&
    (value.at === undefined ||
      (typeof value.at === 'string' && Number.isFinite(Date.parse(value.at)))) &&
    Array.isArray(value.dates) &&
    value.dates.length > 0 &&
    value.dates.every(
      (pair) =>
        Array.isArray(pair) &&
        pair.length === 2 &&
        Number.isSafeInteger(pair[0]) &&
        pair[0] >= 0 &&
        typeof pair[1] === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(pair[1])
    )
  );
}

// Keep only changed dates, never a title or a Tasks command to run again after reload.
function occurrenceEdit(
  before: Board,
  after: Board,
  [lane, index]: number[]
): Occurrence | undefined {
  const old = before.children[lane].children;
  const current = after.children[lane]?.children;
  if (old.length !== current?.length) return;
  const previous = old[index].data.titleRaw;
  const { titleRaw, checkChar: mark, blockId } = current[index].data;
  const dates: Occurrence['dates'] = [];
  const restored = titleRaw.replace(/\d{4}-\d{2}-\d{2}/g, (date, offset: number) => {
    const original = previous.slice(offset, offset + date.length);
    if (original !== date && /^\d{4}-\d{2}-\d{2}$/.test(original)) {
      dates.push([offset, date]);
      return original;
    }
    return date;
  });
  if (restored !== previous) return;
  const at = blockId
    ? after.data.history?.[blockId]?.find((event) => event.type === 'created')?.at
    : undefined;
  const edit = { dates, mark, blockId, at };
  return validOccurrence(edit) ? edit : undefined;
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
    (record.occurrence === undefined ||
      (record.position.length === 2 && validOccurrence(record.occurrence))) &&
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
  private desktop?: DesktopTransfers;
  private unavailable = false;
  async initialize() {
    const path = this.app.vault.adapter.basePath;
    if (!path) return;
    this.unavailable = true;
    try {
      this.desktop = new DesktopTransfers(key + ':' + (await revision(path)));
      await this.desktop.load();
      this.unavailable = false;
    } catch {
      // Keep ordinary board editing available. Block transfers without a readable checkpoint.
    }
  }
  private legacy(): TransferRecord[] {
    const data: unknown = this.app.loadLocalStorage(key);
    if (data == null) return [];
    if (!Array.isArray(data) || !data.every(valid)) throw Error('Invalid transfer journal');
    return data as TransferRecord[];
  }
  private all() {
    if (this.unavailable) throw Error('Unavailable transfer journal');
    const rows = [...this.legacy(), ...(this.desktop?.records() ?? [])];
    if (!rows.every(valid)) throw Error('Invalid transfer journal');
    return rows;
  }
  records() {
    return this.all().filter((r) => !this.active.has(r.id));
  }
  release(id: string) {
    this.active.delete(id);
  }
  async clear(id: string) {
    this.all();
    if (this.desktop?.records().some((r) => r.id === id)) return this.desktop.clear(id);
    const remaining = this.legacy().filter((r) => r.id !== id);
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
    else record.occurrence = occurrenceEdit(board, remaining, position);
    if (!valid(record)) throw Error('Invalid transfer');
    const previous = this.all();
    if (this.desktop) await this.desktop.add(record);
    else this.app.saveLocalStorage(key, [...previous, record]);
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
  const edit = record.occurrence;
  let replacement;
  if (edit) {
    const [lane, index] = record.position;
    let title = snapshot.children[lane].children[index].data.titleRaw;
    for (const [offset, date] of edit.dates)
      title = title.slice(0, offset) + date + title.slice(offset + date.length);
    replacement = update(manager.getNewItem(title, edit.mark), {
      data: { blockId: { $set: edit.blockId } },
    });
  }
  const [index, slot] = record.position;
  const lane = snapshot.children[index];
  const entity = slot === undefined ? lane : lane?.children[slot];
  if (!entity) throw Error('Missing transfer source');
  let next = removeTransferredEntry(snapshot, record.position, entity.id, replacement);
  if (record.linkedSlot && !replacement) next = dropOwnSlot(next, record.position);
  if (record.collapsed)
    next = update(next, { data: { settings: { 'list-collapse': { $set: record.collapsed } } } });
  const result = manager.parser.boardToMd(manager.prepareEdit(next, edit?.at));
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
