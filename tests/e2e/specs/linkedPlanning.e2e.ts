import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  card,
  cardTitles,
  cls,
  dragCard,
  dragCardUntil,
  expectEventually,
  lane,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

const owner = 'Boards/Work.md';
const linked = 'Boards/Linked.md';
const other = 'Boards/Basic.md';
const path = 'Focus/Planning.md';

beforeEach(async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
  const epicBlock =
    '%% kanban-starlane:epics\n```\n{\n"epic01":{"color":"green","cards":["member1"]}\n}\n```\n%%\n\n';
  await browser.executeObsidian(
    async ({ app }, owner, linked, epicBlock) => {
      await app.vault.process(app.vault.getFileByPath(owner), (md) =>
        md
          .replace('D2_A_0', 'Release ^epic01')
          .replace('D2_A_1', 'Draft ^member1')
          .replace('%% kanban-starlane:settings', epicBlock + '%% kanban-starlane:settings')
      );
      await app.vault.process(app.vault.getFileByPath(linked), (md) =>
        md.replace('D1_A_0', 'Local ^member1')
      );
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      await store.setup('Focus', true);
      const goals = ['Publish', 'Interview'].map((outcome, i) => ({
        id: 'g' + i,
        areaId: 'a',
        outcome,
        period: { start: store.today },
        status: 'active',
        metric: { kind: 'numeric', start: 0, target: 5, unit: 'teams' },
        measurements: [],
      }));
      await store.save({
        ...store.data,
        areas: [{ id: 'a', name: 'Product', color: '#4285de', icon: '✦' }],
        goals,
        links: [
          { goalId: 'g0', card: { board: owner, blockId: 'epic01' } },
          { goalId: 'g1', card: { board: linked, blockId: 'member1' } },
        ],
        weeks: [
          {
            start: store.start,
            outcomes: [{ result: 'Demo', cards: [{ board: owner, blockId: 'member1' }] }],
          },
        ],
      });
      await store.setup('Focus', false);
    },
    owner,
    linked,
    epicBlock
  );
});

it('distinguishes inherited and direct goals across linked lanes and a board transfer', async () => {
  await openBoard(linked);
  await expectEventually(() => cardTitles(0), ['Local', 'D1_A_1', 'Release', 'Draft']);
  async function inspectGoal(index: number, expected: string) {
    const member = await card(index, 'Draft');
    await member.$(cls('item-focus')).waitForDisplayed();
    await member.$('[data-chip="epic"]').click();
    const summary = browser.$(cls('epic-summary'));
    await summary.waitForDisplayed();
    expect(await summary.getText()).toBe(expected);
    await browser.keys('Escape');
    await summary.waitForExist({ reverse: true });
  }
  await inspectGoal(0, 'Goal from epic: Publish');
  await dragCardUntil(
    () => card(0, 'Draft'),
    async () => lane(1).$(cls('lane-items')),
    'above',
    async () => /## B\n\n- \[ \] Draft/.test(await readFile(owner))
  );
  await inspectGoal(1, 'Goal from epic: Publish');
  await browser.executeObsidian(async ({ app }, owner) => {
    const store = (app as any).plugins.plugins['kanban-starlane'].planning;
    await store.save({
      ...store.data,
      links: [...store.data.links, { goalId: 'g1', card: { board: owner, blockId: 'member1' } }],
    });
  }, owner);
  await inspectGoal(1, 'Card goal: Interview');
  await resetWorkspace();
  await openBoard(owner);
  await browser.executeObsidian(async ({ app }, other) => {
    app.workspace.leftSplit.collapse();
    await app.workspace.getLeaf('split').openFile(app.vault.getFileByPath(other));
  }, other);
  await expectEventually(() => cardTitles(3), ['First card', 'Second card #tag']);
  await dragCard(await card(1, 'Draft'), await card(3, 'First card'), 'above');
  await waitForFile(other, (md) => md.includes('Draft ^member1'));
  await waitForFile(owner, (md) => !md.includes('Draft ^member1'));
  await waitForFile(path, (md) => md.includes(other));
  const data = await browser.executeObsidian(
    ({ app }) => (app as any).plugins.plugins['kanban-starlane'].planning.data
  );
  expect(data.links).toEqual([
    { goalId: 'g0', card: { board: owner, blockId: 'epic01' } },
    { goalId: 'g1', card: { board: linked, blockId: 'member1' } },
    { goalId: 'g1', card: { board: other, blockId: 'member1' } },
  ]);
  expect(data.weeks[0].outcomes[0].cards).toEqual([{ board: other, blockId: 'member1' }]);
});

it('keeps weekly focus, filters and edits scoped to a blocked linked epic member', async () => {
  const relations =
    '%% kanban-starlane:relations\n```\n{"gate01":[{"type":"blocks","card":"member1"}]}\n```\n%%\n\n';
  const priority = {
    tagKey: '#urgent',
    color: '',
    backgroundColor: 'rgba(233, 49, 71, 1)',
    highlight: true,
  };
  await browser.executeObsidian(
    async ({ app }, owner, linked, relations, priority) => {
      await app.vault.process(app.vault.getFileByPath(owner), (md) =>
        md
          .replace('Draft ^member1', 'Draft #urgent @{2030-10-14} ^member1\n- [ ] Approval ^gate01')
          .replace('%% kanban-starlane:epics', relations + '%% kanban-starlane:epics')
          .replace(
            '"show-checkboxes":true',
            '"show-checkboxes":true,"tag-colors":' + JSON.stringify([priority])
          )
      );
      await app.vault.process(app.vault.getFileByPath(linked), (md) =>
        md
          .replace('D1_A_1', 'Plain ^plain1')
          .replace('"linked-lanes":', '"quick-actions":["focus"],"linked-lanes":')
      );
    },
    owner,
    linked,
    relations,
    priority
  );
  const original = await readFile(linked);
  await openBoard(linked);
  const title = 'Draft #urgent';
  const member = await card(0, title);
  const star = cls('item-title-wrapper') + ' ' + cls('item-focus');
  await member.$(star).waitForDisplayed();
  expect(await member.$(star).$('svg path[fill="currentColor"]').isExisting()).toBe(true);
  expect((await member.getCSSProperty('border-left-color')).parsed.hex).toBe('#e93147');
  expect((await member.getCSSProperty('border-bottom-color')).parsed.hex).toBe('#e5484d');
  for (const id of ['epic', 'blocked', 'date', 'relations']) {
    await expectEventually(
      async () => (await member.$(`[data-chip="${id}"]`).getCSSProperty('visibility')).value,
      'visible'
    );
  }
  const plain = await card(0, 'Plain');
  await plain.moveTo();
  await plain.$('[data-action="focus"]').click();
  await plain.$(star).waitForDisplayed();
  expect(await plain.$(cls('item-header') + ', ' + cls('item-footer')).isExisting()).toBe(false);

  const filter = browser.$('.view-action[aria-label="Filter"]');
  await filter.click();
  await browser.$('[aria-label="All goals"]').selectByVisibleText('Publish');
  await expectEventually(() => cardTitles(0), ['Release', title]);
  await browser.$('[aria-label="All goals"]').selectByVisibleText('All goals');
  await expectEventually(() => cardTitles(0), ['Local', 'Plain', 'Release', title, 'Approval']);
  await browser.$('[aria-label="All epics"]').selectByVisibleText('Release');
  await expectEventually(() => cardTitles(0), ['Release', title]);
  await browser.$(cls('filter-focus')).click();
  await expectEventually(() => cardTitles(0), [title]);
  await (await card(0, title)).$(star).click();
  await expectEventually(() => cardTitles(0), []);
  await filter.click();
  const draft = await card(0, title);
  await draft.moveTo();
  await draft.$('[data-action="focus"]').click();
  await draft.$(star).waitForDisplayed();
  expect(await (await card(0, 'Local')).$(star).isExisting()).toBe(false);
  expect(await draft.$(cls('item-input')).isExisting()).toBe(false);
  // The middle of the title can be the #urgent link, which opens Obsidian search.
  await draft.$(cls('item-postfix-button')).click();
  const edit = browser.$('.menu-item-title=Edit card');
  await edit.waitForDisplayed();
  await edit.waitForStable();
  await edit.click();
  const input = draft.$(cls('item-input') + ' .cm-content');
  await browser.waitUntil(() => input.isFocused());
  await browser.keys('Home');
  await browser.keys('New ');
  await browser.keys('Enter');
  await waitForFile(owner, (md) => md.includes('New Draft #urgent @{2030-10-14} ^member1'));
  expect(await readFile(linked)).toBe(original);
  const edited = 'New ' + title;
  await dragCardUntil(
    () => card(0, edited),
    async () => lane(1).$(cls('lane-items')),
    'above',
    async () => /## B\n\n- \[ \] New Draft/.test(await readFile(owner))
  );
  await (await card(1, edited)).$(star).waitForDisplayed();
});
