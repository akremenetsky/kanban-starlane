import { browser, expect } from '@wdio/globals';

import { readPlanning } from '../../../packages/core/src/planning';
import { createBoard, files, freshVault, waitForStarlane } from '../freshVault';
import { card, cls, expectEventually, openMarkdownReport, readFile, waitForFile } from '../helpers';

const path = 'Starlane/Planning.md';
const planning = () => browser.executeObsidianCommand('kanban-starlane:open-planning');
async function press(selector: string) {
  const el = browser.$(selector);
  await el.waitForDisplayed();
  await el.scrollIntoView({ block: 'center' });
  await el.waitForStable();
  await el.click();
}
async function menu(label: string) {
  const item = await card(0, 'Invite testers');
  await item.moveTo();
  await item.$(cls('item-postfix-button')).click();
  await press('.menu-item-title=' + label);
}
for (const locale of ['en', 'ru'] as const) {
  it(
    'plans and reviews a real card after the sample tour without agent setup (' + locale + ')',
    async function () {
      this.timeout(120000);
      const ru = locale === 'ru';
      const invitation = await freshVault(locale);
      await invitation.$('button.mod-cta').click();
      const tour = browser.$(cls('tour'));
      for (let step = 1; step <= 4; step++) {
        await expectEventually(async () => (await tour.getText()).includes(step + ' / 4'), true);
        await press(cls('tour') + ' button.mod-cta');
      }
      await tour.waitForExist({ reverse: true });
      expect(await files()).toEqual([]);
      await planning();
      const start = browser.$(cls('planning-start'));
      await start.waitForDisplayed();
      expect(await files()).toEqual([]);
      await start.click();
      await press(cls('planning-tab-goals'));
      await press(cls('planning-new'));
      await browser.$(cls('planning-outcome')).setValue('Ten interviews');
      await browser.$('input[name="target"]').setValue('10');
      await browser.$('input[name="measurement"]').setValue('3');
      await press(cls('planning-save'));
      await waitForFile(path, (md) => md.includes('Ten interviews'));
      const other = await createBoard('Requests', 'Answer email');
      const board = await createBoard('Research', 'Invite testers');
      await menu(ru ? 'Запустить таймер' : 'Start timer');
      await waitForFile(board, (md) => md.includes('timer-start'));
      await menu(ru ? 'Выбрать цель' : 'Choose a goal');
      await press('.suggestion-item=Ten interviews');
      await waitForFile(path, (md) => readPlanning(md, true).links.length === 1);
      await menu(ru ? 'Добавить в фокус недели' : 'Add to weekly focus');
      await waitForFile(path, (md) => readPlanning(md, true).weeks.length === 1);
      await press('[data-chip="timer"]');
      await waitForFile(board, (md) => md.includes('timer-stop'));
      await browser.executeObsidianCommand('kanban-starlane:pin-focus');
      const pane = browser.$(cls('week-summary'));
      await expectEventually(async () => (await pane.getText()).includes('Invite testers'), true);
      await planning();
      await press(cls('planning-tab-day'));
      const checkbox = cls('planning-row') + ' ' + cls('planning-task') + ' input';
      await browser.$(checkbox).waitForDisplayed();
      await press(cls('planning-start-day'));
      const before = readPlanning(
        await waitForFile(path, (md) => md.includes('"changes": []')),
        true
      );
      const goal = before.goals[0];
      const ref = before.links[0].card;
      expect(ref.board).toBe(board);
      expect(before.weeks[0].outcomes[0]).toMatchObject({ goalId: goal.id, cards: [ref] });
      expect(before.days[0].cards[0]).toMatchObject({ goalId: goal.id, card: ref, focus: true });
      await press(checkbox);
      await waitForFile(board, (md) => md.includes('[x] Invite testers'));
      await waitForFile(path, (md) => md.includes('"type": "complete"'));
      await expectEventually(async () => (await pane.getText()).includes('1 / 1'), true);
      await press(checkbox);
      await waitForFile(path, (md) => md.includes('"type": "reopen"'));
      await press(checkbox);
      await waitForFile(path, (md) => readPlanning(md, true).days[0].changes.length === 3);
      await press(cls('planning-choose'));
      await press('.suggestion-item=' + other);
      await press('.suggestion-item=Requests · Answer email');
      await waitForFile(path, (md) => md.includes('"type": "add"'));
      const withdraw = browser.$$(cls('planning-withdraw'))[1];
      await withdraw.scrollIntoView({ block: 'center' });
      await withdraw.waitForStable();
      await withdraw.click();
      await waitForFile(path, (md) => md.includes('"type": "withdraw"'));
      await press(cls('planning-tab-review'));
      await browser.$(cls('planning-reflect')).setValue('Call earlier');
      await browser.$('textarea[name="next"]').setValue('Reserve mornings');
      await press(cls('planning-review-save'));
      const saved = await waitForFile(path, (md) => md.includes('Reserve mornings'));
      const data = readPlanning(saved, true);
      expect(data.days[0].cards).toEqual(before.days[0].cards);
      expect(data.days[0].changes[3]).toMatchObject({
        type: 'add',
        item: { card: { board: other } },
      });
      expect(await readFile(other)).toContain('[ ] Answer email');
      expect(data.days[0].changes.map((c) => c.type)).toEqual([
        'complete',
        'reopen',
        'complete',
        'add',
        'withdraw',
      ]);
      expect(data.goals[0].measurements).toEqual([{ day: data.days[0].day, value: 3 }]);
      await browser.reloadObsidian({ plugins: ['kanban-starlane'] });
      await waitForStarlane();
      await planning();
      await press(cls('planning-tab-review'));
      await openMarkdownReport();
      const report = browser.$(cls('planning-report') + ' textarea');
      await expectEventually(
        async () =>
          (await report.getValue()).includes((ru ? 'Учтённое время' : 'Tracked time') + ' · 00:'),
        true
      );
      const text = await report.getValue();
      for (const line of [
        'Ten interviews',
        ru ? 'Добавлено позже 0/1' : 'Added later 0/1',
        'Call earlier',
        'Reserve mornings',
        ru ? 'План на утро 1/1' : 'Morning plan 1/1',
      ])
        expect(text).toContain(line);
      const picker = browser.$(cls('planning-report'));
      await picker.$$('input[type="checkbox"]')[0].click();
      await expectEventually(
        async () => !(await report.getValue()).includes('Reserve mornings'),
        true
      );
      expect(await report.getValue()).not.toContain('Call earlier');
      expect(await readFile(path)).toBe(saved);
      expect(await files()).toEqual([path, board, other].sort());
    }
  );
}
