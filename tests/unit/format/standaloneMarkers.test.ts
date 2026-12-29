import { allTranslations } from 'src/lang/helpers';
import { describe, expect, it } from 'vitest';

import { changeStatus, readBoard } from '../../../packages/core/src/board';
import { readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const fixture = readFixture('boards/completion-rules.md');
const command = { blockId: 's9p1ke', done: true, actor: 'test', operationId: 'archive' };

describe('standalone archive boundaries', () => {
  for (const title of allTranslations('Archive')) {
    it('protects archived cards under ' + title, async () => {
      const source = fixture.replace('## Archive', '## ' + title);
      const { board } = await loadBoard(source);
      const parsed = readBoard(source);
      expect(board.data.archive.map((item) => item.data.blockId)).toEqual([command.blockId]);
      expect(parsed.cards.filter((item) => item.archived).map((item) => item.id)).toEqual([
        command.blockId,
      ]);
      expect(parsed.source).toBe(source);
      expect(() => changeStatus(source, command, () => new Date(0))).toThrow(
        'Requires host integration'
      );
    });
  }

  it.each(['# **Archive**', '### Archive', '## Archive ##'])(
    'reads the heading text in %s',
    async (heading) => {
      const source = fixture.replace('## Archive', heading);
      const { board } = await loadBoard(source);
      expect(board.data.archive).toHaveLength(1);
      expect(() => changeStatus(source, command, () => new Date(0))).toThrow(
        'Requires host integration'
      );
    }
  );

  it('requires a thematic break immediately before the heading', async () => {
    const source = fixture.replace('## Archive', 'A separate paragraph.\n\n## Archive');
    const { board } = await loadBoard(source);
    expect(board.data.archive).toHaveLength(0);
    expect(readBoard(source).cards.find((c) => c.id === command.blockId)?.archived).toBe(false);
    expect(changeStatus(source, command, () => new Date(0))).toContain('[x] Old spike');
  });
});
