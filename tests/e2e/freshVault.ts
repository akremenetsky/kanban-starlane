import { browser, expect } from '@wdio/globals';
import { readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';
import { obsidianPage } from 'wdio-obsidian-service';

import { cls, expectEventually, lane, laneTitles, waitForFile } from './helpers';

export const files = () =>
  browser.executeObsidian(({ app }) =>
    app.vault
      .getFiles()
      .map((f) => f.path)
      .sort()
  );

export async function reloadWindow() {
  await browser.refresh();
  await browser.waitUntil(
    () => browser.execute(() => typeof Reflect.get(window, 'wdioObsidianService') === 'function'),
    { timeout: 15000 }
  );
  await browser.executeObsidian(
    ({ app }) => new Promise<void>((resolve) => app.workspace.onLayoutReady(() => resolve()))
  );
}

export const releaseFiles = ['main.js', 'manifest.json', 'styles.css'];

/** Start with a disposable vault before Starlane has written any settings. */
export async function cleanInstall(vault: string, mobile = false) {
  await browser.reloadObsidian({ vault, plugins: [] });
  const plugin = join(obsidianPage.getVaultPath(), '.obsidian', 'plugins', 'kanban-starlane');
  // The launcher adds this development marker to each local plugin in its temporary vault.
  rmSync(join(plugin, '.hotreload'), { force: true });
  expect(readdirSync(plugin).sort()).toEqual(releaseFiles);
  if (mobile) {
    // Enable Obsidian's desktop mobile UI before loading the plugin for the first time.
    await browser.execute(() => localStorage.setItem('EmulateMobile', '1'));
    await reloadWindow();
  }
  expect(await browser.executeObsidian(({ obsidian }) => obsidian.Platform.isMobile)).toBe(mobile);
}

/** Use a new vault and profile, including fresh plugin settings, for each first run. */
export async function freshVault(locale: 'en' | 'ru', mobile = false) {
  await cleanInstall('tests/e2e/vaults/empty', mobile);
  if (locale === 'ru') {
    await browser.execute(() => localStorage.setItem('language', 'ru'));
    await reloadWindow();
  }
  expect(await files()).toEqual([]);
  await obsidianPage.enablePlugin('kanban-starlane');
  // Obsidian debounces the enabled-plugin list independently of plugin settings.
  await waitForFile('.obsidian/community-plugins.json', (md) => md.includes('kanban-starlane'));
  const invitation = browser.$('.modal-content');
  await invitation.waitForDisplayed();
  await invitation.waitForStable();
  expect(await invitation.$(cls('landscape')).getAttribute('aria-hidden')).toBe('true');
  expect(await invitation.getText()).toContain(
    locale === 'ru' ? 'Добро пожаловать в Starlane' : 'Welcome to Starlane'
  );
  return invitation;
}

export async function skipTour(locale: 'en' | 'ru') {
  const invitation = await freshVault(locale);
  await invitation.$(locale === 'ru' ? 'button=Пропустить' : 'button=Skip tour').click();
  await invitation.waitForExist({ reverse: true });
  expect(await files()).toEqual([]);
}

export async function waitForStarlane() {
  await browser.waitUntil(
    () =>
      browser.executeObsidian(
        ({ app }) => !!(app.plugins.plugins['kanban-starlane'] as KanbanPlugin)?.planning
      ),
    { timeout: 10000, timeoutMsg: 'Starlane did not finish loading' }
  );
  // Restoring a workspace can finish after plugin registration and open startup dialogs.
  await browser.executeObsidian(
    ({ app }) => new Promise<void>((resolve) => app.workspace.onLayoutReady(() => resolve()))
  );
}

export async function tap(target: WebdriverIO.Element) {
  await target.waitForDisplayed();
  await target.waitForStable();
  await browser
    .action('pointer', { parameters: { pointerType: 'touch' } })
    .move({ origin: target })
    .down()
    .up()
    .perform();
}

export async function createBoard(title: string, task: string, mobile = false) {
  await waitForStarlane();
  await browser.executeObsidianCommand('kanban-starlane:create-new-kanban-board');
  const input = browser.$(cls('lane-input-wrapper') + ' > ' + cls('lane-input') + ' .cm-content');
  await input.waitForDisplayed();
  await input.waitForStable();
  const path = await browser.executeObsidian(({ app }) => app.workspace.getActiveFile().path);
  await input.click();
  await browser.keys(title);
  // Enter inserts a newline in mobile editors.
  if (mobile) await tap(await browser.$(cls('lane-action-add')));
  else await browser.keys('Enter');
  await expectEventually(laneTitles, [title]);
  if (mobile) await tap(await browser.$(cls('lane-action-cancel')));
  else await browser.keys('Escape');
  const addCard = await lane(0).$(cls('new-item-button'));
  if (mobile) await tap(addCard);
  else await addCard.click();
  const editor = browser.$(cls('item-input') + ' .cm-content');
  await editor.waitForDisplayed();
  await editor.click();
  await browser.keys(task);
  if (mobile) await tap(await lane(0).$(cls('item-submit-button')));
  else await browser.keys('Enter');
  await waitForFile(path, (md) => md.includes('- [ ] ' + task));
  if (!mobile) await browser.keys('Escape');
  return path;
}
