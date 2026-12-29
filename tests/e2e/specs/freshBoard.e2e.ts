import { browser, expect } from '@wdio/globals';

import { createBoard, files, reloadWindow, skipTour } from '../freshVault';
import { cls, lane, waitForFile } from '../helpers';

for (const locale of ['en', 'ru'] as const) {
  it(
    'keeps ordinary boards usable after skipping the first invitation (' + locale + ')',
    async () => {
      await skipTour(locale);
      await reloadWindow();
      const ru = locale === 'ru';
      const path = await createBoard(ru ? 'Покупки' : 'Shopping', ru ? 'Хлеб' : 'Bread');
      expect(path).toBe(ru ? 'Безымянная Kanban-доска.md' : 'Untitled Kanban.md');
      expect(await browser.$('.modal-container').isExisting()).toBe(false);
      const card = lane(0).$(cls('item'));
      await card.waitForStable();
      await card.moveTo();
      expect(await card.$('[data-action="done"]').getAttribute('aria-label')).toBe(
        ru ? 'Отметить выполненной' : 'Mark as done'
      );
      await card.$('[data-action="done"]').click();
      await waitForFile(path, (md) => md.includes(ru ? '- [x] Хлеб' : '- [x] Bread'));
      expect(await files()).toEqual([path]);
    }
  );
}
