import { browser, expect } from '@wdio/globals';
import { copyFileSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';
import { obsidianPage } from 'wdio-obsidian-service';

import { waitForStarlane } from '../freshVault';
import {
  card,
  cardTitles,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

const id = 'kanban-starlane';

/** Replace only the release artifacts inside the disposable WebdriverIO vault. */
async function install(build: string) {
  const target = join(obsidianPage.getVaultPath(), '.obsidian', 'plugins', id);
  expect(JSON.parse(readFileSync(join(build, 'manifest.json'), 'utf8')).id).toBe(id);
  await obsidianPage.disablePlugin(id);
  for (const name of ['main.js', 'manifest.json', 'styles.css']) {
    // The launcher hard-links artifacts to dist. Replace the link without modifying the build.
    const path = join(target, name);
    copyFileSync(join(build, name), path + '.upgrade');
    renameSync(path + '.upgrade', path);
  }
  await obsidianPage.enablePlugin(id);
}

it('upgrades a 0.4.0 board and global settings using only the three release artifacts', async () => {
  const previous = process.env.E2E_PREVIOUS_DIST;
  if (!previous) throw Error('Set E2E_PREVIOUS_DIST to a local build of tag 0.4.0');
  await resetWorkspace();
  await install(previous);
  const file = 'Boards/Basic.md';
  const settings = await browser.executeObsidian(async ({ app }, id) => {
    const old = app.plugins.plugins[id] as KanbanPlugin;
    if (!old || old.planning) throw Error('Expected a pre-planning plugin');
    await old.updateSettings({ ...old.settings, 'lane-width': 321 });
    return app.vault.configDir + '/plugins/' + id + '/data.json';
  }, id);
  await openBoard(file);
  await (await card(0, 'First card')).$('input[type=checkbox]').click();
  const saved = await waitForFile(
    file,
    (md) => md.includes('[x] First card ^') && md.includes('"type":"checked"')
  );
  await resetWorkspace();
  const original = await readFile(settings);
  expect(JSON.parse(original)['lane-width']).toBe(321);
  await install('dist');
  await waitForStarlane();
  await openBoard(file);
  await expectEventually(() => cardTitles(0), ['First card', 'Second card #tag']);
  expect(await readFile(file)).toBe(saved);
  expect(JSON.parse(await readFile(settings))['lane-width']).toBe(321);
  await (await card(0, 'First card')).$('input[type=checkbox]').click();
  const edited = await waitForFile(
    file,
    (md) => md.includes('[ ] First card ^') && md.includes('"type":"unchecked"')
  );
  expect(edited.match(/"type":"checked"/g)).toHaveLength(1);
  expect(edited).toContain(saved.match(/First card \^[a-z0-9]+/)[0]);
});
