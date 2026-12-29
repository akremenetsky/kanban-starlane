import { browser, expect } from '@wdio/globals';
import { readFile as readDisk } from 'node:fs/promises';

import {
  card,
  cls,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

it('starts independent timers and stops or restarts from the footer', async () => {
  await resetWorkspace();
  const board = 'Boards/Basic.md';
  await browser.executeObsidian(async ({ app }, board) => {
    await app.vault.process(app.vault.getFileByPath(board), (md) =>
      md.replace('"show-checkboxes":true', '"show-checkboxes":true,"quick-actions":["timer"]')
    );
  }, board);
  await openBoard(board);
  const timer = '[data-chip="timer"]';
  const action = '[data-action="timer"]';
  for (const title of ['First card', 'Second card #tag']) {
    const el = await card(0, title);
    await el.moveTo();
    await el.$(action).click();
    await expectEventually(
      async () => (await card(0, title)).$(timer).getAttribute('aria-label'),
      'Stop timer'
    );
  }
  const count = (md: string, type: string) => md.split('"type":"timer-' + type + '"').length - 1;
  await waitForFile(board, (md) => count(md, 'start') === 2);
  const first = async () => (await card(0, 'First card')).$(timer);
  await (await first()).click();
  await waitForFile(board, (md) => count(md, 'stop') === 1);
  await expectEventually(async () => (await first()).getAttribute('aria-label'), 'Start timer');
  expect(await (await card(0, 'Second card #tag')).$(timer).getAttribute('aria-label')).toBe(
    'Stop timer'
  );
  await (await first()).click();
  await waitForFile(board, (md) => count(md, 'start') === 3);
});

it('opens the sample unchanged and starts a fresh timer from the menu', async () => {
  await resetWorkspace();
  const sample = await readDisk('test-vault/Boards/Timers.md', 'utf8');
  const path = 'Boards/Timers.md';
  await browser.executeObsidian(
    async ({ app }, path, md) => {
      await app.vault.create(path, md);
    },
    path,
    sample
  );
  await openBoard(path);
  await expectEventually(
    async () => (await card(0, 'Draft')).$('[data-chip="timer"]').getText(),
    '00:25:00'
  );
  expect(await readFile(path)).toBe(sample);
  const el = await card(0, 'Review');
  await el.moveTo();
  await el.$(cls('item-postfix-button')).click();
  await browser.$('.menu-item-title=Start timer').click();
  await waitForFile(path, (md) => md.split('timer-start').length === 3);
  await expectEventually(
    async () => (await card(0, 'Review')).$('[data-action="timer"]').getAttribute('aria-pressed'),
    'true'
  );
});
