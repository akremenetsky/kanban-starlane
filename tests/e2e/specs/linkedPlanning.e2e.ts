import { browser, expect } from '@wdio/globals';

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

it('distinguishes inherited and direct goals across linked lanes and a board transfer', async () => {
  await resetWorkspace();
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
