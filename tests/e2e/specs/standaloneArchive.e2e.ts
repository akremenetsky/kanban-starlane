import { browser, expect } from '@wdio/globals';
import { readFile as readDisk, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import {
  card,
  cardTitles,
  cls,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

const blockId = 'k3f9a2';
const actor = 'Test secretary';
const row = '- [ ] Write report ^k3f9a2';

function history(md: string) {
  return JSON.parse(md.split('%% kanban-starlane:history\n```\n')[1].split('\n```')[0])[blockId];
}

for (const record of [true, false]) {
  it(`archives and restores an unfinished blocker with history ${record ? 'on' : 'off'}`, async () => {
    const { source, toolFixture } = await import('../../core/toolFixture.mjs');
    let cleanup: () => Promise<void>;
    const { board, file, grant, run, mcp } = await toolFixture({
      after: (fn: typeof cleanup) => {
        cleanup = fn;
      },
    });
    try {
      const vault = dirname(file);
      const initial = source
        .replace('No history yet', 'Publish ^publish')
        .replace('## Doing\n', '## Shipped\n\n**Complete**\n- [x] Earlier ^older')
        .replace(
          '%% kanban-starlane:settings',
          '%% kanban-starlane:relations\n```\n{\n"k3f9a2":[{"type":"blocks","card":"publish"}]\n}\n```\n%%\n\n%% kanban-starlane:settings'
        )
        .replace(
          '"board"}',
          `"board","show-checkboxes":true,"quick-actions":["archive"],"separate-archive":true,"card-history":${record}}`
        );
      await writeFile(file, initial);
      await writeFile(join(vault, 'Desktop.md'), initial);
      await grant({ actor, profile: 'autonomous' });
      const cli = (request: object) => run('cli', '', [JSON.stringify({ board, ...request })]);
      const agent = (name: string, args: object) => {
        const result = mcp('tools/call', { name, arguments: { board, ...args } });
        expect(result.isError).not.toBe(true);
        return JSON.parse(result.content[0].text);
      };
      const archive = { blockId, revision: cli({ action: 'list' }).revision, operationId: 'store' };
      const stored = cli({ action: 'archive', ...archive });
      expect(stored.outcome).toBe('applied');
      const archived = await readDisk(file, 'utf8');
      if (record) {
        expect(agent('archive', archive)).toEqual({
          changed: false,
          outcome: 'replayed',
          revision: stored.revision,
        });
        expect(await readDisk(file, 'utf8')).toBe(archived);
      }
      await writeFile(join(vault, 'Archived.md'), archived);
      const restore = {
        blockId,
        revision: stored.revision,
        operationId: 'return',
        destination: 'Shipped',
      };
      const result = agent('restore', restore);
      expect(result.outcome).toBe('applied');
      const restored = await readDisk(file, 'utf8');
      if (record) {
        expect(cli({ action: 'restore', ...restore })).toEqual({
          changed: false,
          outcome: 'replayed',
          revision: result.revision,
        });
        expect(await readDisk(file, 'utf8')).toBe(restored);
      }
      const [storedEvent, returnedEvent] = history(restored).slice(2);
      if (record) {
        expect(storedEvent).toEqual({
          at: expect.any(String),
          type: 'archived',
          lane: 'Todo',
          actor,
          operationId: 'store',
        });
        expect(returnedEvent).toEqual({
          at: expect.any(String),
          type: 'restored',
          lane: 'Shipped',
          actor,
          operationId: 'return',
        });
      }
      const events = record
        ? ',' + [storedEvent, returnedEvent].map((e) => JSON.stringify(e)).join(',')
        : '';
      expect(restored).toBe(
        initial
          .replace(row + '\n', '')
          .replace('**Complete**\n', '**Complete**\n' + row + '\n')
          .replace('"type":"edited"}]', `"type":"edited"}${events}]`)
      );

      await browser.reloadObsidian({ vault });
      // The fresh offline vault opens the invitation after layout restoration.
      await browser.$('button=Skip tour').waitForDisplayed();
      await resetWorkspace();
      await openBoard('Archived.md');
      await expectEventually(() => cardTitles(0), ['Publish']);
      await (await card(0, 'Publish')).$('[data-chip="blocked"]').waitForDisplayed();
      await resetWorkspace();
      expect(await readFile('Archived.md')).toBe(archived);
      await openBoard(board);
      await expectEventually(() => cardTitles(1), ['Write report', 'Earlier']);
      const item = await card(1, 'Write report');
      expect(await item.$('input[type=checkbox]').isSelected()).toBe(false);
      await (await card(0, 'Publish')).$('[data-chip="blocked"]').waitForDisplayed();
      if (record) {
        await item.$(cls('item-postfix-button')).click();
        await browser.$('.menu-item-title=History').click();
        await expectEventually(
          async () =>
            (await browser.$$(cls('card-history-text')).map((el) => el.getText())).slice(0, 2),
          [
            'Restored from archive to list «Shipped» · ' + actor,
            'Archived from list «Todo» · ' + actor,
          ]
        );
      }
      await resetWorkspace();
      expect(await readFile(board)).toBe(restored);

      await openBoard('Desktop.md');
      const original = await card(0, 'Write report');
      await original.moveTo();
      await original.$('[data-action="archive"]').click();
      const saved = await waitForFile('Desktop.md', (md) =>
        md.includes('Old card ^m1x2c3\n' + row)
      );
      const local = history(saved).at(-1);
      if (record) expect(local).toEqual({ at: expect.any(String), type: 'archived', lane: 'Todo' });
      expect(saved).toBe(
        record ? archived.replace(JSON.stringify(storedEvent), JSON.stringify(local)) : archived
      );
    } finally {
      await cleanup();
    }
  });
}
