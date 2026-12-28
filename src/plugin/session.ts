import type { Plugin } from 'obsidian';

import { SESSION_DIR, WRITER_FILE } from '../../packages/core/src/session';

/** Publish presence before any view can load. A writer already committing must finish first. */
export async function registerSession(plugin: Plugin) {
  const adapter = plugin.app.vault.adapter;
  if ((await adapter.stat(SESSION_DIR))?.type !== 'folder') return;
  const marker = SESSION_DIR + '/host-' + crypto.randomUUID();
  await adapter.write(marker, '');
  plugin.register(() => {
    void adapter.remove(marker).catch(() => {
      // A stranded marker deliberately keeps standalone writes blocked.
    });
  });
  for (let i = 0; i < 50; i++) {
    if (!(await adapter.exists(SESSION_DIR + '/' + WRITER_FILE))) return;
    await new Promise<void>((resolve) => window.setTimeout(resolve, 100));
  }
  throw Error('Starlane session blocked by ' + SESSION_DIR + '/' + WRITER_FILE);
}
