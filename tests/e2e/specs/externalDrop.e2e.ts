import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import { card, openBoard, readFile, resetWorkspace, waitForFile } from '../helpers';

const path = 'Boards/Basic.md';

it('drops external text before a card without taking its block ID when history is off', async () => {
  await resetWorkspace();
  await obsidianPage.resetVault();
  const source = (await readFile(path))
    .replace('First card', 'First card ^taken1')
    .replace('"show-checkboxes":true', '"show-checkboxes":true,"card-history":false');
  await browser.executeObsidian(
    ({ app }, path, md) => app.vault.modify(app.vault.getFileByPath(path), md),
    path,
    source
  );
  await openBoard(path);
  const target = await card(0, 'First card');
  await target.waitForStable();
  await browser.execute(async (el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/plain', 'Imported ^taken1');
    const send = (type: string) =>
      el.dispatchEvent(
        new DragEvent(type, {
          bubbles: true,
          cancelable: true,
          view: window,
          dataTransfer,
          clientX: rect.x + rect.width / 2,
          clientY: rect.y + rect.height / 2,
        })
      );
    // The sort manager enters the list after a debounce, independently of frame rate.
    const deadline = performance.now() + 3000;
    while (!el.closest('.is-sorting')) {
      if (performance.now() >= deadline) throw Error('List did not accept the drag');
      send('dragover');
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
    }
    send('drop');
  }, target);
  const saved = await waitForFile(path, (text) => text.includes('Imported'));
  expect(saved).toMatch(/- \[ \] Imported \^[a-z0-9]{6}\n- \[ \] First card \^taken1/);
  expect(saved.match(/\^taken1/g)).toHaveLength(1);
  expect(saved).not.toContain('kanban-starlane:history');
});
