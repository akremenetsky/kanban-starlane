import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  cardTitles,
  cls,
  expectEventually,
  lane,
  laneTitles,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

const path = 'Boards/Basic.md';

async function startEdit(field: 'title' | 'description') {
  const text = lane(0).$(cls('lane-' + field + '-text'));
  await text.waitForDisplayed();
  await text.doubleClick();
  const input = lane(0).$(cls('lane-' + field) + ' .cm-content');
  await browser.waitUntil(() => input.isFocused());
  await browser.keys(['Control', 'a']);
  await browser.keys('Draft');
  await expectEventually(() => input.getText(), 'Draft');
  return input;
}

describe('list editing', () => {
  beforeEach(async () => {
    await resetWorkspace();
    await obsidianPage.resetVault();
    await browser.executeObsidian(async ({ app }, file) => {
      await app.vault.process(app.vault.getFileByPath(file), (md) =>
        md.replace('## Todo', '## Todo\n\nCurrent work')
      );
    }, path);
    await openBoard(path);
    await expectEventually(laneTitles, ['Todo', 'Doing', 'Done']);
  });

  for (const field of ['title', 'description'] as const) {
    it('keeps the draft after a conflicting list ' + field + ' change', async () => {
      const input = await startEdit(field);
      const title = field === 'title' ? 'Incoming' : 'Todo';
      const description = field === 'description' ? 'New description' : 'Current work';
      await browser.executeObsidian(
        async ({ app }, file, heading, notes) => {
          await app.vault.process(app.vault.getFileByPath(file), (md) =>
            md
              .replace('## Todo\n\nCurrent work', '## ' + heading + '\n\n' + notes)
              .replace('- [ ] First card', '- [ ] New arrival ^new\n- [ ] First card')
          );
        },
        path,
        title,
        description
      );
      // Wait for the new version to reach the pane before submitting the old draft.
      await expectEventually(
        () => cardTitles(0),
        ['New arrival', 'First card', 'Second card #tag']
      );
      const newer = await readFile(path);
      await browser.keys('Enter');
      const conflict = 'This list was changed elsewhere. Your changes were not saved.';
      await browser.$('.notice*=' + conflict).waitForDisplayed();
      await expectEventually(() => input.isFocused(), true);
      await expectEventually(() => input.getText(), 'Draft');
      await browser.keys('Escape');
      await expectEventually(laneTitles, [title, 'Doing', 'Done']);
      await expectEventually(() => lane(0).$(cls('lane-description-text')).getText(), description);
      await resetWorkspace();
      expect(await readFile(path)).toBe(newer);
    });
  }

  it('renames a list without losing a new card or a different description', async () => {
    await startEdit('title');
    await browser.executeObsidian(async ({ app }, file) => {
      await app.vault.process(app.vault.getFileByPath(file), (md) =>
        md.replace('Current work', 'Updated description\n\n- [ ] New arrival ^new')
      );
    }, path);
    await expectEventually(() => cardTitles(0), ['New arrival', 'First card', 'Second card #tag']);
    await browser.keys('Enter');
    const saved = await waitForFile(path, (md) => md.includes('## Draft'));
    expect(saved).toContain('## Draft\n\nUpdated description\n\n- [ ] New arrival ^new');
    expect(saved).toContain('## Doing (2)');
  });

  it('includes a card added while the sort menu was open', async () => {
    await lane(0)
      .$(cls('lane-settings-button') + '[aria-label="More options"]')
      .click();
    const sort = browser.$('.menu-item-title=Sort by');
    await sort.waitForDisplayed();
    await browser.executeObsidian(async ({ app }, file) => {
      await app.vault.process(app.vault.getFileByPath(file), (md) =>
        md.replace('Second card #tag', 'Second card #tag\n- [ ] Arrival ^new')
      );
    }, path);
    await expectEventually(() => cardTitles(0), ['First card', 'Second card #tag', 'Arrival']);
    await sort.click();
    const byTitle = browser.$('.menu-item-title=Sort by card text');
    await byTitle.waitForDisplayed();
    await byTitle.click();
    await waitForFile(path, (md) => md.includes('- [ ] Arrival ^new\n- [ ] First card'));
    await resetWorkspace();
    await openBoard(path);
    await expectEventually(() => cardTitles(0), ['Arrival', 'First card', 'Second card #tag']);
  });

  it('opens the inserted title editor only in the pane that used the menu', async () => {
    await browser.executeObsidian(async ({ app }, file) => {
      await app.workspace.getLeaf('split').openFile(app.vault.getFileByPath(file));
    }, path);
    await expectEventually(laneTitles, ['Todo', 'Doing', 'Done', 'Todo', 'Doing', 'Done']);
    await lane(0)
      .$(cls('lane-settings-button') + '[aria-label="More options"]')
      .click();
    const menu = browser.$('.menu-item-title=Insert list before');
    await menu.waitForDisplayed();
    await menu.waitForStable();
    await menu.click();
    await expectEventually(() => browser.$$(cls('lane')).length, 8);
    const selector = cls('lane-title') + ' .cm-content';
    await lane(0).$(selector).waitForDisplayed();
    expect(await browser.$$(selector).length).toBe(1);
    await browser.waitUntil(() => lane(0).$(selector).isFocused());
    await browser.keys('Inbox');
    await browser.keys('Enter');
    await waitForFile(path, (md) => md.includes('## Inbox'));
    await expectEventually(laneTitles, [
      'Inbox',
      'Todo',
      'Doing',
      'Done',
      'Inbox',
      'Todo',
      'Doing',
      'Done',
    ]);
  });

  it('inserts lists on both sides of the same list and keeps the order after reopening', async () => {
    // Obsidian can restore a leaf with only the file path after closing a split.
    await browser.executeObsidian(async ({ app }, file) => {
      const leaf = app.workspace.getLeaf(false);
      await leaf.setViewState({ type: leaf.view.getViewType(), state: { file } });
    }, path);
    for (const side of ['before', 'after']) {
      const anchor = side === 'before' ? 0 : 1;
      await lane(anchor)
        .$(cls('lane-settings-button') + '[aria-label="More options"]')
        .click();
      const menu = browser.$('.menu-item-title=Insert list ' + side);
      await menu.waitForDisplayed();
      await menu.waitForStable();
      await menu.click();
      // Resolve the lane by index only once the new list has displaced the old one.
      await expectEventually(() => browser.$$(cls('lane')).length, side === 'before' ? 4 : 5);
      const input = lane(side === 'before' ? 0 : 2).$(cls('lane-title') + ' .cm-content');
      await input.waitForDisplayed();
      await browser.waitUntil(() => input.isFocused());
      await browser.keys(side);
      await browser.keys('Enter');
      const saved = await waitForFile(path, (md) => md.includes('## ' + side + '\n'));
      expect(saved).toContain('## Doing (2)\n\n- [ ] In progress @{2024-03-05}');
    }
    await resetWorkspace();
    await openBoard(path);
    await expectEventually(laneTitles, ['before', 'Todo', 'after', 'Doing', 'Done']);
    await expectEventually(() => cardTitles(1), ['First card', 'Second card #tag']);
  });
});
