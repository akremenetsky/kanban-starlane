import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import { cls, expectEventually, openBoard, resetWorkspace, waitForFile } from '../helpers';

describe('Planning workspace', function () {
  beforeEach(async function () {
    await resetWorkspace();
    await obsidianPage.resetVault();
  });

  it('opens without writing, then persists a goal, day and review in a separate note', async function () {
    await openBoard('Boards/Basic.md');
    await browser.executeObsidianCommand('kanban-starlane:open-planning');
    const start = browser.$(cls('planning-start'));
    await start.waitForDisplayed();
    const path = 'Starlane/Planning.md';
    expect(
      await browser.executeObsidian(({ app }, p) => app.vault.getFileByPath(p) !== null, path)
    ).toBe(false);
    await start.click();
    await browser.$(cls('planning-tab-goals')).waitForDisplayed();
    await browser.executeObsidian(async ({ app }) => {
      const plugin = (app as any).plugins.plugins['kanban-starlane'];
      await plugin.updateSettings({ ...plugin.settings, 'planning-enabled': false });
    });
    await browser.$(cls('planning-tab-goals')).waitForDisplayed();
    await browser.$(cls('planning-tab-goals')).click();
    await browser.$(cls('planning-new')).click();
    await browser.$(cls('planning-outcome')).setValue('Release the prototype');
    await browser.$('input[name="start"]').setValue('12');
    await browser.$('input[name="target"]').setValue('2');
    await browser.$('input[name="measurement"]').setValue('8');
    await browser.$(cls('planning-save')).scrollIntoView({ block: 'center' });
    await browser.$(cls('planning-save')).waitForStable();
    await browser.$(cls('planning-save')).click();
    await waitForFile(path, (md) => md.includes('Release the prototype'));
    await browser.$(cls('planning-new')).waitForDisplayed();
    expect(await browser.$(cls('planning-grid')).getText()).toContain('Baseline 12 → Target 2');
    await browser.$(cls('planning-tab-day')).click();
    expect(await browser.$(cls('planning')).getText()).not.toMatch(/·\s*·/);
    async function chooseCard(board: string, title: string) {
      await browser.$(cls('planning-choose')).click();
      for (const query of [board, title]) {
        const input = browser.$('.prompt-input');
        await input.waitForDisplayed();
        await input.setValue(query);
        await browser.$('.suggestion-item.is-selected').waitForDisplayed();
        await browser.keys('Enter');
      }
    }
    await chooseCard('Basic', 'First card');
    const checkbox = browser.$(cls('planning-task') + ' input');
    await checkbox.waitForDisplayed();
    await browser.$(cls('planning-start-day')).click();
    await waitForFile(path, (md) => md.includes('"changes": []'));
    await checkbox.click();
    await waitForFile(path, (md) => md.includes('"type": "complete"'));
    await waitForFile('Boards/Basic.md', (md) => md.includes('[x] First card'));
    await checkbox.click();
    await waitForFile(path, (md) => md.includes('"type": "reopen"'));
    await waitForFile('Boards/Basic.md', (md) => md.includes('[ ] First card'));
    await chooseCard('Work', 'D2_A_0');
    await waitForFile(path, (md) => md.includes('"type": "add"'));
    await browser.$$(cls('planning-withdraw'))[1].click();
    await waitForFile(path, (md) => md.includes('"type": "withdraw"'));
    await browser.$(cls('planning-tab-review')).click();
    await browser.$(cls('planning-reflect')).setValue('Protect mornings');
    await browser.$(cls('planning-review-save')).click();
    await waitForFile(path, (md) => md.includes('Protect mornings'));
    const report = browser.$(cls('planning-report'));
    await report.$('summary').click();
    expect(await report.$('textarea').getValue()).toContain('Protect mornings');
    await report.$('select').selectByAttribute('value', 'lane');
    expect(await report.$('textarea').getValue()).toContain('Todo');
    await report.$$('input')[1].click();
    const filtered = await report.$('textarea').getValue();
    expect(filtered).not.toContain('Protect mornings');
    expect(filtered).not.toContain('Work');
    expect(filtered).toContain('Basic');
    await browser.$(cls('planning-review-period')).selectByAttribute('value', 'month');
    await browser.$(cls('planning-report')).$('summary').click();
    expect(await browser.$(cls('planning-report')).$('textarea').getValue()).not.toContain(
      'Protect mornings'
    );
    await browser.executeObsidianCommand('kanban-starlane:pin-focus');
    await expectEventually(
      () =>
        browser.executeObsidian(
          ({ app }) => app.workspace.getLeavesOfType('kanban-starlane-week').length
        ),
      1
    );
  });
});

describe('Offline edits', () => {
  it('reconciles only today when loading a plan after an offline completion', async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
    const path = 'Reload/Planning.md';
    const onReady = await browser.executeObsidian(async ({ app }, path) => {
      const board = 'Boards/Tagged.md';
      await app.vault.process(app.vault.getFileByPath(board), (text) =>
        text.replace('[ ] Alpha #work', '[x] D2_A_0 ^abc123')
      );
      const card = { card: { board, blockId: 'abc123' }, focus: false, title: 'D2_A_0' };
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      const days = [
        { day: '2020-01-01', cards: [card], changes: [] },
        { day: store.today, cards: [], changes: [{ type: 'add', item: card }] },
      ];
      await app.vault.createFolder('Reload');
      await app.vault.create(
        path,
        [
          '```starlane-planning',
          JSON.stringify({
            version: 1,
            goals: [],
            areas: [],
            links: [],
            days,
            weeks: [],
            reviews: [],
          }),
          '```',
        ].join('\n')
      );
      await store.setup('Reload', false);
      return store.data.days[1].changes.map((change: { type: string }) => change.type);
    }, path);
    expect(onReady).toEqual(['add', 'complete']);
    const md = await waitForFile(path, (text) => text.includes('"type": "complete"'));
    expect(md.match(/"type": "complete"/g)).toHaveLength(1);
    expect(md.indexOf('"type": "complete"')).toBeGreaterThan(md.indexOf('"type": "add"'));
  });

  it('asks before carrying unfinished work from the last day into a new morning', async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
    const path = 'Carry/Planning.md';
    await browser.executeObsidian(async ({ app }, path) => {
      const board = 'Boards/Described.md';
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      const file = app.vault.getFileByPath(board);
      await app.vault.process(file, (text) =>
        text.replace(/- \[ \] .+/, '- [ ] Check handoff ^carry123')
      );
      const item = { card: { board, blockId: 'carry123' }, focus: false, title: 'Check handoff' };
      const days = [{ day: '2020-01-01', cards: [item], changes: [] }];
      await app.vault.createFolder('Carry');
      await app.vault.create(
        path,
        [
          '```starlane-planning',
          JSON.stringify({
            version: 1,
            goals: [],
            areas: [],
            links: [],
            days,
            weeks: [],
            reviews: [],
          }),
          '```',
        ].join('\n')
      );
      await store.setup('Carry', false);
    }, path);
    await browser.executeObsidianCommand('kanban-starlane:open-planning');
    await browser.$(cls('planning-tab-day')).click();
    const carry = browser.$(cls('planning-carry'));
    await carry.$('summary').click();
    expect(await browser.$$(cls('planning-task')).length).toBe(0);
    await carry.$('button').click();
    await browser.$(cls('planning-task')).waitForDisplayed();
    await browser.$(cls('planning-start-day')).click();
    await waitForFile(path, (md) => md.includes('"carryOver": true'));
  });
});
