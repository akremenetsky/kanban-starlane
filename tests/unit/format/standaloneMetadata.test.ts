import { toggleCardDone } from 'src/components/Item/cardActions';
import { convertLegacyBoard } from 'src/parsers/legacy';
import { getBoardModifiers } from 'src/state/boardModifiers';
import { describe, expect, it } from 'vitest';

import { restoreCard } from '../../../packages/core/src/archive';
import { changeStatus, readBoard } from '../../../packages/core/src/board';
import { readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const clock = () => new Date(0);
const request = { blockId: 'k3f9a2', done: true, operationId: 'one', actor: 'test' };
function modifiers({ view, stateManager }: Awaited<ReturnType<typeof loadBoard>>) {
  return getBoardModifiers(
    view as unknown as Parameters<typeof getBoardModifiers>[0],
    stateManager
  );
}

describe('standalone metadata preservation', () => {
  it.each([
    ['card-relations', 'k3f9a2'],
    ['card-epics', 'k3f9a2'],
    ['linked-lanes', 'own2'],
  ])('round trips the same local completion in %s', async (file, blockId) => {
    const source = readFixture('boards/' + file + '.md');
    const ui = await loadBoard(source);
    const lane = ui.board.children.findIndex((l) =>
      l.children.some((i) => i.data.blockId === blockId)
    );
    const cards = ui.board.children[lane].children;
    const index = cards.findIndex((i) => i.data.blockId === blockId);
    toggleCardDone(ui.stateManager, modifiers(ui), cards[index], [lane, index]);
    const changed = changeStatus(source, { ...request, blockId }, clock);
    const next = await loadBoard(changed);
    expect(next.toMarkdown()).toBe(changed);
    const plugin = await loadBoard(ui.toMarkdown());
    for (const current of [plugin, next]) {
      expect(current.board.children[lane].children[index].data.checked).toBe(true);
      expect(current.board.data.history[blockId].map((e) => e.type)).toEqual(['checked']);
    }
    const footer = source.slice(source.indexOf('%% kanban-starlane:'));
    expect(changed.endsWith(footer)).toBe(true);
    expect(next.board.data.relations).toEqual(plugin.board.data.relations);
    expect(next.board.data.epics).toEqual(plugin.board.data.epics);
    expect(next.board.data.settings).toEqual(plugin.board.data.settings);
    if (file === 'linked-lanes')
      expect(() => changeStatus(source, request, clock)).toThrow('Invalid or ambiguous request');
  });

  it.each(['epics', 'relations', 'history'] as const)(
    'preserves unreadable %s and refuses unverifiable history',
    async (kind) => {
      const source = readFixture('boards/card-' + kind + '.md').replace(
        /\n\{\n[\s\S]*?\n\}\n/,
        '\n{broken}\n'
      );
      const host = await loadBoard(source);
      expect(host.board.data[`${kind}Raw`]).toBe('{broken}');
      expect(host.toMarkdown()).toBe(source);
      expect(readBoard(source).source).toBe(source);
      if (kind === 'history') {
        expect(() => changeStatus(source, request, clock)).toThrow('Cannot verify history');
        return;
      }
      const changed = changeStatus(source, request, clock);
      const next = await loadBoard(changed);
      expect(next.board.data[`${kind}Raw`]).toBe('{broken}');
      expect(next.toMarkdown()).toBe(changed);
    }
  );

  it('requires explicit plugin migration of legacy identifiers', async () => {
    const source = readFixture('boards/completion-rules.md');
    const legacy = source
      .replace('kanban-starlane: board', 'kanban-plugin: board')
      .replace('kanban-starlane:settings', 'kanban:settings')
      .replace('"kanban-starlane":', '"kanban-plugin":');
    expect(() => changeStatus(legacy, request, clock)).toThrow('Not a Starlane board');
    const migrated = convertLegacyBoard(legacy);
    expect(migrated).toBe(source);
    expect(readBoard(migrated).source).toBe((await loadBoard(migrated)).toMarkdown());
  });

  it('recognizes an unfinished card archived by the plugin and retains its links', async () => {
    const host = await loadBoard(readFixture('boards/card-relations.md'));
    modifiers(host).archiveItem([0, 1], host.stateManager.state.children[0].children[1].id);
    const saved = host.toMarkdown();
    const card = readBoard(saved).cards.find((c) => c.id === request.blockId);
    expect(card).toMatchObject({ archived: true, mark: ' ' });
    expect(() => changeStatus(saved, request, clock)).toThrow('Requires host integration');
    const next = await loadBoard(saved);
    expect(next.board.data.relations).toEqual(host.board.data.relations);
    expect(next.toMarkdown()).toBe(saved);

    const result = restoreCard(next.board, {
      boardId: next.board.id,
      card: { blockId: request.blockId },
      laneId: next.board.children[1].id,
      slot: 0,
    });
    expect(result).toBeDefined();
    next.stateManager.setState((b) => ({
      ...b,
      children: result.lanes,
      data: { ...b.data, archive: result.archive },
    }));
    const restored = await loadBoard(next.toMarkdown());
    expect(restored.board.children[1].children[0].data).toMatchObject({
      blockId: request.blockId,
      checkChar: ' ',
      titleRaw: 'Export to CSV',
    });
    expect(restored.board.data.relations).toEqual(host.board.data.relations);
    expect(restored.board.data.history[request.blockId].map((e) => e.type)).toEqual([
      'archived',
      'restored',
    ]);
    expect(restored.toMarkdown()).toBe(next.toMarkdown());
  });
});
