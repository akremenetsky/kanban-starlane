import { removeEntity } from 'src/dnd/util/data';
import { projectCardLinks } from 'src/state/crossBoardIndex';
import { transferBetweenBoards, transferBoardCard } from 'src/state/linkedMove';
import { expect, it, vi } from 'vitest';

import { board, readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const sourceText = readFixture('boards/card-epics.md');
const targetText = board('kanban-starlane: board', '## Work\n\n- [ ] Task');
const epic = { board: 'Source.md', id: 'ep1mpt' };
const member = { board: 'Unavailable.md', id: 'outside' };
const destination = 'Target.md';
const reserved = { board: destination, id: epic.id };

async function setup(sourceMd = sourceText, targetMd = targetText) {
  const source = await loadBoard(sourceMd, { path: epic.board });
  const target = await loadBoard(targetMd, { path: destination });
  projectCardLinks(
    {
      relations: [{ from: member, to: reserved, type: 'blocks' }],
      memberships: [{ epic, member }],
    },
    new Map([
      [epic.board, source.board],
      [destination, target.board],
    ])
  );
  const transferred = vi.fn(async () => {});
  source.stateManager.onTransfer = transferred;
  const move = () =>
    transferBoardCard(
      source.stateManager,
      target.stateManager,
      [0, 0],
      [0, 0],
      source.board.children[0].children[0]
    );
  function unchanged() {
    expect(source.app.vault.writes).toEqual([]);
    expect(target.app.vault.writes).toEqual([]);
    expect(transferred).not.toHaveBeenCalled();
  }
  return { source, target, transferred, move, unchanged };
}

it('moves the epic color under the final free ID, without local members, even when the remote member is unavailable', async () => {
  const { source, target, transferred, move } = await setup();
  expect(await move()).toBe(true);
  const saved = await loadBoard(target.app.vault.contents.get(destination));
  const id = saved.board.children[0].children[0].data.blockId;
  expect(id).toBeTruthy();
  expect(id).not.toBe(epic.id);
  expect(saved.board.data.epics).toEqual({ [id]: { color: 'green', cards: [] } });
  expect(transferred).toHaveBeenCalledWith(destination, new Map([[epic.id, id]]));
  const remaining = await loadBoard(source.app.vault.contents.get(epic.board));
  expect(remaining.board.data.epics?.[epic.id]).toBeUndefined();
  expect(remaining.board.children[0].children[0].data.blockId).toBe('k3f9a2');
});

it('does not overwrite another local epic during transfer', async () => {
  const { target, move } = await setup(sourceText, sourceText);
  const old = target.board.data.epics.ep1mpt;
  expect(await move()).toBe(true);
  const saved = await loadBoard(target.app.vault.contents.get(destination));
  const id = saved.board.children[0].children[0].data.blockId;
  expect(saved.board.data.epics).toEqual({ ep1mpt: old, [id]: { color: 'green', cards: [] } });
});

it.each([
  ['an ambiguous source ID in the archive', sourceText.replace('^s9p1ke', '^ep1mpt'), targetText],
  ['an unreadable source epic', sourceText.replace('"cards":', 'broken:'), targetText],
  [
    'a missing source epic',
    board('kanban-starlane: board', '## Work\n\n- [ ] Task ^ep1mpt'),
    targetText,
  ],
  ['an unreadable target epic', sourceText, sourceText.replace('"cards":', 'broken:')],
])('refuses %s before either board is saved', async (_, sourceMd, targetMd) => {
  const { move, unchanged } = await setup(sourceMd, targetMd);
  expect(await move()).toBe(false);
  unchanged();
});

it.each([
  ['a dangling link on the target', epic.id],
  ['another arrival', 'k3f9a2'],
])('refuses an entire lane if its final ID collides with %s', async (_, id) => {
  const { source, target, unchanged } = await setup(
    sourceText,
    targetText.replace('{"kanban-starlane"', '{"card-history":false,"kanban-starlane"')
  );
  const lane = source.board.children[0];
  const [owner, ...rest] = lane.children;
  const copy = { ...lane, children: [{ ...owner, data: { ...owner.data, blockId: id } }, ...rest] };
  expect(
    await transferBetweenBoards(
      source.stateManager,
      target.stateManager,
      lane,
      (current) => ({ ...current, children: [...current.children, copy] }),
      (current) => removeEntity(current, [0])
    )
  ).toBe(false);
  unchanged();
});
