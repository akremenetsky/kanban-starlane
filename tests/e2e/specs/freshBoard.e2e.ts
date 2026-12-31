import { browser, expect } from '@wdio/globals';

import {
  createBoard,
  files,
  freshVault,
  reloadWindow,
  skipTour,
  tap,
  waitForStarlane,
} from '../freshVault';
import { card, cls, lane, openBoard, readFile, resetWorkspace, waitForFile } from '../helpers';

for (const locale of ['en', 'ru'] as const) {
  it(
    'keeps ordinary boards usable after skipping the first invitation (' + locale + ')',
    async () => {
      await skipTour(locale);
      await reloadWindow();
      const ru = locale === 'ru';
      const title = ru ? 'Хлеб' : 'Bread';
      const path = await createBoard(ru ? 'Покупки' : 'Shopping', title);
      expect(path).toBe(ru ? 'Безымянная Kanban-доска.md' : 'Untitled Kanban.md');
      expect(await browser.$('.modal-container').isExisting()).toBe(false);
      const item = lane(0).$(cls('item'));
      await item.waitForStable();
      await item.moveTo();
      expect(await item.$('[data-action="done"]').getAttribute('aria-label')).toBe(
        ru ? 'Отметить выполненной' : 'Mark as done'
      );
      await item.$('[data-action="done"]').click();
      const saved = await waitForFile(path, (md) => md.includes('- [x] ' + title));
      await resetWorkspace();
      await browser.reloadObsidian({ plugins: ['kanban-starlane'] });
      await waitForStarlane();
      await openBoard(path);
      expect(
        await (await card(0, title)).$('[data-action="done"]').getAttribute('aria-pressed')
      ).toBe('true');
      expect(await browser.$('.modal-container').isExisting()).toBe(false);
      expect(await readFile(path)).toBe(saved);
      expect(await files()).toEqual([path]);
    }
  );
}

it('skips the invitation by touch and reopens a new board in desktop mobile emulation', async () => {
  const invitation = await freshVault('en', true);
  await tap(await invitation.$('button=Skip tour'));
  await invitation.waitForExist({ reverse: true });
  expect(await files()).toEqual([]);
  const path = await createBoard('Shopping', 'Bread', true);
  await resetWorkspace();
  await browser.reloadObsidian({ plugins: ['kanban-starlane'] });
  await waitForStarlane();
  expect(await browser.executeObsidian(({ obsidian }) => obsidian.Platform.isMobile)).toBe(true);
  await openBoard(path);
  expect(await (await card(0, 'Bread')).isDisplayed()).toBe(true);
  expect(await browser.$('.modal-container').isExisting()).toBe(false);
  expect(await files()).toEqual([path]);
});
