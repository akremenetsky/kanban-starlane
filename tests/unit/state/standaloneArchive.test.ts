import { getBoardModifiers } from 'src/state/boardModifiers';
import type { KanbanView } from 'src/view/KanbanView';
import { expect, it } from 'vitest';

import { restoreCard } from '../../../packages/core/src/archive';
import { prepareWriteCommand } from '../../../packages/core/src/statusCommand';
import { board } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const target = { board: 'Board.md', blockId: 'report', revision: 'before' };
const policy = { actor: 'secretary', profile: 'autonomous' as const, boards: [target.board] };
const clock = () => new Date('2026-12-30T12:00:00Z');

it.each([true, false])(
  'matches desktop creation and removal of the archive section with history %s',
  async (record) => {
    const host = await loadBoard(
      board(
        'kanban-starlane: board',
        '## Review\n\n- [x] Report ^report\n    Detail',
        JSON.stringify({ 'kanban-starlane': 'board', 'card-history': record })
      )
    );
    const source = host.toMarkdown();
    const archived = prepareWriteCommand(
      { ...target, source },
      { ...target, action: 'archive', operationId: 'store' },
      policy,
      clock
    ).source;
    const mods = getBoardModifiers(host.view as unknown as KanbanView, host.stateManager);
    mods.archiveItem([0, 0], host.board.children[0].children[0].id);
    const reloaded = await loadBoard(archived);
    expect(reloaded.toMarkdown()).toBe(archived);
    expect(reloaded.board.data.archive[0].data).toMatchObject({
      titleRaw: 'Report\nDetail',
      checkChar: 'x',
      blockId: target.blockId,
    });
    function compareWithDesktop(
      desktop: typeof host,
      markdown: string,
      type: 'archived' | 'restored',
      operationId: string
    ) {
      if (!record) return expect(markdown).toBe(desktop.toMarkdown());
      const event = { type, lane: 'Review' };
      const local = desktop.board.data.history.report.at(-1);
      expect(local).toEqual({ ...event, at: expect.any(String) });
      const receipt = {
        at: '2026-12-30T12:00:00+00:00',
        ...event,
        actor: policy.actor,
        operationId,
      };
      expect(markdown).toBe(
        desktop.toMarkdown().replace(JSON.stringify(local), JSON.stringify(receipt))
      );
    }
    compareWithDesktop(host, archived, 'archived', 'store');

    const restored = prepareWriteCommand(
      { ...target, source: archived },
      { ...target, action: 'restore', destination: 'Review', operationId: 'return' },
      policy,
      clock
    ).source;
    const next = restoreCard(reloaded.board, {
      boardId: reloaded.board.id,
      card: { blockId: target.blockId },
      laneId: reloaded.board.children[0].id,
      slot: 0,
    });
    reloaded.stateManager.setState((b) => ({
      ...b,
      children: next.lanes,
      data: { ...b.data, archive: next.archive },
    }));
    expect(restored).not.toContain('## Archive');
    expect((await loadBoard(restored)).toMarkdown()).toBe(restored);
    if (!record) expect(restored).toBe(source);
    compareWithDesktop(reloaded, restored, 'restored', 'return');
  }
);
