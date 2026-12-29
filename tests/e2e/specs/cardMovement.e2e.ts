import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import { card, dragCardUntil, openBoard, readFile, resetWorkspace } from '../helpers';

interface TestHost {
  plugins: { enabledPlugins: Set<string>; plugins: Record<string, unknown> };
}

const path = 'Boards/Basic.md';
it('uses a single Tasks result for a drag and its recurring successor', async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
  await browser.executeObsidian(async ({ app }, p) => {
    await app.vault.process(app.vault.getFileByPath(p), (md) =>
      md.replace(/## Doing[\s\S]*?## Done/, '## Done')
    );
  }, path);
  await openBoard(path);
  await browser.executeObsidian(({ app }) => {
    const plugins = (app as unknown as TestHost).plugins;
    const id = 'obsidian-tasks-plugin';
    if (plugins.enabledPlugins.has(id)) throw Error('Requires the basic vault without Tasks');
    plugins.enabledPlugins.add(id);
    let calls = 0;
    plugins.plugins[id] = {
      apiV1: {
        executeToggleTaskDoneCommand: () => {
          calls++;
          return '- [ ] Next ' + calls + '\n- [x] First card ' + calls;
        },
      },
    };
  });
  try {
    await dragCardUntil(
      () => card(0, 'First card'),
      () => card(1, 'Finished card'),
      'above',
      async () => (await readFile(path)).includes('[x] First card 1')
    );
    const md = await readFile(path);
    expect(md).toContain('[ ] Next 1');
    expect(md.match(/First card/g)).toHaveLength(1);
  } finally {
    await browser.executeObsidian(({ app }) => {
      const plugins = (app as unknown as TestHost).plugins;
      plugins.enabledPlugins.delete('obsidian-tasks-plugin');
      delete plugins.plugins['obsidian-tasks-plugin'];
    });
  }
});
