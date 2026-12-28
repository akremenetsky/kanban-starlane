import { browser, expect } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';

import {
  card,
  cardTitles,
  expectEventually,
  openBoard,
  readFile,
  resetWorkspace,
  waitForFile,
} from '../helpers';

const owner = 'Boards/Work.md',
  display = 'Boards/Linked.md';

for (const { complete, target, expected } of [
  { complete: '', target: 'B', expected: 'A' },
  { complete: 'B', target: 'B', expected: 'B' },
  { complete: 'BC', target: 'C', expected: 'C' },
  { complete: 'BC', target: '', expected: 'A' },
]) {
  it(
    'routes a linked checkbox through its owner with completing lists ' +
      (complete || 'none') +
      ' and destination ' +
      (target || 'off'),
    async () => {
      await resetWorkspace();
      await obsidianPage.resetVault();
      await browser.executeObsidian(
        async ({ app }, owner, display, complete, target) => {
          await app.vault.process(app.vault.getFileByPath(owner), (md) => {
            for (const name of complete)
              md = md.replace('## ' + name, '## ' + name + '\n\n**Complete**');
            return md
              .replace('D2_A_0', 'D2_A_0 ^routing')
              .replace('"board-color"', '"completion-destination":"' + target + '","board-color"');
          });
          // A conflicting destination on the viewing board must have no effect.
          await app.vault.process(app.vault.getFileByPath(display), (md) =>
            md
              .replace('## B', '## B\n\n**Complete**')
              .replace('"linked-lanes"', '"completion-destination":"B","linked-lanes"')
          );
        },
        owner,
        display,
        complete,
        target
      );
      const original = await readFile(display);
      await openBoard(display);
      await expectEventually(() => cardTitles(0), ['D1_A_0', 'D1_A_1', 'D2_A_0', 'D2_A_1']);
      await (await card(0, 'D2_A_0')).$('input[type=checkbox]').click();
      const saved = await waitForFile(owner, (md) => md.includes('[x] D2_A_0 ^routing'));
      expect(saved.split('[x] D2_A_0')[0].split('## ').pop()[0]).toBe(expected);
      expect(saved.match(/\^routing/g)).toHaveLength(1);
      expect(saved.match(/"type":"checked"/g)).toHaveLength(1);
      expect(saved.match(/"type":"moved"/g) ?? []).toHaveLength(expected === 'A' ? 0 : 1);
      await resetWorkspace();
      expect(await readFile(display)).toBe(original);
      await openBoard(owner);
      const moved = await card('ABC'.indexOf(expected), 'D2_A_0');
      expect(await moved.$('input[type=checkbox]').isSelected()).toBe(true);
      expect(await readFile(owner)).toBe(saved);
    }
  );
}
