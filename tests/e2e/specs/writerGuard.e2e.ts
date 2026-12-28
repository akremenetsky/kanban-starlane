import { browser, expect } from '@wdio/globals';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { card, openBoard, readFile, resetWorkspace, waitForFile } from '../helpers';

it('refuses a guarded external write while the board has a pending UI edit', async () => {
  await resetWorkspace();
  const board = 'Boards/Basic.md';
  const vault = await browser.executeObsidian(async ({ app }, board) => {
    const file = app.vault.getFileByPath(board);
    await app.vault.process(file, (md) =>
      md.replace('Second card #tag', 'Second card #tag ^agent2')
    );
    await app.vault.adapter.mkdir('.starlane-session');
    return (app.vault.adapter as any).getBasePath();
  }, board);
  await browser.refresh();
  await browser.waitUntil(
    () =>
      browser.execute(() =>
        Boolean((window as any).app?.plugins?.plugins['kanban-starlane']?._loaded)
      ),
    { timeout: 15000 }
  );
  await openBoard(board);
  const dir = await mkdtemp(join(tmpdir(), 'sl-grant-'));
  try {
    const config = join(dir, 'policy.json');
    await writeFile(
      config,
      JSON.stringify({
        vault,
        boards: [board],
        actor: 'test',
        profile: 'autonomous',
        guarded: true,
      })
    );
    const run = (request: object) =>
      spawnSync(
        process.execPath,
        ['packages/cli/dist/index.js', config, JSON.stringify({ board, ...request })],
        { encoding: 'utf8' }
      );
    const { revision } = JSON.parse(run({ action: 'list' }).stdout);
    const before = await readFile(board);
    // Hold the actual view's debounced save until the CLI has returned.
    await browser.executeObsidian(({ app }) => {
      const view = app.workspace.getLeavesOfType('kanban-starlane')[0].view as any;
      view.resumeSave = view.requestSave;
      view.requestSave = () => {};
    });
    await (await card(0, 'First card')).$('input[type=checkbox]').click();
    expect(
      await browser.executeObsidian(({ app }) => {
        const view = app.workspace.getLeavesOfType('kanban-starlane')[0].view as any;
        return view.getViewData().includes('[x] First card');
      })
    ).toBe(true);
    expect(await readFile(board)).toBe(before);
    const result = run({ action: 'complete', revision, blockId: 'agent2', operationId: 'late' });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('Starlane session');
    expect(await readFile(board)).toBe(before);
    await browser.executeObsidian(async ({ app }) => {
      const view = app.workspace.getLeavesOfType('kanban-starlane')[0].view as any;
      view.requestSave = view.resumeSave;
      await view.save();
    });
    const saved = await waitForFile(board, (md) => md.includes('[x] First card'));
    expect(saved).toContain('[ ] Second card #tag ^agent2');
    await resetWorkspace();
    await openBoard(board);
    expect(await (await card(0, 'First card')).$('input[type=checkbox]').isSelected()).toBe(true);
    expect(await readFile(board)).toBe(saved);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
