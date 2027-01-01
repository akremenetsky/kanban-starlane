import { browser, expect } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';
import { obsidianPage } from 'wdio-obsidian-service';

import { waitForStarlane } from '../freshVault';
import {
  card,
  cls,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

const from = 'Boards/Release.md';
const to = 'Boards/Development.md';
const links = 'Starlane/Card links.md';

function board(title: string, id = true) {
  return (
    '---\n\nkanban-starlane: board\n\n---\n\n## Todo\n\n- [ ] ' +
    title +
    (id ? ' ^shared' : '') +
    '\n\n\n\n'
  );
}

beforeEach(async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
});

async function setup(id = true) {
  await browser.executeObsidian(
    async ({ app }, from, to, a, b) => {
      await app.vault.create(from, a);
      await app.vault.create(to, b);
    },
    from,
    to,
    board('Publish', id),
    board('Build', id)
  );
  await browser.waitUntil(() =>
    browser.executeObsidian(
      ({ app }, file) =>
        !!app.metadataCache.getFileCache(app.vault.getFileByPath(file))?.frontmatter?.[
          'kanban-starlane'
        ],
      to
    )
  );
  await openBoard(from);
}

async function pick(placeholder: string, text: string) {
  const input = browser.$(`.prompt-input[placeholder="${placeholder}"]`);
  await input.waitForDisplayed();
  await input.setValue(text);
  await expectEventually(
    async () => (await browser.$('.suggestion-item.is-selected').getText()).split('\n')[0],
    text
  );
  await browser.keys('Enter');
}

async function chooseBoard() {
  await (await card(0, 'Publish')).click({ button: 'right' });
  const parent = browser.$('.menu-item-title=Add relation');
  await parent.waitForDisplayed();
  await parent.waitForStable();
  const blocked = browser.$('.menu-item-title=Blocked by');
  // Another window can steal hover while the submenu opens. Only hover again, never retry a command.
  await browser.waitUntil(async () => {
    await parent.moveTo();
    return blocked.isDisplayed();
  });
  await blocked.waitForStable();
  await blocked.click();
  await pick('Choose a card', 'Choose another board');
  await pick('Choose a board', 'Boards/Development');
}

async function verifyLinks(blocker?: string, blockerId = 'shared', blockedId = 'shared') {
  const md = await waitForFile(links, (text) =>
    blocker ? text.includes(blocker) : !text.includes('blocks')
  );
  const json = md.split('```kanban-starlane-card-links\n')[1].split('\n```')[0];
  const relations = blocker
    ? [
        {
          from: { board: blocker, id: blockerId },
          to: { board: from, id: blockedId },
          type: 'blocks',
        },
      ]
    : [];
  expect(JSON.parse(json)).toEqual({ version: 1, relations, memberships: [] });
}

// The original tab stays mounted when the connected card opens in a new tab.
async function visibleCard(title: string) {
  return browser
    .$$(cls('item'))
    .find(
      async (el) =>
        (await el.isDisplayed()) && (await el.$(cls('item-title')).getText()).trim() === title
    );
}

const chip = async (title: string, id = 'relations') =>
  (await visibleCard(title)).$(`[data-chip="${id}"]`);

async function openRelation(title: string, expected: string) {
  await expectEventually(async () => (await chip(title)).isDisplayed(), true);
  await (await chip(title)).click();
  const row = browser.$(cls('relation-card'));
  await row.waitForDisplayed();
  await expectEventually(() => row.getText(), expected);
}

it('updates an open card after its blocker changes and its board is renamed', async () => {
  await setup(false);
  await chooseBoard();
  await pick('Choose a card', 'Build');
  await expectEventually(async () => (await chip('Publish', 'blocked')).isExisting(), true);
  const publish = await waitForFile(from, (text) => text.includes('Publish ^'));
  const build = await waitForFile(to, (text) => text.includes('Build ^'));
  const publishId = /Publish \^(\w+)/.exec(publish)[1];
  const buildId = /Build \^(\w+)/.exec(build)[1];
  await verifyLinks(to, buildId, publishId);
  await browser.executeObsidian(
    ({ app }, path, text) => app.vault.modify(app.vault.getFileByPath(path), text),
    to,
    build.replace('[ ] Build', '[x] Build')
  );
  await expectEventually(async () => (await chip('Publish', 'blocked')).isExisting(), false);
  await expectEventually(async () => (await chip('Publish')).getText(), '1');
  const renamed = 'Boards/Engineering.md';
  await browser.executeObsidian(
    ({ app }, path, next) => app.fileManager.renameFile(app.vault.getFileByPath(path), next),
    to,
    renamed
  );
  await verifyLinks(renamed, buildId, publishId);
  await openRelation('Publish', 'Boards/Engineering · Build');
  await browser.$(cls('relation-remove')).click();
  await verifyLinks();
  await expectEventually(async () => (await chip('Publish')).isExisting(), false);
  expect(await readFile(from)).toBe(publish);
});

it('shows both ends of a cross-board blocker even with identical block IDs', async () => {
  await setup();
  await chooseBoard();
  await pick('Choose a card', 'Build');
  await expectEventually(async () => (await chip('Publish', 'blocked')).isExisting(), true);
  await verifyLinks(to);
  expect(await readFile(from)).toBe(board('Publish'));
  expect(await readFile(to)).toBe(board('Build'));
  await resetWorkspace();
  await browser.reloadObsidian({ plugins: ['kanban-starlane'] });
  await waitForStarlane();
  await browser.$('button=Skip tour').waitForDisplayed();
  // Restart also restores the welcome dialog in the disposable profile.
  await resetWorkspace();
  await openBoard(from);
  await expectEventually(async () => (await chip('Publish', 'blocked')).isExisting(), true);
  await openRelation('Publish', 'Boards/Development · Build');
  await browser.$(cls('relation-card')).click();
  await expectEventually(
    () => browser.executeObsidian(({ app }) => app.workspace.getActiveFile()?.path),
    to
  );
  await expectEventually(
    async () => (await (await visibleCard('Build')).getAttribute('class')).includes('item-flash'),
    true
  );
  await openRelation('Build', 'Boards/Release · Publish');
  await browser.$(cls('relation-remove')).click();
  await expectEventually(async () => (await chip('Build')).isExisting(), false);
  await verifyLinks();
  await resetWorkspace();
  await openBoard(from);
  await expectEventually(async () => (await chip('Publish')).isExisting(), false);
  expect(await (await chip('Publish', 'blocked')).isExisting()).toBe(false);
});

it('releases the remote board on cancellation without writing either board', async () => {
  const retained = () =>
    browser.executeObsidian(({ app }, path) => {
      const plugin = app.plugins.plugins['kanban-starlane'] as KanbanPlugin;
      return !!plugin.getStateManager(app.vault.getFileByPath(path))?.backgroundUsers;
    }, to);
  await setup(false);
  await chooseBoard();
  await browser.$('.prompt-input[placeholder="Choose a card"]').waitForDisplayed();
  expect(await retained()).toBe(true);
  await browser.keys('Escape');
  await browser.$('.prompt-input').waitForExist({ reverse: true });
  await expectEventually(retained, false);
  await resetWorkspace();
  expect(await readFile(from)).toBe(board('Publish', false));
  expect(await readFile(to)).toBe(board('Build', false));
  expect(
    await browser.executeObsidian(({ app }, path) => app.vault.adapter.exists(path), links)
  ).toBe(false);
});

it('leaves both anonymous cards alone when the shared note is occupied', async () => {
  await setup(false);
  await browser.executeObsidian(async ({ app }, path) => {
    if (!app.vault.getFolderByPath('Starlane')) await app.vault.createFolder('Starlane');
    await app.vault.create(path, 'Project notes');
  }, links);
  await chooseBoard();
  await pick('Choose a card', 'Build');
  await browser.$('.notice*=Cannot update card links').waitForDisplayed();
  await expectEventually(
    () =>
      browser.executeObsidian(({ app }, path) => {
        const plugin = app.plugins.plugins['kanban-starlane'] as KanbanPlugin;
        return !!plugin.getStateManager(app.vault.getFileByPath(path))?.backgroundUsers;
      }, to),
    false
  );
  expect(await readFile(links)).toBe('Project notes');
  expect(await readFile(from)).toBe(board('Publish', false));
  expect(await readFile(to)).toBe(board('Build', false));
});

it('warns on an ambiguous destination instead of attaching to the first duplicate ID', async () => {
  await setup();
  const duplicate = board('Build').replace('Build ^shared', 'Build ^shared\n- [ ] Copy ^shared');
  await browser.executeObsidian(
    async ({ app }, path, text) => {
      await app.vault.modify(app.vault.getFileByPath(path), text);
    },
    to,
    duplicate
  );
  await chooseBoard();
  await pick('Choose a card', 'Build');
  await browser.$('.notice*=Fix duplicate card IDs').waitForDisplayed();
  expect(await readFile(to)).toBe(duplicate);
  expect(
    await browser.executeObsidian(({ app }, path) => app.vault.adapter.exists(path), links)
  ).toBe(false);
});
