import { browser, expect } from '@wdio/globals';
import { readFileSync } from 'node:fs';
import { readFile as readDisk, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import {
  card,
  cls,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

const actor = 'Test secretary';
const operationId = 'finish-report';
const blockId = 'k3f9a2';
const initial = readFileSync('tests/fixtures/boards/card-history.md', 'utf8')
  .replace('No history yet', 'Follow up 🔁 every day ^repeat')
  .replace('## Doing\n', '## Done\n\n**Complete**')
  .replace(
    '%% kanban-starlane:settings',
    '%% kanban-starlane:relations\n```\n{\n"k3f9a2":[{"type":"blocks","card":"repeat"}]\n}\n```\n%%\n\n%% kanban-starlane:settings'
  )
  .replace(
    '"board"}',
    '"board","show-checkboxes":true,"completion-destination":"Done","time-format":"HH:mm:ss"}'
  );

// Compare every byte, including the archive, dependency and earlier events.
function verifyCompletion(saved: string, offline: boolean) {
  const events = JSON.parse(saved.split('%% kanban-starlane:history\n```\n')[1].split('\n```')[0])[
    blockId
  ];
  const at = events[2].at;
  expect(Number.isFinite(Date.parse(at))).toBe(true);
  const move = { at, type: 'moved', from: 'Todo', to: 'Done', ...(offline && { actor }) };
  const check = { at, type: 'checked', mark: 'x', ...(offline && { actor, operationId }) };
  expect(saved).toBe(
    initial
      .replace('- [ ] Write report ^k3f9a2\n', '')
      .replace('**Complete**\n', '**Complete**\n- [x] Write report ^k3f9a2\n')
      .replace(
        '"type":"edited"}]',
        `"type":"edited"},${JSON.stringify(move)},${JSON.stringify(check)}]`
      )
  );
  return at;
}

async function verifyDesktop(path: string, saved: string, offline: boolean) {
  const at = verifyCompletion(saved, offline);
  await openBoard(path);
  const item = await card(1, 'Write report');
  expect(await item.$('input[type=checkbox]').isSelected()).toBe(true);
  expect(await item.$('[data-chip="relations"]').getText()).toBe('1');
  await item.$(cls('item-postfix-button')).click();
  await browser.$('.menu-item-title=History').click();
  const suffix = offline ? ' · ' + actor : '';
  const time = await browser.executeObsidian(
    ({ obsidian }, at) => obsidian.moment(at).format('YYYY-MM-DD HH:mm:ss'),
    at
  );
  await expectEventually(
    async () => (await browser.$$(cls('card-history-text')).map((el) => el.getText())).slice(0, 2),
    ['Marked as done' + suffix, 'Moved: «Todo» → «Done»' + suffix]
  );
  expect(
    (await browser.$$(cls('card-history-time')).map((el) => el.getText())).slice(0, 2)
  ).toEqual([time, time]);
  await resetWorkspace();
  expect(await readFile(path)).toBe(saved);
}

it('reopens an offline completion and MCP retry with the same links and history as a desktop completion', async () => {
  let cleanup: () => Promise<void>;
  const { toolFixture } = await import('../../core/toolFixture.mjs');
  const { board, file, grant, run, mcp } = await toolFixture({
    after: (fn: typeof cleanup) => {
      cleanup = fn;
    },
  });
  try {
    const vault = dirname(file);
    const links = '[[Board#^k3f9a2|Offline]] and [[Desktop#^k3f9a2|Desktop]]';
    await writeFile(file, initial);
    await writeFile(join(vault, 'Desktop.md'), initial);
    await writeFile(join(vault, 'Links.md'), links);
    await grant({ actor, profile: 'autonomous' });
    const cli = (request: object) => run('cli', '', [JSON.stringify({ board, ...request })]);
    const { revision } = cli({ action: 'list' });
    const args = { board, blockId, revision, operationId };
    const applied = cli({ action: 'complete', ...args });
    expect(applied.outcome).toBe('applied');
    const saved = await readDisk(file, 'utf8');
    const replay = mcp('tools/call', { name: 'complete', arguments: args });
    expect(JSON.parse(replay.content[0].text)).toEqual({
      changed: false,
      revision: applied.revision,
      outcome: 'replayed',
    });
    expect(await readDisk(file, 'utf8')).toBe(saved);
    expect(() =>
      cli({
        action: 'complete',
        blockId: 'repeat',
        revision: applied.revision,
        operationId: 'repeat-1',
      })
    ).toThrow('Requires host integration');
    expect(await readDisk(file, 'utf8')).toBe(saved);

    // This vault was never open in Obsidian while the independent processes wrote to it.
    await browser.reloadObsidian({ vault });
    // The fresh offline vault opens the invitation after layout restoration.
    await browser.$('button=Skip tour').waitForDisplayed();
    await resetWorkspace();
    await verifyDesktop(board, saved, true);
    await openBoard('Desktop.md');
    await (await card(0, 'Write report')).$('input[type=checkbox]').click();
    const desktop = await waitForFile('Desktop.md', (md) => md.includes('[x] Write report'));
    await resetWorkspace();
    await verifyDesktop('Desktop.md', desktop, false);
    expect(await readFile('Links.md')).toBe(links);
    await expectEventually(
      () =>
        browser.executeObsidian(({ app, obsidian }) => {
          const cache = app.metadataCache;
          const links = cache.getFileCache(app.vault.getFileByPath('Links.md'))?.links ?? [];
          return links.map(({ link }) => {
            const { path, subpath } = obsidian.parseLinktext(link);
            const file = cache.getFirstLinkpathDest(path, 'Links.md');
            const data = file && cache.getFileCache(file);
            return data && obsidian.resolveSubpath(data, subpath)?.type === 'block'
              ? file.path
              : '';
          });
        }),
      [board, 'Desktop.md']
    );
    expect(await readFile(board)).toBe(saved);
  } finally {
    await cleanup();
  }
});
