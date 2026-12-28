import type { Plugin } from 'obsidian';

import { SESSION_DIR, WRITER_FILE } from '../../packages/core/src/session';

/** Publish presence before any view can load. A writer already committing must finish first. */
export async function registerSession(plugin: Plugin) {
  const adapter = plugin.app.vault.adapter;
  if ((await adapter.stat(SESSION_DIR))?.type !== 'folder') return;
  const marker = SESSION_DIR + '/host-' + crypto.randomUUID();
  await adapter.write(marker, '');
  const pending = new Set<Promise<unknown>>();
  let closing = false;
  let failed = false;
  function track(write: Promise<unknown>) {
    pending.add(write);
    void write.then(
      () => pending.delete(write),
      () => {
        pending.delete(write);
        if (closing) failed = true;
      }
    );
  }
  async function cleanup() {
    // unload() starts the view transitions immediately after super.unload().
    await Promise.resolve();
    while (pending.size) await Promise.allSettled([...pending]);
    if (!failed) await adapter.remove(marker);
  }
  plugin.register(() => {
    closing = true;
    void cleanup().catch(() => {
      // A stranded marker deliberately keeps standalone writes blocked.
    });
  });
  for (let i = 0; i < 50; i++) {
    if (!(await adapter.exists(SESSION_DIR + '/' + WRITER_FILE))) return track;
    await new Promise<void>((resolve) => window.setTimeout(resolve, 100));
  }
  throw Error('Starlane session blocked by ' + SESSION_DIR + '/' + WRITER_FILE);
}
