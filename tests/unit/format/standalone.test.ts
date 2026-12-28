import { describe, expect, it } from 'vitest';

import { changeStatus, readBoard } from '../../../packages/core/src/board';
import { listFixtures, readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

describe('standalone adapter parity', () => {
  for (const file of listFixtures('boards'))
    it(file, async () => {
      const md = readFixture(file);
      const { board, toMarkdown } = await loadBoard(md, {
        files: { 'Some Note.md': {}, 'image.png': {} },
      });
      const parsed = readBoard(md);
      expect(parsed.cards.map((t) => [t.archived, t.mark, t.id])).toEqual(
        [...board.children.flatMap((l) => l.children), ...board.data.archive].map((t) => [
          board.data.archive.includes(t),
          t.data.checkChar,
          t.data.blockId || undefined,
        ])
      );
      expect(parsed.source).toBe(toMarkdown());
    });
  it('reloads one recorded completion through Obsidian', async () => {
    const md = readFixture('boards/card-history.md');
    const cmd = { blockId: 'k3f9a2', done: true, actor: 'hermes', operationId: 'request-1' };
    const result = changeStatus(md, cmd, () => new Date('2026-12-28T12:00:00Z'));
    const { board, toMarkdown } = await loadBoard(result);
    expect(board.children[0].children[0].data.checked).toBe(true);
    expect(board.data.history.k3f9a2.slice(-1)[0]).toMatchObject({
      type: 'checked',
      actor: 'hermes',
    });
    expect(toMarkdown()).toBe(result);
  });
});
