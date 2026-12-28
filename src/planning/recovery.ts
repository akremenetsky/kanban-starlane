import type { App, TFile } from 'obsidian';

import { type CardRef, type CardTransfer, ordinal } from '../../packages/core/src/planning';

type Owner = { file?: TFile; owner?: string; created?: number };
export type LocationUpdate = Owner &
  ({ moves: CardTransfer[]; week: string; day: string } | { oldPath: string; path: string });

function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw Error('Invalid location');
  return value;
}
function ref(value: unknown): CardRef {
  if (!value || typeof value !== 'object' || !('board' in value) || !('blockId' in value))
    throw Error('Invalid card');
  return { board: text(value.board), blockId: text(value.blockId) };
}

function decode(value: unknown, app: App): LocationUpdate {
  if (!value || typeof value !== 'object') throw Error('Invalid update');
  let identity: Owner = {};
  if ('owner' in value || 'created' in value) {
    if (
      !('owner' in value) ||
      !('created' in value) ||
      typeof value.created !== 'number' ||
      !Number.isFinite(value.created)
    )
      throw Error('Invalid file identity');
    const owner = text(value.owner),
      created = value.created;
    const file = app.vault.getFileByPath(owner);
    identity = { owner, created, file: file?.stat.ctime === created ? file : undefined };
  }
  if ('moves' in value) {
    if (
      !Array.isArray(value.moves) ||
      !value.moves.length ||
      !('week' in value) ||
      !('day' in value)
    )
      throw Error('Invalid transfer');
    const week = text(value.week),
      day = text(value.day);
    ordinal(week);
    ordinal(day);
    return {
      ...identity,
      week,
      day,
      moves: value.moves.map((pair: unknown) => {
        if (!pair || typeof pair !== 'object' || !('from' in pair) || !('to' in pair))
          throw Error('Invalid transfer pair');
        return { from: ref(pair.from), to: ref(pair.to) };
      }),
    };
  }
  if (!('oldPath' in value) || !('path' in value) || !identity.owner) throw Error('Invalid rename');
  return { ...identity, oldPath: text(value.oldPath), path: text(value.path) };
}

// A synchronous, vault-local checkpoint before the separate Planning.md write.
// Do not replace an unreadable journal or one updated by a different plugin instance.
export class RecoveryJournal {
  private revisions = new Map<string, string>();
  constructor(private app: App) {}
  private key(folder: string) {
    return 'kanban-starlane:planning-recovery:' + folder;
  }
  load(folder: string): LocationUpdate[] {
    const raw: unknown = this.app.loadLocalStorage(this.key(folder));
    if (raw == null) {
      this.revisions.set(folder, 'null');
      return [];
    }
    if (
      typeof raw !== 'object' ||
      !('version' in raw) ||
      raw.version !== 1 ||
      !('updates' in raw) ||
      !Array.isArray(raw.updates)
    )
      throw Error('Invalid planning journal');
    const updates = raw.updates.map((value) => decode(value, this.app));
    this.revisions.set(folder, JSON.stringify(raw));
    return updates;
  }
  save(folder: string, updates: LocationUpdate[]) {
    const key = this.key(folder);
    if (JSON.stringify(this.app.loadLocalStorage(key) ?? null) !== this.revisions.get(folder))
      throw Error('Planning journal changed');
    const next = updates.length
      ? {
          version: 1,
          updates: updates.map((update) => {
            const { file, ...record } = update;
            return {
              ...record,
              owner: file?.path ?? record.owner,
              created: file?.stat.ctime ?? record.created,
            };
          }),
        }
      : null;
    this.app.saveLocalStorage(key, next);
    this.revisions.set(folder, JSON.stringify(next));
  }
}
