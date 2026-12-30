import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  cls,
  dragCardUntil,
  expectEventually,
  lane,
  laneTitles,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

const file = 'Boards/Basic.md';

async function writeBoard(markdown: string) {
  await browser.executeObsidian(
    async ({ app }, path, text) => {
      await app.vault.modify(app.vault.getFileByPath(path), text);
    },
    file,
    markdown
  );
}

beforeEach(async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
  await browser.executeObsidian(({ app }) => app.workspace.leftSplit.collapse());
});

async function moveBeforeFirst(index: number, expected: string) {
  await dragCardUntil(
    async () => {
      const grip = lane(index).$(cls('lane-grip'));
      await grip.$('svg').waitForDisplayed();
      return grip;
    },
    async () => lane(0).$(cls('lane-header-wrapper')),
    'above',
    async () => (await laneTitles())[0] === expected
  );
  return waitForFile(file, (md) => md.indexOf('## ' + expected) < md.indexOf('## Todo'));
}

async function replaceDuringDrag(index: number, changed: string) {
  const grip = lane(index).$(cls('lane-grip'));
  await grip.$('svg').waitForDisplayed();
  await grip.waitForStable();
  const pointer = () => browser.action('pointer', { id: 'move-list' });
  const dragging = browser.$('.something-is-dragging');
  try {
    await pointer()
      .move({ origin: grip })
      .down()
      .move({ origin: 'pointer', x: -12, y: 0, duration: 150 })
      .perform(true);
    await dragging.waitForExist();
    await writeBoard(changed);
    await browser.$(cls('lane-title-text') + '=Incoming').waitForExist();
    const target = lane(0).$(cls('lane-header-wrapper'));
    await target.waitForStable();
    await pointer()
      .move({ origin: await target, x: -40, duration: 400 })
      .pause(400)
      .up()
      .perform(true);
  } finally {
    await browser.releaseActions();
  }
  await dragging.waitForExist({ reverse: true });
}

it('preserves a partial collapse setting when a later list moves to the front', async () => {
  const initial = (await readFile(file)).replace(
    '"show-checkboxes":true',
    '"show-checkboxes":true,"list-collapse":[false,true]'
  );
  await writeBoard(initial);
  await openBoard(file);
  await expectEventually(laneTitles, ['Todo', 'Doing', 'Done']);
  const saved = await moveBeforeFirst(2, 'Done');
  expect(saved).toContain('"list-collapse":[false,false,true]');
  await resetWorkspace();
  await openBoard(file);
  await expectEventually(laneTitles, ['Done', 'Todo', 'Doing']);
  await expectEventually(
    async () =>
      (await browser.$$(cls('lane-wrapper'))[2].getAttribute('class')).includes(
        'collapse-horizontal'
      ),
    true
  );
});

it('leaves a replacement list at its own position when Markdown changes mid-drag', async () => {
  const changed = (await readFile(file)).replace('## Doing (2)', '## Incoming');
  await openBoard(file);
  await expectEventually(laneTitles, ['Todo', 'Doing', 'Done']);
  await replaceDuringDrag(1, changed);
  await expectEventually(laneTitles, ['Todo', 'Incoming', 'Done']);
  await resetWorkspace();
  expect(await readFile(file)).toBe(changed);
});

it('moves a collapsed list by its grip without expanding it', async () => {
  const initial = (await readFile(file)).replace(
    '"show-checkboxes":true',
    '"show-checkboxes":true,"list-collapse":[false,true]'
  );
  await writeBoard(initial);
  await openBoard(file);
  await expectEventually(laneTitles, ['Todo', 'Doing', 'Done']);
  const saved = await moveBeforeFirst(1, 'Doing');
  expect(saved).toContain('"list-collapse":[true,false,false]');
});
