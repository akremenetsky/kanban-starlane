/**
 * Linked lanes: Boards/Linked.md (D1) shows lanes A and B of Boards/Work.md (D2).
 */
import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  card,
  cardTitles,
  cls,
  dragCardUntil,
  expectEventually,
  lane,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

const D1 = 'Boards/Linked.md';
const D2 = 'Boards/Work.md';

/** The source can be replaced by a drag overlay after pointer-down. */
async function dragLinkedTo(target: () => Promise<WebdriverIO.Element>) {
  const source = await card(0, 'D2_A_0');
  await source.waitForStable();
  const pointer = () => browser.action('pointer', { id: 'linked-card' });
  const dragging = browser.$('.something-is-dragging');
  try {
    await pointer()
      .move({ origin: source })
      .down()
      .move({ origin: 'pointer', x: 0, y: 12, duration: 150 })
      .perform(true);
    // A missed drag must not count as a refused drop.
    await dragging.waitForExist();
    const destination = await target();
    await destination.waitForStable();
    await pointer()
      .move({
        origin: destination,
        y: Math.round((await destination.getSize('height')) / 4),
        duration: 400,
      })
      .pause(400)
      .up()
      .perform(true);
  } finally {
    await browser.releaseActions();
  }
  await dragging.waitForExist({ reverse: true });
}

/** Pick an option in the link modal (selectByAttribute does not fire `change` there). */
async function chooseOption(value: string) {
  return browser.execute(
    (sel, v) => {
      const select = Array.from(document.querySelectorAll<HTMLSelectElement>(`${sel} select`)).find(
        (s) => Array.from(s.options).some((o) => o.value === v) && s.options.length > 1
      );
      if (!select) return false;
      select.value = v;
      select.dispatchEvent(new Event('change'));
      return true;
    },
    cls('link-lanes-modal'),
    value
  );
}

describe('linked lanes', function () {
  beforeEach(async function () {
    await resetWorkspace();
    await obsidianPage.resetVault();
  });

  it('shows the cards of the linked board with its color', async function () {
    await openBoard(D1);

    await expectEventually(() => cardTitles(0), ['D1_A_0', 'D1_A_1', 'D2_A_0', 'D2_A_1']);
    const linked = await lane(0).$$(`${cls('item')}${cls('item-linked')}`);
    expect(linked.length).toBe(2);
    expect(await linked[0].getCSSProperty('border-bottom-color')).toMatchObject({
      parsed: { hex: '#e5484d' },
    });
  });

  it('writes changes of a linked card to its own board', async function () {
    await openBoard(D1);
    await expectEventually(async () => (await cardTitles(0)).length, 4);

    await browser.executeObsidian(async ({ app }) => {
      const view = app.workspace.getLeavesOfType('kanban-starlane')[0].view as any;
      await view.loadFile(view.file);
    });
    await expectEventually(async () => (await cardTitles(0)).length, 4);
    await (await card(0, 'D2_A_0')).$('input[type=checkbox]').click();

    await waitForFile(D2, (md) => md.includes('- [x] D2_A_0'));
    expect(await readFile(D1)).not.toContain('D2_A_0');
  });

  it('moves a linked card to another linked lane in its own board', async function () {
    await openBoard(D1);
    await expectEventually(async () => (await cardTitles(0)).length, 4);

    await dragCardUntil(
      () => card(0, 'D2_A_1'),
      async () => lane(1).$(cls('lane-items')),
      'above',
      async () => /## B\n\n- \[ \] D2_A_1/.test(await readFile(D2))
    );

    await waitForFile(D2, (md) => /## B\n\n- \[ \] D2_A_1/.test(md));
    await expectEventually(() => cardTitles(1), ['D2_A_1']);
  });

  it('updates the linked board when it is open next to this one', async function () {
    await openBoard(D1);
    await expectEventually(async () => (await cardTitles(0)).length, 4);
    await browser.executeObsidian(async ({ app }, p) => {
      await app.workspace.getLeaf('split').openFile(app.vault.getFileByPath(p));
    }, D2);
    // Lanes of both views: D1 A, B, C then D2 A, B, C.
    await expectEventually(() => cardTitles(3), ['D2_A_0', 'D2_A_1']);

    await (await card(0, 'D2_A_0')).$('input[type=checkbox]').click();

    await expectEventually(() => lane(3).$('input[type=checkbox]').isSelected(), true);
    await waitForFile(D2, (md) => md.includes('- [x] D2_A_0'));
  });

  it('keeps a free order and writes the linked board only when its order changes', async function () {
    await openBoard(D1);
    await expectEventually(async () => (await cardTitles(0)).length, 4);
    const before = await readFile(D2);

    // Own cards only: D1_A_1, D1_A_0, D2_A_0, D2_A_1 — D2 stays as it is.
    await dragCardUntil(
      () => card(0, 'D1_A_1'),
      () => card(0, 'D1_A_0'),
      'above',
      async () => (await readFile(D1)).includes('- [ ] D1_A_1\n- [ ] D1_A_0')
    );
    expect(await readFile(D2)).toBe(before);

    // D2_A_1 to the top: D2 now has D2_A_1 before D2_A_0.
    await dragCardUntil(
      () => card(0, 'D2_A_1'),
      () => card(0, 'D1_A_1'),
      'above',
      async () => /- \[ \] D2_A_1 \^\w+\n- \[ \] D2_A_0/.test(await readFile(D2))
    );
    await expectEventually(() => cardTitles(0), ['D2_A_1', 'D1_A_1', 'D1_A_0', 'D2_A_0']);

    // The order survives reopening the board. Wait for the (debounced) save first: closing a
    // board and reopening it at once can read a half-written file (see known-issues.md).
    await waitForFile(D1, (md) => /"order":\["Boards\/Work\.md#\^\w+","self","self"/.test(md));
    await resetWorkspace();
    await openBoard(D1);
    await expectEventually(() => cardTitles(0), ['D2_A_1', 'D1_A_1', 'D1_A_0', 'D2_A_0']);
  });

  it('does not drop a linked card into a lane that does not show its board', async function () {
    // Keep the whole third lane in the viewport, including on the minimum installer.
    await browser.executeObsidian(({ app }) => app.workspace.leftSplit.collapse());
    await openBoard(D1);
    await expectEventually(async () => (await cardTitles(0)).length, 4);
    const [d1, d2] = [await readFile(D1), await readFile(D2)];

    await dragLinkedTo(() => card(2, 'D1_C_0'));

    await browser.pause(1500);
    expect(await readFile(D1)).toBe(d1);
    expect(await readFile(D2)).toBe(d2);
    await expectEventually(() => cardTitles(2), ['D1_C_0']);
  });

  it('leaves the next linked card in place when the dragged card disappears', async () => {
    await openBoard(D1);
    await expectEventually(() => cardTitles(0), ['D1_A_0', 'D1_A_1', 'D2_A_0', 'D2_A_1']);
    const displayed = await readFile(D1);
    const updated = (await readFile(D2)).replace('- [ ] D2_A_0\n', '');
    await dragLinkedTo(async () => {
      await browser.executeObsidian(
        async ({ app }, path, md) => app.vault.modify(app.vault.getFileByPath(path), md),
        D2,
        updated
      );
      // The drag placeholder hides the text of the card now occupying that slot.
      await expectEventually(async () => (await cardTitles(0)).length, 3);
      return lane(1).$(cls('lane-items'));
    });
    await expectEventually(() => cardTitles(1), []);
    await expectEventually(() => cardTitles(0), ['D1_A_0', 'D1_A_1', 'D2_A_1']);
    await resetWorkspace();
    expect(await readFile(D2)).toBe(updated);
    expect(await readFile(D1)).toBe(displayed);
  });

  it('names the board of a linked card in its menu and opens it', async function () {
    await openBoard(D1);
    await expectEventually(async () => (await cardTitles(0)).length, 4);

    await (await card(0, 'D1_A_0')).$(cls('item-postfix-button')).click();
    await browser.$('.menu').waitForDisplayed();
    expect(await browser.$$('.menu-item-title*=From board').length).toBe(0);
    await browser.keys('Escape');

    await (await card(0, 'D2_A_0')).$(cls('item-postfix-button')).click();
    const item = await browser.$('.menu-item-title=From board: Work');
    await item.waitForDisplayed();
    await item.click();

    await browser.waitUntil(async () =>
      browser.executeObsidian(({ app }) => app.workspace.getActiveFile()?.path === 'Boards/Work.md')
    );
  });

  it('links a lane through the lane menu', async function () {
    await openBoard(D1);
    await expectEventually(async () => (await cardTitles(2)).length, 1);

    await lane(2).$(cls('lane-settings-button')).click();
    const item = await browser.$('.menu-item-title=Show cards from other boards');
    await item.waitForDisplayed();
    await item.click();

    const modal = await browser.$(cls('link-lanes-modal'));
    await modal.waitForDisplayed();
    expect(await chooseOption(D2)).toBe(true);
    // Choosing a board re-renders the modal and loads that board's lists.
    await browser.waitUntil(() => chooseOption('C'));
    await (await modal.$('button.mod-cta')).click();

    await waitForFile(D1, (md) =>
      md.includes('"C":{"sources":[{"file":"Boards/Work.md","lane":"C"}]}')
    );
  });

  it('sends a card to the linked board from the card menu', async function () {
    await openBoard(D1);
    await expectEventually(async () => (await cardTitles(0)).length, 4);

    // Delay the destination write and inspect the real source view before releasing it.
    await browser.executeObsidian(({ app }, destination) => {
      const vault = app.vault;
      const process = vault.process;
      vault.process = async function (file, update, options) {
        if (file.path === destination) {
          vault.process = process;
          await new Promise<void>((resolve) => {
            (vault as any).resumeTransfer = resolve;
          });
        }
        return process.call(vault, file, update, options);
      };
    }, D2);
    await (await card(0, 'D1_A_0')).$(cls('item-postfix-button')).click();
    const item = await browser.$('.menu-item-title=Move to board: Work');
    await item.waitForDisplayed();
    await item.click();

    await browser.waitUntil(() =>
      browser.executeObsidian(({ app }) => Boolean((app.vault as any).resumeTransfer))
    );
    const kept = await browser.executeObsidian(({ app }) => {
      const view = app.workspace.getLeavesOfType('kanban-starlane')[0].view as any;
      const kept = view.getViewData().includes('- [ ] D1_A_0');
      (app.vault as any).resumeTransfer();
      delete (app.vault as any).resumeTransfer;
      return kept;
    });
    expect(kept).toBe(true);
    await waitForFile(D2, (md) => /- \[ \] D2_A_1\n- \[ \] D1_A_0/.test(md));
    await waitForFile(D1, (md) => !md.includes('- [ ] D1_A_0'));
    // The card is now a linked one: it shows after the other linked cards, with the stripe.
    await expectEventually(() => cardTitles(0), ['D1_A_1', 'D2_A_0', 'D2_A_1', 'D1_A_0']);
    expect((await lane(0).$$(`${cls('item')}${cls('item-linked')}`)).length).toBe(3);
  });

  it('offers no board to send to in a lane without links', async function () {
    await openBoard(D1);
    await expectEventually(async () => (await cardTitles(2)).length, 1);

    await (await card(2, 'D1_C_0')).$(cls('item-postfix-button')).click();
    await (await browser.$('.menu-item-title=Edit card')).waitForDisplayed();
    expect(await browser.$$('.menu-item-title*=Move to board')).toHaveLength(0);
  });
});

it('preserves planning links and the original day across a block ID collision', async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
  await browser.executeObsidian(
    async ({ app }, source, destination) => {
      await app.vault.process(app.vault.getFileByPath(source), (md) =>
        md.replace('D1_A_0', 'D1_A_0 ^move1')
      );
      await app.vault.process(app.vault.getFileByPath(destination), (md) =>
        md.replace('D2_A_0', 'D2_A_0 ^move1')
      );
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      await store.setup('Moves', true);
      const card = { board: source, blockId: 'move1' };
      await store.save({
        ...store.data,
        areas: [{ id: 'a', name: 'A', color: '#425abc', icon: '✦' }],
        goals: [
          {
            id: 'g',
            areaId: 'a',
            outcome: 'Release',
            period: { start: store.today },
            status: 'active',
            metric: { kind: 'numeric', start: 0, target: 2, unit: 'teams' },
            measurements: [],
          },
        ],
        links: [{ card, goalId: 'g' }],
        weeks: [{ start: store.start, outcomes: [{ result: 'Demo', cards: [card] }] }],
        days: [
          { day: store.today, cards: [{ card, title: 'Morning title', focus: true }], changes: [] },
        ],
      });
      await store.setup('Moves', false);
    },
    D1,
    D2
  );
  await openBoard(D1);
  await expectEventually(async () => (await cardTitles(0)).length, 4);
  await (await card(0, 'D1_A_0')).$(cls('item-postfix-button')).click();
  const action = browser.$('.menu-item-title=Move to board: Work');
  await action.waitForDisplayed();
  await action.click();
  const md = await waitForFile(D2, (md) => md.includes('D1_A_0 ^'));
  const id = md.match(/D1_A_0 \^([a-z0-9-]+)/i)[1];
  expect(id).not.toBe('move1');
  const path = 'Moves/Planning.md';
  await waitForFile(path, (md) => md.includes(id));
  await browser.executeObsidian(async ({ app }) => {
    const store = (app as any).plugins.plugins['kanban-starlane'].planning;
    await store.setup('Moves', false);
  });
  await browser.executeObsidianCommand('kanban-starlane:open-planning');
  const tab = browser.$(cls('planning-tab-day'));
  await tab.waitForDisplayed();
  await tab.click();
  const task = browser.$(cls('planning-task'));
  await task.waitForDisplayed();
  expect(await task.getText()).toContain(D2);
  await task.$('input').click();
  await waitForFile(path, (md) => md.includes('"type": "complete"'));
  const data = await browser.executeObsidian(
    ({ app }) => (app as any).plugins.plugins['kanban-starlane'].planning.data
  );
  const original = { board: D1, blockId: 'move1' };
  expect(data.links[0].card).toEqual({ board: D2, blockId: id });
  expect(data.weeks[0].outcomes[0].cards).toEqual([{ board: D2, blockId: id }]);
  expect(data.days[0].cards[0]).toEqual({ card: original, title: 'Morning title', focus: true });
  expect(data.days[0].changes).toEqual([{ type: 'complete', card: original }]);
  await waitForFile(D2, (md) => md.includes('[x] D1_A_0'));
  expect(await readFile(D2)).toContain('[ ] D2_A_0 ^move1');
});
