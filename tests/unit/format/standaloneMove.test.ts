import { expect, it } from 'vitest';

import { prepareWriteCommand } from '../../../packages/core/src/statusCommand';
import { readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

it('reloads a manual move with a single receipt and stable epic membership', async () => {
  const source = readFixture('boards/card-epics.md').replace(
    '## Done',
    '## Doing (2)\n\nKeep this description.\n\n- [ ] Existing\n\n\n## Done'
  );
  const board = 'Example.md';
  const revision = 'before';
  const blockId = 'k3f9a2';
  const { board: before } = await loadBoard(source);
  const result = prepareWriteCommand(
    { board, source, revision },
    { action: 'move', board, revision, blockId, operationId: 'm1', destination: 'Doing' },
    { actor: 'local', profile: 'autonomous', boards: [board] },
    () => new Date(0)
  );
  const next = await loadBoard(result.source);
  expect(next.board.children[1].children[0].data).toMatchObject({ blockId, checkChar: ' ' });
  expect(next.board.children[1].data.description).toBe('Keep this description.');
  expect(next.board.data.epics).toEqual(before.data.epics);
  expect(next.board.data.history[blockId]).toEqual([
    {
      at: '1970-01-01T00:00:00+00:00',
      type: 'moved',
      from: 'Todo',
      to: 'Doing',
      actor: 'local',
      operationId: 'm1',
    },
  ]);
  expect(next.toMarkdown()).toBe(result.source);
});
