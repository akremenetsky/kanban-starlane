import { browser, expect } from '@wdio/globals';
import { copyFileSync, readFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  cleanInstall,
  files,
  releaseFiles,
  reloadWindow,
  tap,
  waitForStarlane,
} from '../freshVault';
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

const id = 'kanban-starlane';

/** Replace only the release artifacts inside the disposable WebdriverIO vault. */
async function install(build: string) {
  const target = join(obsidianPage.getVaultPath(), '.obsidian', 'plugins', id);
  expect(JSON.parse(readFileSync(join(build, 'manifest.json'), 'utf8')).id).toBe(id);
  for (const name of releaseFiles) {
    // The launcher hard-links artifacts to dist. Replace the link without modifying the build.
    const path = join(target, name);
    copyFileSync(join(build, name), path + '.upgrade');
    renameSync(path + '.upgrade', path);
  }
  await obsidianPage.enablePlugin(id);
}

function previousBuild() {
  const previous = process.env.E2E_PREVIOUS_DIST;
  if (!previous) throw Error('Set E2E_PREVIOUS_DIST to a local build of tag 0.4.0');
  expect(JSON.parse(readFileSync(join(previous, 'manifest.json'), 'utf8')).version).toBe('0.4.0');
  return previous;
}

async function verifyUpgrade(mobile: boolean) {
  const previous = previousBuild();
  // Boot the old version first. Current defaults must not seed the upgrade.
  await cleanInstall('tests/e2e/vaults/basic', mobile);
  await install(previous);
  const file = 'Boards/Basic.md';
  const settings = await browser.executeObsidian(async ({ app }, id) => {
    const old = app.plugins.plugins[id] as KanbanPlugin;
    if (!old || old.planning) throw Error('Expected a pre-planning plugin');
    await old.updateSettings({ ...old.settings, 'lane-width': 321 });
    return app.vault.configDir + '/plugins/' + id + '/data.json';
  }, id);
  await openBoard(file);
  const checkbox = async () => (await card(0, 'First card')).$('input[type=checkbox]');
  await (await checkbox()).click();
  const saved = await waitForFile(
    file,
    (md) => md.includes('[x] First card ^') && md.includes('"type":"checked"')
  );
  await resetWorkspace();
  const original = await readFile(settings);
  expect(JSON.parse(original)['lane-width']).toBe(321);
  await obsidianPage.disablePlugin(id);
  await install('dist');
  await waitForStarlane();
  const news = browser.$(cls('planning-news'));
  await news.waitForDisplayed();
  await news.waitForStable();
  expect(await news.$(cls('landscape')).isDisplayed()).toBe(true);
  expect(await news.getText()).toContain('AI secretary');
  if (mobile) await tap(await news.$('button=Dismiss'));
  else {
    await news.$('button=Open planning').click();
    await browser.$(cls('planning-start')).waitForDisplayed();
    await resetWorkspace();
  }
  await news.waitForExist({ reverse: true });
  expect(
    await browser.executeObsidian(({ app }) => app.vault.adapter.exists('Starlane/Planning.md'))
  ).toBe(false);
  expect(
    await browser.$('.side-dock-ribbon-action[aria-label*="Open planning"] svg').isExisting()
  ).toBe(true);
  await openBoard(file);
  await expectEventually(() => cardTitles(0), ['First card', 'Second card #tag']);
  expect(await readFile(file)).toBe(saved);
  expect(JSON.parse(await readFile(settings))['lane-width']).toBe(321);
  if (mobile) await tap(await checkbox());
  else await (await checkbox()).click();
  const edited = await waitForFile(
    file,
    (md) => md.includes('[ ] First card ^') && md.includes('"type":"unchecked"')
  );
  expect(edited.match(/"type":"checked"/g)).toHaveLength(1);
  expect(edited.match(/"type":"unchecked"/g)).toHaveLength(1);
  expect(edited).toContain(saved.match(/\{[^{}]*"type":"checked"[^{}]*\}/)[0]);
  expect(edited).toContain(saved.match(/First card \^[a-z0-9]+/)[0]);
  await resetWorkspace();
  await browser.reloadObsidian({ plugins: [id] });
  await waitForStarlane();
  await openBoard(file);
  await expectEventually(() => browser.$(cls('lane-wrapper')).getSize('width'), 321);
  expect(await (await checkbox()).isSelected()).toBe(false);
  expect(await browser.executeObsidian(({ obsidian }) => obsidian.Platform.isMobile)).toBe(mobile);
  expect(await readFile(file)).toBe(edited);
  expect(JSON.parse(await readFile(settings))['lane-width']).toBe(321);
  expect(await browser.$('.modal-container').isExisting()).toBe(false);
}

it('upgrades a 0.4.0 board and global settings using only the three release artifacts', () =>
  verifyUpgrade(false));

it('retains settings and accepts touch after the upgrade in desktop mobile emulation', () =>
  verifyUpgrade(true));

it('opens the secretary from the Russian announcement without creating notes', async () => {
  await cleanInstall('tests/e2e/vaults/empty');
  await browser.execute(() => localStorage.setItem('language', 'ru'));
  await reloadWindow();
  await install(previousBuild());
  await browser.executeObsidian(async ({ app }) => {
    const old = app.plugins.plugins['kanban-starlane'] as KanbanPlugin;
    await old.updateSettings({ ...old.settings, 'lane-width': 321 });
  });
  await obsidianPage.disablePlugin(id);
  await install('dist');
  const news = browser.$(cls('planning-news'));
  await news.waitForDisplayed();
  await news.waitForStable();
  expect(await news.getText()).toContain('Цели и фокус недели');
  await news.$('button=Настроить секретаря').click();
  const wizard = browser.$(cls('secretary'));
  await wizard.waitForDisplayed();
  await wizard.waitForStable();
  expect(await wizard.getText()).toContain('Помощник меняет задачи');
  await wizard.$('select:has(option[value="advisor"])').selectByAttribute('value', 'advisor');
  expect(await wizard.getText()).toContain('Советник запрашивает подтверждение');
  await wizard.$(cls('secretary-readonly') + ' .checkbox-container').click();
  expect(await wizard.getText()).toContain('Только чтение');
  await wizard.$(cls('secretary-separate') + ' .checkbox-container').click();
  await wizard.$('button.mod-cta').click();
  await wizard.$('button.mod-cta').click();
  const summary = await wizard.$(cls('secretary-summary')).getText();
  expect(summary).toContain('starlane-bot');
  expect(summary).toContain('По понедельникам');
  expect(summary).toContain('Только чтение');
  expect(await files()).toEqual([]);
});
