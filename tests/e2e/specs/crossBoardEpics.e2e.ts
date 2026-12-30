import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  card,
  cls,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  visible,
  waitForFile,
} from '../helpers';

const PLAN = 'Boards/Launch.md';
const TEAM = 'Boards/Engineering.md';
const LINKS = 'Starlane/Card links.md';

async function createBoards(withMemberId: boolean) {
  const header = '---\n\nkanban-starlane: board\n\n---\n\n## Todo\n\n';
  const plan =
    header +
    '- [ ] Release ^launch\n- [x] Design #size/S ^shared\n\n\n\n' +
    '\n\n%% kanban-starlane:epics\n```\n{\n"launch":{"color":"green","cards":["shared"]}\n}\n```\n%%' +
    '\n\n%% kanban-starlane:settings\n```\n{"kanban-starlane":"board","size-weights":{"M":8}}\n```\n%%';
  const team = header + '- [ ] Build #size/M' + (withMemberId ? ' ^shared' : '') + '\n\n\n\n';
  await browser.executeObsidian(
    async ({ app }, first, second) => {
      await app.vault.create(first.path, first.md);
      await app.vault.create(second.path, second.md);
    },
    { path: PLAN, md: plan },
    { path: TEAM, md: team }
  );
  await browser.waitUntil(() =>
    browser.executeObsidian(
      ({ app }, paths) =>
        paths.every(
          (path) =>
            !!app.metadataCache.getFileCache(app.vault.getFileByPath(path))?.frontmatter?.[
              'kanban-starlane'
            ]
        ),
      [PLAN, TEAM]
    )
  );
}

async function checkMembership(memberId?: string) {
  await expectEventually(
    async () => {
      const md = await readFile(LINKS);
      return JSON.parse(md.slice(md.indexOf('{'), md.lastIndexOf('}') + 1)).memberships;
    },
    memberId
      ? [
          {
            epic: { board: PLAN, id: 'launch' },
            member: { board: TEAM, id: memberId },
          },
        ]
      : []
  );
}

async function choose(placeholder: string, text: string) {
  const input = browser.$(`.prompt-input[placeholder="${placeholder}"]`);
  await input.waitForDisplayed();
  await input.setValue(text);
  await expectEventually(
    async () => (await browser.$('.suggestion-item.is-selected').getText()).includes(text),
    true
  );
  await browser.keys('Enter');
}

async function epicMenu(title: string, command: string) {
  await (await card(0, title)).click({ button: 'right' });
  for (const label of ['Epic', command]) {
    const entry = browser.$(`.menu-item-title=${label}`);
    await entry.waitForDisplayed();
    await entry.waitForStable();
    await entry.click();
  }
}

const chip = async (title: string, id: string) => (await card(0, title)).$(`[data-chip="${id}"]`);

async function progress(expected: string) {
  // Following the epic opens a new tab. The first lane can belong to the previous tab.
  const progress = await visible('[data-chip="epic-progress"]');
  await expectEventually(() => progress.getText(), expected);
  return progress;
}

describe('cross-board epics', function () {
  beforeEach(async function () {
    await resetWorkspace();
    await obsidianPage.resetVault();
  });

  it('joins from a board without epics and keeps same-ID members distinct on removal', async () => {
    await createBoards(true);
    await openBoard(TEAM);
    await epicMenu('Build', 'Add to epic');
    await choose('Choose an epic', 'Choose another board');
    await choose('Choose a board', 'Boards/Launch');
    await choose('Choose an epic', 'Release');
    await expectEventually(async () => (await chip('Build', 'epic')).getText(), 'Launch · Release');
    await checkMembership('shared');

    await (await chip('Build', 'epic')).click();
    const parent = browser.$(cls('epic-title'));
    await expectEventually(() => parent.getText(), 'Boards/Launch · Release');
    await parent.click();
    await expectEventually(
      () => browser.executeObsidian(({ app }) => app.workspace.getActiveFile()?.path),
      PLAN
    );
    await (await progress('1 / 2 · 2 / 10')).click();
    const members = browser.$(cls('epic-members'));
    await members.waitForDisplayed();
    const remote = await members
      .$$(cls('relation'))
      .find(async (row) => (await row.getText()).includes('Boards/Engineering · Build'));
    await remote.$(cls('relation-remove')).click();
    await progress('1 / 1 · 2 / 2');
    await checkMembership();
    await resetWorkspace();
    await openBoard(TEAM);
    await expectEventually(async () => (await chip('Build', 'epic')).isExisting(), false);
    expect(await readFile(PLAN)).toContain('"cards":["shared"]');
  });

  it('adds a remote card from the epic and follows its completion after reopening', async () => {
    await createBoards(false);
    await openBoard(PLAN);
    await epicMenu('Release', 'Add cards to epic');
    await choose('Choose a card', 'Choose another board');
    await choose('Choose a board', 'Boards/Engineering');
    await choose('Choose a card', 'Build');
    await progress('1 / 2 · 2 / 10');
    const team = await waitForFile(TEAM, (md) => /Build #size\/M \^\w+/.test(md));
    await checkMembership(team.match(/Build #size\/M \^(\w+)/)[1]);
    await resetWorkspace();
    await openBoard(TEAM);
    await expectEventually(async () => (await chip('Build', 'epic')).getText(), 'Launch · Release');
    const member = await card(0, 'Build');
    await member.moveTo();
    await member.$(`${cls('item-actions')} [data-action="done"]`).click();
    await waitForFile(TEAM, (md) => md.includes('[x] Build'));
    await (await chip('Build', 'epic')).click();
    const popover = browser.$(cls('epic'));
    // The epic's board sets M to 8. The member's own board uses the default of 3.
    await expectEventually(() => popover.$(cls('epic-summary')).getText(), '2 / 2 · 10 / 10');
    expect(await popover.$(`${cls('relations-add')}*=Move to another epic`).isExisting()).toBe(
      false
    );
    await popover.$(`${cls('relations-add')}*=Remove from epic`).click();
    await expectEventually(async () => (await chip('Build', 'epic')).isExisting(), false);
    await checkMembership();
    await resetWorkspace();
    await openBoard(PLAN);
    await progress('1 / 1 · 2 / 2');
  });
});
