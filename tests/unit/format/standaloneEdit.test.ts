import { getBoardModifiers } from 'src/state/boardModifiers';
import { expect, it } from 'vitest';

import { prepareWriteCommand } from '../../../packages/core/src/statusCommand';
import { readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

it.each([
  ['card-history', 'Write report', 'k3f9a2', 0, 0],
  ['card-relations', 'Export to CSV', 'k3f9a2', 0, 1],
  ['card-epics', 'Design the importer #size/L', 'd4s1gn', 1, 0],
  ['linked-lanes', 'Second own card', 'own2', 1, 1],
] as const)(
  'matches a desktop text change and preserves %s after reload',
  async (fixture, expectedTitle, blockId, lane, index) => {
    const source = readFixture('boards/' + fixture + '.md');
    const board = 'Example.md';
    const revision = 'before';
    const title = 'Обновить #size/M';
    const actor = 'local';
    const operationId = 'first-edit';
    const result = prepareWriteCommand(
      { board, source, revision },
      { action: 'edit', board, revision, blockId, operationId, title, expectedTitle },
      { actor, profile: 'autonomous', boards: [board] },
      () => new Date('2026-12-30T12:00:00Z')
    );
    const ui = await loadBoard(source);
    const original = ui.board.children[lane].children[index];
    getBoardModifiers(
      ui.view as unknown as Parameters<typeof getBoardModifiers>[0],
      ui.stateManager
    ).editItemText([lane, index], original, title);

    const next = await loadBoard(result.source);
    expect(next.toMarkdown()).toBe(result.source);
    expect(next.board.children[lane].children[index].data).toMatchObject({
      blockId,
      titleRaw: title,
      checkChar: original.data.checkChar,
    });
    const event = next.board.data.history[blockId].at(-1);
    expect(event).toEqual({ type: 'edited', actor, operationId, at: '2026-12-30T12:00:00+00:00' });
    const local = ui.board.data.history[blockId].at(-1);
    expect(local).toEqual({ type: 'edited', at: expect.any(String) });
    expect(result.source.replace(JSON.stringify(event), JSON.stringify(local))).toBe(
      ui.toMarkdown()
    );
  }
);
