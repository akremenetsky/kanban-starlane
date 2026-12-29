import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import { cls, expectEventually, openMarkdownReport, resetWorkspace } from '../helpers';

it('reviews distinct planned cards using dated history and the selected boards', async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
  await browser.executeObsidian(async ({ app, obsidian }) => {
    const store = (app as any).plugins.plugins['kanban-starlane'].planning;
    const board = 'Boards/Basic.md';
    const stamp = (age: number) =>
      obsidian.moment().subtract(age, 'days').format('YYYY-MM-DDTHH:mm:ssZ');
    const history = {
      done1: [
        { type: 'created', lane: 'Todo', at: stamp(9) },
        { type: 'checked', mark: 'x', at: stamp(0) },
      ],
      idle1: [
        { type: 'created', lane: 'Todo', at: stamp(14) },
        { type: 'edited', at: stamp(8) },
      ],
    };
    const fence = String.fromCharCode(96).repeat(3);
    await app.vault.process(app.vault.getFileByPath(board), (md) =>
      md
        .replace('[ ] First card', '[x] First card ^done1')
        .replace('Second card #tag', 'Second card #tag ^idle1')
        .replace(
          '%% kanban-starlane:settings',
          '%% kanban-starlane:history\n' +
            fence +
            '\n' +
            JSON.stringify(history) +
            '\n' +
            fence +
            '\n%%\n\n%% kanban-starlane:settings'
        )
    );
    await store.setup('Timing', true);
    const card = { board, blockId: 'done1' };
    await store.save({
      ...store.data,
      days: [
        {
          day: store.today,
          cards: [
            { card, title: 'Finish', focus: false },
            { card: { board, blockId: 'idle1' }, title: 'Draft', focus: false },
            {
              card: { board: 'Boards/Work.md', blockId: 'absent' },
              title: 'Missing',
              focus: false,
            },
          ],
          changes: [{ type: 'complete', card }],
        },
      ],
    });
  });
  await browser.executeObsidianCommand('kanban-starlane:open-planning');
  const tab = browser.$(cls('planning-tab-review'));
  await tab.waitForDisplayed();
  await tab.click();
  const panel = browser.$(cls('planning-timing'));
  await panel.waitForDisplayed();
  await expectEventually(() => panel.$('h3').getText(), 'Median lead time in calendar days · 9');
  expect(await panel.getText()).toContain('Insufficient history · 1');
  const inactive = browser.$(cls('planning-inactive'));
  await inactive.$('summary').click();
  expect(await inactive.getText()).toContain('Draft');
  const report = browser.$(cls('planning-report'));
  await openMarkdownReport();
  expect(await report.$('textarea').getValue()).toContain('Median lead time in calendar days · 9');
  expect(await report.$('textarea').getValue()).toContain(
    'recorded activity for at least 7 days · 1'
  );
  expect(await report.$('textarea').getValue()).not.toContain('Draft');
  await report.$$('input')[0].click();
  await inactive.waitForExist({ reverse: true });
  await expectEventually(() => panel.$('h3').getText(), 'Median lead time in calendar days · —');
  expect(await report.$('textarea').getValue()).not.toContain('days · 9');
});
