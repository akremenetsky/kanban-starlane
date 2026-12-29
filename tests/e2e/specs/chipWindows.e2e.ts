import { browser, expect } from '@wdio/globals';

import { cls, expectEventually, resetWorkspace } from '../helpers';

const BOARD = 'Boards/Overflow.md';

describe('Chip windows', () => {
  // Preserve installed plugins for the language reload in this disposable vault.
  for (const [locale, label] of [
    ['en', 'More card details'],
    ['ru', 'Другие сведения о карточке'],
  ]) {
    it(`supports keyboard and touch overflow in a separate window (${locale})`, async () => {
      if (locale === 'ru') {
        await resetWorkspace();
        await browser.execute(() => localStorage.setItem('language', 'ru'));
        await browser.refresh();
        await browser.waitUntil(
          () =>
            browser.execute(() => typeof Reflect.get(window, 'wdioObsidianService') === 'function'),
          { timeout: 15000 }
        );
      }
      await browser.executeObsidian(
        ({ app }) => new Promise<void>((resolve) => app.workspace.onLayoutReady(() => resolve()))
      );
      await resetWorkspace();
      await browser.waitUntil(() =>
        browser.executeObsidian(
          ({ app }, board) =>
            !!app.metadataCache.getFileCache(app.vault.getFileByPath(board))?.frontmatter?.[
              'kanban-starlane'
            ],
          BOARD
        )
      );
      const main = await browser.getWindowHandle();
      const handles = await browser.getWindowHandles();
      await browser.executeObsidian(async ({ app }, board) => {
        await app.workspace.openPopoutLeaf().openFile(app.vault.getFileByPath(board));
      }, BOARD);
      const popout = await browser.waitUntil(async () =>
        (await browser.getWindowHandles()).find((h) => !handles.includes(h))
      );
      await browser.switchToWindow(popout);
      try {
        const more = browser.$(cls('item-chip-more'));
        await more.waitForDisplayed();
        expect(await more.getAttribute('aria-label')).toBe(label);
        for (const theme of ['theme-light', 'theme-dark']) {
          await browser.execute((theme) => {
            document.body.classList.remove('theme-dark', 'theme-light');
            document.body.classList.add(theme);
          }, theme);
          await expectEventually(
            async () => (await more.getCSSProperty('visibility')).value,
            'visible'
          );
          await more.waitForStable();
          await browser.execute((el) => el.focus(), await more.getElement());
          await expectEventually(() => more.isFocused(), true);
          await browser.keys('Enter');
          const size = browser.$(cls('item-chip-popover') + ' [data-chip="size"]');
          await size.waitForDisplayed();
          await expectEventually(() => size.isFocused(), true);
          await browser.keys('Escape');
          await expectEventually(() => more.isFocused(), true);
          await browser
            .action('pointer', { parameters: { pointerType: 'touch' } })
            .move({ origin: await more.getElement() })
            .down()
            .up()
            .perform();
          await size.waitForDisplayed();
          await browser.keys('Escape');
          await size.waitForExist({ reverse: true });
          expect(await browser.$(cls('item-input')).isExisting()).toBe(false);
        }
      } finally {
        await browser.switchToWindow(main);
        await browser.executeObsidian(({ app }) => {
          app.workspace.iterateRootLeaves((leaf) => {
            if (leaf.view.containerEl.ownerDocument !== document) leaf.detach();
          });
        });
      }
    });
  }
});
