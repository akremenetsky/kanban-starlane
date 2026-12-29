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

describe('standalone completion markers', () => {
  const complete = { ...command, blockId: 'k3f9a2', operationId: 'complete' };
  for (const marker of [
    ...Array.from(allTranslations('Complete'), (text) => '**' + text + '**'),
    '*Выполнено*',
    'Complete',
  ]) {
    it('moves a multiline card once under ' + marker, async () => {
      const source = fixture
        .replace('**Complete**', marker)
        .replace(' ^k3f9a2', ' ^k3f9a2\n    detail\n    - nested');
      const { board } = await loadBoard(source);
      expect(board.children[1].data.shouldMarkItemsComplete).toBe(true);
      expect(readBoard(source).lanes[1].shouldMarkItemsComplete).toBe(true);
      const changed = changeStatus(source, complete, () => new Date(0));
      expect(changed).toContain(
        marker + '\n- [x] Parse CSV #size/M ^k3f9a2\n    detail\n    - nested\n- [x] Design'
      );
      const { board: next } = await loadBoard(changed);
      expect(next.children[1].children[0].data.blockId).toBe(complete.blockId);
      expect(next.data.history[complete.blockId].map((event) => event.type)).toEqual([
        'moved',
        'checked',
      ]);
      expect(next.data.epics).toEqual(board.data.epics);
      expect(changeStatus(changed, complete, () => new Date(1), false)).toBe(changed);
    });
  }
  it('keeps a description following a translated marker outside the moved card', async () => {
    const source = fixture
      .replace('**Complete**', '**Выполнено**\n\nKeep this description')
      .replace(/\n/g, '\r\n');
    const changed = changeStatus(source, complete, () => new Date(0));
    expect(changed).toContain('**Выполнено**\r\n\r\nKeep this description\r\n- [x] Parse');
    const { board } = await loadBoard(changed);
    expect(board.children[1].data.description).toBe('Keep this description');
    expect(board.children[1].children[0].data.blockId).toBe(complete.blockId);
  });
  it.each([
    '**Complete**\nMore description',
    'Ordinary description\n\n- [ ] Other\n\n**Complete**',
  ])('ignores non-marker text %s', async (paragraph) => {
    const source = fixture.replace('**Complete**', paragraph);
    const { board } = await loadBoard(source);
    expect(board.children[1].data.shouldMarkItemsComplete).toBe(false);
    expect(readBoard(source).lanes[1].shouldMarkItemsComplete).toBeFalsy();
    expect(changeStatus(source, complete, () => new Date(0))).toContain(
      '[x] Parse CSV #size/M ^k3f9a2\n- [ ] Map fields'
    );
  });
});
