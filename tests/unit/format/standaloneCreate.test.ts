import { getBoardModifiers } from 'src/state/boardModifiers';
import { reservedBlockIds } from 'src/state/cardHistory';
import { expect, it } from 'vitest';

import { prepareWriteCommand } from '../../../packages/core/src/statusCommand';
import { readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const board = 'Example.md';
const revision = 'before';
const operationId = 'first-create';
const actor = 'local';
const title = 'Подготовить отчёт';

function create(source: string, destination: string, blockId: string) {
  return prepareWriteCommand(
    { board, source, revision },
    { action: 'create', board, revision, blockId, operationId, destination, title },
    { actor, profile: 'autonomous', boards: [board] },
    () => new Date(0)
  );
}

it.each([
  ['card-history', 'Todo'],
  ['card-history', 'Doing'],
  ['card-epics', 'Todo'],
  ['card-relations', 'Todo'],
])('matches a desktop insertion in %s / %s after reload', async (file, destination) => {
  const source = readFixture('boards/' + file + '.md');
  const blockId = 'new123';
  const result = create(source, destination, blockId);
  const next = await loadBoard(result.source);
  expect(next.toMarkdown()).toBe(result.source);
  const lane = next.board.children.findIndex((l) => l.data.title === destination);
  expect(next.board.children[lane].children[0].data).toMatchObject({
    blockId,
    titleRaw: title,
    checkChar: ' ',
  });
  const creation = next.board.data.history[blockId];
  expect(creation).toEqual([
    { type: 'created', at: '1970-01-01T00:00:00+00:00', lane: destination, actor, operationId },
  ]);

  const ui = await loadBoard(source);
  const mods = getBoardModifiers(
    ui.view as unknown as Parameters<typeof getBoardModifiers>[0],
    ui.stateManager
  );
  mods.prependItems([lane, 0], [ui.stateManager.getNewItem(title + ' ^' + blockId, ' ')]);
  const local = ui.board.data.history[blockId];
  expect(local).toEqual([{ type: 'created', at: expect.any(String), lane: destination }]);
  // Only the time and attribution are specific to each host.
  expect(result.source.replace(JSON.stringify(creation), JSON.stringify(local))).toBe(
    ui.toMarkdown()
  );
});

it('refuses a target duplicated by a heading with a Markdown block ID', async () => {
  const source = readFixture('boards/card-history.md').replace('## Doing', '## Todo ^listid');
  const host = await loadBoard(source);
  expect(host.board.children.map((lane) => lane.data.title)).toEqual(['Todo', 'Todo']);
  expect(() => create(source, 'Todo', 'new123')).toThrow();
});

it.each(['card-history', 'card-relations', 'card-epics'])(
  'refuses all IDs reserved by the plugin in %s even after manual removal',
  async (file) => {
    const source = readFixture('boards/' + file + '.md')
      .replace(/^- \[.\] .* \^[a-z0-9]+\n/gm, '')
      .replace('"kanban-starlane":"board"', '"kanban-starlane":"board","card-history":false');
    const host = await loadBoard(source);
    const reserved = reservedBlockIds(host.board);
    expect(reserved.size).toBeGreaterThan(1);
    expect(create(source, 'Todo', 'new123').source).toBe(
      source.replace('## Todo\n\n', '## Todo\n\n- [ ] ' + title + ' ^new123\n')
    );
    for (const id of reserved) expect(() => create(source, 'Todo', id)).toThrow();
  }
);
