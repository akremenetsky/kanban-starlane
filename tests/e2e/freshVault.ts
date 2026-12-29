import { browser, expect } from '@wdio/globals';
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

/** Use a new vault and profile, including fresh plugin settings, for each first run. */
export async function freshVault(locale: 'en' | 'ru') {
  await browser.reloadObsidian({ vault: 'tests/e2e/vaults/empty', plugins: [] });
  if (locale === 'ru') {
    await browser.execute(() => localStorage.setItem('language', 'ru'));
    await reloadWindow();
  }
  expect(await files()).toEqual([]);
  expect(
    await browser.executeObsidian(({ app }) =>
      app.vault.adapter.exists(app.vault.configDir + '/plugins/kanban-starlane/data.json')
    )
  ).toBe(false);
  await obsidianPage.enablePlugin('kanban-starlane');
  // Obsidian debounces the enabled-plugin list independently of plugin settings.
  await waitForFile('.obsidian/community-plugins.json', (md) => md.includes('kanban-starlane'));
  const invitation = browser.$('.modal-content');
  await invitation.waitForDisplayed();
  await invitation.waitForStable();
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
}

export async function createBoard(title: string, task: string) {
  await waitForStarlane();
  await browser.executeObsidianCommand('kanban-starlane:create-new-kanban-board');
  const input = browser.$(cls('lane-input-wrapper') + ' > ' + cls('lane-input') + ' .cm-content');
  await input.waitForDisplayed();
  await input.waitForStable();
  const path = await browser.executeObsidian(({ app }) => app.workspace.getActiveFile().path);
  await input.click();
  await browser.keys(title);
  await browser.keys('Enter');
  await expectEventually(laneTitles, [title]);
  await browser.keys('Escape');
  await lane(0).$(cls('new-item-button')).click();
  const editor = browser.$(cls('item-input') + ' .cm-content');
  await editor.waitForDisplayed();
  await editor.click();
  await browser.keys(task);
  await browser.keys('Enter');
  await waitForFile(path, (md) => md.includes('- [ ] ' + task));
  await browser.keys('Escape');
  return path;
}
