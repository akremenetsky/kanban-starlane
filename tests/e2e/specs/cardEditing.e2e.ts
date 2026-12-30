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
    if (process.env.E2E_TASKS_DIR) {
      expect(saved).toMatch(/\[x\] Neighbor ✅ \d{4}-\d{2}-\d{2} \^second/);
    } else {
      expect(saved).toContain('[x] Neighbor ^second');
    }
    expect(saved).toContain('[ ] First card @{2030-01-10} ^first');
    expect(saved.match(/\^first/g)).toHaveLength(1);
    expect(saved).not.toContain('"type":"edited"');
  });

  it('keeps a conflicting draft focused until Escape and allows a fresh edit', async () => {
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
    const conflict = 'This card was changed elsewhere. Your changes were not saved.';
    await browser.$('.notice*=' + conflict).waitForDisplayed();
    await expectEventually(() => input.isFocused(), true);
    await expectEventually(() => input.getText(), 'Draft First card');
    expect(await readFile(path)).toBe(newer);

    // Typing again must not silently rebase this draft onto the newer card.
    await browser.keys('End');
    await browser.keys(' v2');
    await expectEventually(() => input.getText(), 'Draft First card v2');
    await browser.keys('Enter');
    await expectEventually(() => input.isFocused(), true);
    await expectEventually(() => input.getText(), 'Draft First card v2');
    // With Tasks installed, Escape dismisses its suggestions before it reaches CodeMirror.
    if (process.env.E2E_TASKS_DIR) {
      await browser.keys(' ');
      const suggestions = browser.$('.suggestion-container');
      await suggestions.waitForDisplayed();
      await suggestions.waitForStable();
      await browser.keys('Escape');
      await suggestions.waitForDisplayed({ reverse: true });
      await expectEventually(() => input.isFocused(), true);
    }
    await browser.keys('Escape');
    await expectEventually(() => cardTitles(0), ['External edit', 'Updated neighbor']);
    expect(await readFile(path)).toBe(newer);

    // Re-enter the same card without remounting the board to check the draft was cleared.
    await (await card(0, 'External edit')).$(cls('item-title')).doubleClick();
    const fresh = await lane(0).$(cls('item-input') + ' .cm-content');
    await browser.waitUntil(() => fresh.isFocused());
    await expectEventually(() => fresh.getText(), 'External edit');
    await browser.keys('Home');
    await browser.keys('Fresh ');
    await browser.keys('Enter');
    const saved = await waitForFile(path, (md) => md.includes('[ ] Fresh External edit'));
    expect(saved).toContain('[ ] Updated neighbor');
    expect(saved).not.toContain('Draft');
    expect(saved.match(/"type":"edited"/g)).toHaveLength(1);
  });

  it('keeps the first pane editable when a second pane saves the same card', async () => {
    await openBoard(path);
    await browser.executeObsidian(async ({ app }, file) => {
      await app.workspace.getLeaf('split').openFile(app.vault.getFileByPath(file));
    }, path);
    // The board has three lanes in each pane.
    for (const index of [0, 3]) {
      await expectEventually(() => cardTitles(index), ['First card', 'Second card #tag']);
      await (await card(index, 'First card')).$(cls('item-title')).doubleClick();
      const input = await lane(index).$(cls('item-input') + ' .cm-content');
      await browser.waitUntil(() => input.isFocused());
      await browser.keys('Home');
      await browser.keys(index === 0 ? 'Draft ' : 'Saved ');
    }
    await browser.keys('Enter');
    const saved = await waitForFile(path, (md) => md.includes('[ ] Saved First card'));
    const draft = await lane(0).$(cls('item-input') + ' .cm-content');
    await draft.click();
    await browser.keys('Enter');
    await expectEventually(() => draft.isFocused(), true);
    await expectEventually(() => draft.getText(), 'Draft First card');
    await browser.keys('Escape');
    await expectEventually(() => cardTitles(0), ['Saved First card', 'Second card #tag']);
    expect(await readFile(path)).toBe(saved);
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
