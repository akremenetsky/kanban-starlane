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
    expect(await report.$('textarea').getValue()).toContain('Release the prototype');
    await report.$('select').selectByAttribute('value', 'lane');
    expect(await report.$('textarea').getValue()).toContain('Todo');
    await report.$$('input')[1].click();
    const filtered = await report.$('textarea').getValue();
    expect(filtered).not.toContain('Protect mornings');
    expect(filtered).not.toContain('Release the prototype');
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
    // This case checks immediate reconciliation. Late indexing has its own test below.
    await browser.waitUntil(() =>
      browser.executeObsidian(({ app }) =>
        Boolean(
          app.metadataCache.getFileCache(app.vault.getFileByPath('Boards/Tagged.md'))
            ?.frontmatter?.['kanban-starlane']
        )
      )
    );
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

describe('Card goals', () => {
  it('shows a long goal in the header and its full text on tap', async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
    const goal = 'Launch the prototype with five teams and collect detailed feedback on onboarding';
    await browser.executeObsidian(async ({ app }) => {
      await app.vault.process(app.vault.getFileByPath('Boards/Basic.md'), (s) =>
        s.replace('First card', 'First card ^focus1')
      );
    });
    await openBoard('Boards/Basic.md');
    await browser.executeObsidian(async ({ app }, outcome) => {
      const plugin = (app as any).plugins.plugins['kanban-starlane'];
      await plugin.updateSettings({ ...plugin.settings, 'planning-enabled': true });
      const store = plugin.planning;
      await store.setup('Focus', true);
      const card = { board: 'Boards/Basic.md', blockId: 'focus1' };
      await store.save({
        ...store.data,
        areas: [{ id: 'a', name: 'Product', color: '#4285de', icon: '✦' }],
        goals: [
          {
            id: 'g',
            areaId: 'a',
            outcome,
            period: { start: store.today },
            status: 'active',
            metric: { kind: 'numeric', start: 0, target: 5, unit: 'teams' },
            measurements: [],
          },
        ],
        links: [{ card, goalId: 'g' }],
        weeks: [{ start: store.start, outcomes: [{ result: 'Demo', cards: [card] }] }],
      });
      await store.setup('Focus', false);
    }, goal);
    await browser.$(cls('item-focus')).waitForDisplayed();
    const chip = browser.$(cls('item-header') + ' [data-chip="goal"]');
    await chip.waitForExist();
    expect(await chip.getCSSProperty('visibility').then((prop) => prop.value)).toBe('visible');
    expect(
      await browser.execute((selector) => {
        const row = document.querySelector(selector);
        return row.scrollWidth <= row.clientWidth + 1;
      }, cls('item-header'))
    ).toBe(true);
    await chip.click();
    await browser.$(cls('epic-summary')).waitForDisplayed();
    expect(await browser.$(cls('epic-summary')).getText()).toContain(goal);
  });
});

describe('Delayed board indexing', () => {
  it('reconciles an offline completion once when the board arrives after the plan', async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
    const path = 'Late/Planning.md';
    const board = 'Boards/Late.md';
    await browser.executeObsidian(async ({ app }, board) => {
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      await store.setup('Late', true);
      const card = { board, blockId: 'late1' };
      const day = {
        day: store.today,
        cards: [{ card, title: 'First card', focus: false }],
        changes: [],
      };
      await store.save({ ...store.data, days: [day] });
      await store.setup('Late', false);
      const source = await app.vault.read(app.vault.getFileByPath('Boards/Basic.md'));
      await app.vault.create(board, source.replace('[ ] First card', '[x] First card ^late1'));
    }, board);
    await waitForFile(path, (md) => md.includes('"type": "complete"'));
    await browser.executeObsidian(async ({ app }, board) => {
      await app.vault.process(app.vault.getFileByPath(board), (md) =>
        md.replace('[x] First card', '[ ] First card')
      );
    }, board);
    const md = await waitForFile(path, (text) => text.includes('"type": "reopen"'));
    expect(md.match(/"type": "complete"/g)).toHaveLength(1);
    expect(md.match(/"type": "reopen"/g)).toHaveLength(1);
  });
});

describe('Transfer recovery', () => {
  it('repairs planning links after the boards were saved without moving the card again', async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
    const path = 'Recovery/Planning.md';
    const board = 'Boards/Basic.md';
    await browser.executeObsidian(async ({ app }, board) => {
      await app.vault.process(app.vault.getFileByPath(board), (md) =>
        md.replace('First card', 'First card ^repair1')
      );
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      await store.setup('Recovery', true);
      await store.save({
        ...store.data,
        weeks: [
          {
            start: store.start,
            outcomes: [{ result: 'Demo', cards: [{ board: 'Old.md', blockId: 'old1' }] }],
          },
        ],
      });
      const process = app.vault.process;
      try {
        app.vault.process = async () => {
          throw Error('Simulated planning write failure');
        };
        await store.transfer('Old.md', board, new Map([['old1', 'repair1']]));
      } finally {
        app.vault.process = process;
      }
    }, board);
    const before = await browser.executeObsidian(
      ({ app }, board) => app.vault.adapter.read(board),
      board
    );
    await browser.executeObsidianCommand('kanban-starlane:open-planning');
    const retry = browser.$(cls('planning-retry-links'));
    await retry.waitForDisplayed({ timeout: 3000 });
    await retry.click();
    await waitForFile(path, (md) => md.includes('repair1'));
    await retry.waitForExist({ reverse: true });
    expect(await browser.$(cls('planning-task')).getText()).toContain('First card');
    expect(
      await browser.executeObsidian(({ app }, board) => app.vault.adapter.read(board), board)
    ).toBe(before);
  });
});

describe('Goal measurements in the review', () => {
  it('compares observations without a day snapshot and excludes readings after the period', async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
    const date = await browser.executeObsidian(async ({ app, obsidian }) => {
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      await store.setup('Measurements', true);
      const first = obsidian.moment(store.start).subtract(7, 'days');
      const day = (days: number) => first.clone().add(days, 'days').format('YYYY-MM-DD');
      const goal = {
        id: 'defects',
        areaId: 'a',
        outcome: 'Fix defects',
        period: { start: day(-14) },
        status: 'active',
        metric: { kind: 'numeric', start: 20, target: 2, unit: 'bugs' },
        measurements: [
          { day: day(-1), value: 12 },
          { day: day(3), value: 4 },
          { day: day(7), value: 99 },
        ],
      };
      await store.save({
        ...store.data,
        areas: [{ id: 'a', name: 'Product', color: '#4285de', icon: '✦' }],
        goals: [goal, { ...goal, id: 'other', outcome: 'Other', measurements: [] }],
      });
      return day(1);
    });
    await browser.executeObsidianCommand('kanban-starlane:open-planning');
    const tab = browser.$(cls('planning-tab-review'));
    await tab.waitForDisplayed();
    await tab.click();
    await browser.execute(
      (date, selector) => {
        const input = document.querySelector<HTMLInputElement>(selector);
        input.value = date;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      },
      date,
      cls('planning') + ' input[type="date"]'
    );
    const summary = browser.$(cls('planning-measurements'));
    await summary.waitForDisplayed({ timeout: 3000 });
    const text = await summary.getText();
    expect(text).toContain('12 bugs');
    expect(text).toContain('4 bugs');
    expect(text).toContain('Δ -8 bugs');
    expect(text).not.toContain('99 bugs');
    expect(text).toContain('No measurement in this period');
    const report = browser.$(cls('planning-report'));
    await report.$('summary').click();
    expect(await report.$('textarea').getValue()).toContain('Fix defects');
  });
});

describe('Planning board ownership', () => {
  it('follows a rename, disables a missing board and reloads the restored file', async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
    const board = 'Boards/Owner.md';
    const path = 'Owners/Planning.md';
    const source = await browser.executeObsidian(async ({ app }) => {
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      await store.setup('Owners', true);
      const card = { board: 'Boards/Basic.md', blockId: 'owner1' };
      const file = app.vault.getFileByPath(card.board);
      const text = await app.vault.process(file, (s) =>
        s.replace('First card', 'First card ^owner1')
      );
      await store.save({
        ...store.data,
        weeks: [{ start: store.start, outcomes: [{ result: 'Deliver', cards: [card] }] }],
        days: [
          { day: store.today, cards: [{ card, focus: true, title: 'First card' }], changes: [] },
        ],
      });
      await store.setup('Owners', false);
      return text;
    });
    await browser.executeObsidianCommand('kanban-starlane:open-planning');
    const task = browser.$(cls('planning-task'));
    await task.waitForDisplayed();
    await expectEventually(async () => task.$('input').isEnabled(), true);
    await browser.executeObsidian(async ({ app }, next) => {
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      const file = app.vault.getFileByPath('Boards/Basic.md');
      const original = app.vault.process;
      let resume!: () => void;
      const gate = new Promise<void>((resolve) => {
        resume = resolve;
      });
      app.vault.process = async (target, edit, options) => {
        if (target.path === store.path) await gate;
        return original.call(app.vault, target, edit, options);
      };
      const pending = store.save({
        ...store.data,
        areas: [{ id: 'a', name: 'New area', color: '#4285de', icon: '✦' }],
      });
      try {
        await app.vault.rename(file, 'Boards/Intermediate.md');
        await app.vault.rename(file, next);
      } finally {
        app.vault.process = original;
        resume();
      }
      await pending;
    }, board);
    const renamed = await waitForFile(
      path,
      (md) => md.includes(board) && !md.includes('Boards/Basic.md')
    );
    expect(renamed).toContain('New area');
    expect(renamed).not.toContain('Boards/Intermediate.md');
    await expectEventually(
      async () => (await browser.$(cls('planning-task')).getText()).includes(board),
      true
    );
    await browser.executeObsidian(async ({ app }, name) => {
      await app.vault.delete(app.vault.getFileByPath(name));
    }, board);
    const current = () => browser.$(cls('planning-task'));
    await expectEventually(async () => current().$('input').isEnabled(), false);
    expect(await current().getText()).toContain('Unavailable');
    await browser.executeObsidian(
      async ({ app }, name, text) => {
        await app.vault.create(name, text.replace('First card', 'Restored card'));
      },
      board,
      source
    );
    await expectEventually(async () => (await current().getText()).includes('Restored card'), true);
    expect(await current().$('input').isEnabled()).toBe(true);
    expect(
      await browser.executeObsidian(
        ({ app }, name) => app.vault.read(app.vault.getFileByPath(name)),
        path
      )
    ).toBe(renamed);
  });
});

describe('Planning rename recovery', () => {
  it('replays two board renames against an externally edited note without moving the file again', async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
    const path = 'Rename/Planning.md';
    const board = 'Boards/Final.md';
    await browser.executeObsidian(async ({ app }) => {
      const store = (app as any).plugins.plugins['kanban-starlane'].planning;
      await store.setup('Rename', true);
      const card = { board: 'Boards/Basic.md', blockId: 'rename1' };
      await app.vault.process(app.vault.getFileByPath(card.board), (s) =>
        s.replace('First card', 'First card ^rename1')
      );
      await store.save({
        ...store.data,
        weeks: [{ start: store.start, outcomes: [{ result: 'Original result', cards: [card] }] }],
      });
      await store.setup('Rename', false);
    });
    await browser.executeObsidianCommand('kanban-starlane:open-planning');
    const task = browser.$(cls('planning-task'));
    await task.waitForDisplayed();
    await expectEventually(async () => task.$('input').isEnabled(), true);
    const before = await browser.executeObsidian(
      async ({ app }, board, path) => {
        const file = app.vault.getFileByPath('Boards/Basic.md');
        const original = app.vault.process;
        app.vault.process = async (target, edit, options) => {
          if (target.path === path) {
            app.vault.process = original;
            await original.call(
              app.vault,
              target,
              (md: string) => 'External prose\n' + md.replace('Original result', 'Updated result')
            );
          }
          return original.call(app.vault, target, edit, options);
        };
        await app.vault.rename(file, 'Boards/Step.md');
        await app.vault.rename(file, board);
        return app.vault.read(file);
      },
      board,
      path
    );
    const retry = browser.$(cls('planning-retry-links'));
    await retry.waitForDisplayed({ timeout: 3000 });
    await expectEventually(
      async () => (await browser.$(cls('planning')).getText()).includes(board),
      true
    );
    await waitForFile(
      path,
      (md) => md.includes('Updated result') && md.includes('Boards/Basic.md')
    );
    await retry.click();
    await retry.waitForExist({ reverse: true });
    const saved = await waitForFile(path, (md) => md.includes(board));
    expect(saved).toContain('External prose');
    expect(saved).toContain('Updated result');
    expect(saved).not.toContain('Boards/Step.md');
    expect(saved).not.toContain('Boards/Basic.md');
    expect(await browser.$(cls('planning-task')).$('input').isEnabled()).toBe(true);
    expect(
      await browser.executeObsidian(({ app }, board) => app.vault.adapter.read(board), board)
    ).toBe(before);
  });
});
