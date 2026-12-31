import { browser, expect } from '@wdio/globals';
import { readFile as readDisk } from 'node:fs/promises';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  card,
  cls,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

beforeEach(async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
});

it('starts independent timers and stops or restarts from the footer', async () => {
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
  const saved = await waitForFile(board, (md) => count(md, 'stop') === 1);
  await resetWorkspace();
  await openBoard(board);
  await expectEventually(async () => (await first()).getAttribute('aria-label'), 'Start timer');
  await expectEventually(
    async () => (await card(0, 'Second card #tag')).$(timer).getAttribute('aria-label'),
    'Stop timer'
  );
  expect(await readFile(board)).toBe(saved);
  await (await first()).click();
  await waitForFile(board, (md) => count(md, 'start') === 3);
});

const path = 'Boards/Timers.md';

async function openSample(sample: string) {
  await browser.executeObsidian(
    async ({ app }, path, md) => {
      await app.vault.create(path, md);
    },
    path,
    sample
  );
  await openBoard(path);
}

it('opens the sample unchanged and starts a fresh timer from the menu', async () => {
  const sample = await readDisk('test-vault/Boards/Timers.md', 'utf8');
  await openSample(sample);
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

for (const change of ['replacing the card ID', 'restarting the timer']) {
  it(`ignores an open Stop timer menu after ${change}`, async () => {
    const sample = await readDisk('test-vault/Boards/Timers.md', 'utf8');
    const start = '{"at":"2020-01-01T10:00:00Z","type":"timer-start"}';
    const running = sample.replace(/"write1":\[.*\]/, `"write1":[${start}]`);
    await openSample(running);
    await (await card(0, 'Draft')).click({ button: 'right' });
    const stop = browser.$('.menu-item-title=Stop timer');
    await stop.waitForDisplayed();

    const updated = running.replace('Review', 'Updated review');
    const changed =
      change === 'replacing the card ID'
        ? updated.replace(/write1/g, 'write2')
        : updated.replace(
            start,
            `${start},{"at":"2020-01-01T10:05:00Z","type":"timer-stop"},${start.replace('10:00', '10:06')}`
          );
    await browser.executeObsidian(
      async ({ app }, path, md) => {
        await app.vault.modify(app.vault.getFileByPath(path), md);
      },
      path,
      changed
    );
    await card(0, 'Updated review');
    await stop.click();
    await resetWorkspace();
    expect(await readFile(path)).toBe(changed);
  });
}

it('writes both quick timer actions only to the linked card’s owning board', async () => {
  const linked = 'Boards/Linked.md';
  const owner = 'Boards/Work.md';
  await browser.executeObsidian(async ({ app }, path) => {
    await app.vault.process(app.vault.getFileByPath(path), (md) =>
      md.replace('"linked-lanes":', '"quick-actions":["timer"],"linked-lanes":')
    );
  }, linked);
  const original = await readFile(linked);
  await openBoard(linked);
  const button = async () => {
    const item = await card(0, 'D2_A_1');
    await item.moveTo();
    return item.$('[data-action="timer"]');
  };
  await (await button()).click();
  await waitForFile(owner, (md) => md.includes('"type":"timer-start"'));
  await expectEventually(async () => (await button()).getAttribute('aria-pressed'), 'true');
  await (await button()).click();
  const stopped = await waitForFile(owner, (md) => md.includes('"type":"timer-stop"'));
  expect(stopped.match(/"type":"timer-(?:start|stop)"/g)).toEqual([
    '"type":"timer-start"',
    '"type":"timer-stop"',
  ]);
  expect(await readFile(linked)).toBe(original);
  await resetWorkspace();
  await openBoard(owner);
  await expectEventually(
    async () => (await card(0, 'D2_A_1')).$('[data-chip="timer"]').getAttribute('aria-label'),
    'Start timer'
  );
});
