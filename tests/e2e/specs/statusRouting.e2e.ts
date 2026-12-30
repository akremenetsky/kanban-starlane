import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  card,
  cardTitles,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

interface TestHost {
  plugins: { enabledPlugins: Set<string>; plugins: Record<string, unknown> };
}

const path = 'Boards/Basic.md';
const tasksId = 'obsidian-tasks-plugin';

beforeEach(async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
  await openBoard(path);
  await expectEventually(() => cardTitles(0), ['First card', 'Second card #tag']);
});

async function withTasks(mode: 'move' | 'malformed', run: () => Promise<void>) {
  await browser.executeObsidian(
    ({ app }, id, mode) => {
      const plugins = (app as unknown as TestHost).plugins;
      if (plugins.enabledPlugins.has(id)) throw Error('Requires the basic vault without Tasks');
      plugins.enabledPlugins.add(id);
      plugins.plugins[id] = {
        apiV1: {
          executeToggleTaskDoneCommand: () => {
            if (mode === 'malformed') return '- [ ] Next occurrence\nnot a task';
            // Simulate another synchronous plugin action before Tasks returns the new mark.
            document.querySelector<HTMLElement>('[data-action="next-lane"]').click();
            return '- [x] First card';
          },
        },
      };
    },
    tasksId,
    mode
  );
  try {
    await run();
  } finally {
    await browser.executeObsidian(({ app }, id) => {
      const plugins = (app as unknown as TestHost).plugins;
      plugins.enabledPlugins.delete(id);
      delete plugins.plugins[id];
    }, tasksId);
  }
}

it('discards a checkbox result when another action moved the card during the Tasks call', async () => {
  await withTasks('move', async () => {
    await (await card(0, 'First card')).$('input[type=checkbox]').click();
    const saved = await waitForFile(path, (md) => md.includes('## Doing (2)\n\n- [ ] First card'));
    expect(saved).toContain('## Todo\n\n- [ ] Second card #tag');
    expect(saved.match(/First card/g)).toHaveLength(1);
    expect(saved).not.toContain('"type":"checked"');
    await expectEventually(() => cardTitles(0), ['Second card #tag']);
    await resetWorkspace();
    expect(await readFile(path)).toBe(saved);
  });
});

it('keeps the checkbox and file unchanged after a malformed Tasks response', async () => {
  const before = await readFile(path);
  await withTasks('malformed', async () => {
    const checkbox = (await card(0, 'First card')).$('input[type=checkbox]');
    await checkbox.click();
    await expectEventually(() => checkbox.isSelected(), false);
    await expectEventually(() => cardTitles(0), ['First card', 'Second card #tag']);
    await resetWorkspace();
    expect(await readFile(path)).toBe(before);
  });
});
