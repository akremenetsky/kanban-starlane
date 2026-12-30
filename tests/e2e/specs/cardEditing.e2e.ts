import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  card,
  cardTitles,
  cls,
  expectEventually,
  lane,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

const path = 'Boards/Basic.md';

describe('card editing', () => {
  beforeEach(async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
  });

  it('does not remove a date from a stale menu after the card moves', async () => {
    await browser.executeObsidian(async ({ app }, file) => {
      await app.vault.process(app.vault.getFileByPath(file), (md) =>
        md
          .replace('First card', 'First card @{2030-01-10} ^first')
          .replace('Second card #tag', 'Neighbor ^second')
          .replace('"show-checkboxes":true', '"show-checkboxes":true,"date-position":"footer"')
      );
    }, path);
    await openBoard(path);
    await expectEventually(() => cardTitles(0), ['First card', 'Neighbor']);
    await (await card(0, 'First card')).$(cls('item-postfix-button')).click();
    const stale = await browser.$('.menu-item-title=Remove date');
    await stale.waitForDisplayed();
    // Simulate a move from another pane while the first card's menu stays open.
    await browser.execute(() => {
      document.querySelector<HTMLElement>('[data-action="next-lane"]').click();
    });
    await expectEventually(() => cardTitles(0), ['Neighbor']);
    await stale.click();
    await browser.$('.menu').waitForExist({ reverse: true });
    // A subsequent save exposes any delayed overwrite of the first slot.
    await lane(0).$('input[type=checkbox]').click();
    const saved = await waitForFile(path, (md) => md.includes('"type":"checked"'));
    expect(saved).toContain('[x] Neighbor ^second');
    expect(saved).toContain('[ ] First card @{2030-01-10} ^first');
    expect(saved.match(/\^first/g)).toHaveLength(1);
    expect(saved).not.toContain('"type":"edited"');
  });

  it('keeps the newer file when another editor updates the same card during typing', async () => {
    await openBoard(path);
    await expectEventually(() => cardTitles(0), ['First card', 'Second card #tag']);
    await (await card(0, 'First card')).$(cls('item-title')).doubleClick();
    const input = await lane(0).$(cls('item-input') + ' .cm-content');
    await browser.waitUntil(() => input.isFocused());
    await browser.keys('Home');
    await browser.keys('Draft ');
    await expectEventually(() => input.getText(), 'Draft First card');

    // The neighbor's rendered title tells us the new file has reached the board.
    await browser.executeObsidian(async ({ app }, file) => {
      await app.vault.process(app.vault.getFileByPath(file), (md) =>
        md.replace('First card', 'External edit').replace('Second card #tag', 'Updated neighbor')
      );
    }, path);
    await expectEventually(() => cardTitles(0), ['Updated neighbor']);
    const newer = await readFile(path);
    await browser.keys('Enter');
    await expectEventually(() => cardTitles(0), ['External edit', 'Updated neighbor']);
    await resetWorkspace();
    expect(await readFile(path)).toBe(newer);
  });

  it('coalesces two edits without losing the original timer, epic or relation', async () => {
    const timer = '{"at":"2026-09-24T09:00:00+03:00","type":"timer-start"}';
    const links = [
      '%% kanban-starlane:relations',
      '```',
      '{',
      '"member":[{"type":"blocks","card":"other"}]',
      '}',
      '```',
      '%%',
      '',
      '%% kanban-starlane:epics',
      '```',
      '{',
      '"epic":{"color":"green","cards":["member"]}',
      '}',
      '```',
      '%%',
    ].join('\n');
    await browser.executeObsidian(
      async ({ app }, file, event, metadata) => {
        await app.vault.process(app.vault.getFileByPath(file), (md) =>
          md
            .replace('First card', 'Draft ^member')
            .replace('Second card #tag', 'Project ^epic')
            .replace('In progress @{2024-03-05}', 'Dependent ^other')
            .replace(
              '%% kanban-starlane:settings',
              [
                '%% kanban-starlane:history',
                '```',
                '{',
                '"member":[' + event + ']',
                '}',
                '```',
                '%%',
                '',
                metadata,
                '',
                '%% kanban-starlane:settings',
              ].join('\n')
            )
        );
      },
      path,
      timer,
      links
    );
    await openBoard(path);
    const prefix = async (title: string, text: string) => {
      await (await card(0, title)).$(cls('item-title')).doubleClick();
      const input = await lane(0).$(cls('item-input') + ' .cm-content');
      await input.waitForDisplayed();
      await browser.waitUntil(() => input.isFocused());
      await browser.keys('Home');
      await browser.keys(text);
      await browser.keys('Enter');
      return waitForFile(path, (md) => md.includes('[ ] ' + text + title + ' ^member'));
    };
    await prefix('Draft', 'New ');
    const saved = await prefix('New Draft', 'Review ');
    expect(saved.match(/"type":"edited"/g)).toHaveLength(1);
    expect(saved).toContain('"member":[' + timer + ',{');
    expect(saved).toContain(links);
    await resetWorkspace();
    await openBoard(path);
    await expectEventually(() => cardTitles(0), ['Review New Draft', 'Project']);
    expect(await readFile(path)).toBe(saved);
  });
});
