import type { TransferRecord } from './transferRecovery';

// Chromium may buffer localStorage past a confirmed board write. Wait for a
// strict transaction commit before allowing the first board to change.
export class DesktopTransfers {
  private entries = new Map<string, TransferRecord>();
  constructor(private name: string) {}
  private async transact<T>(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest<T>
  ): Promise<T> {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open(this.name, 1);
      open.onupgradeneeded = () => open.result.createObjectStore('moves', { keyPath: 'id' });
      open.onerror = () => reject(open.error);
      open.onsuccess = () => resolve(open.result);
    });
    try {
      return await new Promise<T>((resolve, reject) => {
        const tx = db.transaction('moves', mode, { durability: 'strict' });
        tx.onabort = () => reject(tx.error ?? Error('Transfer checkpoint aborted'));
        const request = operation(tx.objectStore('moves'));
        tx.oncomplete = () => resolve(request.result);
      });
    } finally {
      db.close();
    }
  }
  async load() {
    const rows = (await this.transact('readonly', (s) => s.getAll())) as TransferRecord[];
    this.entries = new Map(rows.map((row) => [row.id, row]));
  }
  records() {
    return [...this.entries.values()];
  }
  async add(record: TransferRecord) {
    await this.transact('readwrite', (s) => s.add(record));
    this.entries.set(record.id, record);
  }
  async clear(id: string) {
    await this.transact('readwrite', (s) => s.delete(id));
    this.entries.delete(id);
  }
}
