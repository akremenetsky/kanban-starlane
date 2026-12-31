import * as ids from 'src/shared/ids';
import { getBoardModifiers } from 'src/state/boardModifiers';
import { epicOfMember } from 'src/state/cardEpics';
import { activeBlockers, wouldCreateBlockingCycle } from 'src/state/cardRelations';
import type { KanbanView } from 'src/view/KanbanView';
import { expect, it, vi } from 'vitest';

import { readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const epics = readFixture('boards/card-epics.md');
const relations = readFixture('boards/card-relations.md');
const blocks = { type: 'blocks', outgoing: true } as const;

async function setup(source: string) {
  const host = await loadBoard(source);
  const view = host.view as unknown as KanbanView;
  const manager = host.stateManager;
  const mods = getBoardModifiers(view, manager);
  const save = vi.spyOn(host.view, 'requestSaveToDisk');
  const cards = () => host.board.children[0].children;
  return { host, manager, view, mods, save, cards };
}

it('rejects both ends of a relation when a reread reuses an instance for a different block ID', async () => {
  const { host, manager, view, mods, save, cards } = await setup(relations);
  const [picked, , other] = cards();
  await manager.newBoard(view, relations.replace('^m7p2q1', '^replacement'));
  expect(cards()[0].id).toBe(picked.id);
  expect(cards()[0].data.blockId).toBe('replacement');
  const before = host.board;
  mods.addRelation(picked, blocks, other);
  mods.addRelation(other, blocks, picked);
  expect(host.board).toBe(before);
  expect(save).not.toHaveBeenCalled();
});

it('checks the stored identity before changing an epic or either side of its membership', async () => {
  const { host, manager, view, mods, save, cards } = await setup(epics);
  const [owner, member, , other] = cards();
  const changed = epics.replace(/ep1mpt/g, 'project').replace(/k3f9a2/g, 'task');
  await manager.newBoard(view, changed);
  expect(cards()[0].id).toBe(owner.id);
  expect(cards()[1].id).toBe(member.id);
  const before = host.board;
  mods.addToEpic(owner, other);
  mods.removeFromEpic(member);
  mods.setEpicColor(owner, 'blue');
  mods.unmarkEpic(owner);
  expect(host.board).toBe(before);
  expect(host.toMarkdown()).toBe(changed);
  expect(save).not.toHaveBeenCalled();
});

it('skips missing and duplicate relation endpoints without assigning the other card an ID', async () => {
  const source = relations.replace('^s9p1ke', '^k3f9a2');
  const { host, mods, save, cards } = await setup(source);
  const before = host.board;
  const [owner, duplicate, other] = cards();
  mods.addRelation({ ...owner, id: 'removed' }, blocks, other);
  mods.addRelation(duplicate, blocks, other);
  mods.addRelation(other, blocks, duplicate);
  mods.removeRelation('m7p2q1', before.data.relations.m7p2q1[0]);
  expect(host.board).toBe(before);
  expect(host.toMarkdown()).toBe(source);
  expect(save).not.toHaveBeenCalled();
});

it('rejects stale membership changes, promotions and removals', async () => {
  const { host, mods, save, cards } = await setup(epics);
  const [owner, member, , other] = cards();
  mods.markEpic([0, 3], other);
  const next = cards()[3];
  mods.addToEpic(next, member);
  save.mockClear();
  const before = host.board;
  mods.addToEpic(owner, member, null);
  mods.markEpic([0, 1], member, owner.data.blockId);
  mods.removeFromEpic(member, owner.data.blockId);
  expect(cards()[1].data.titleRaw).toBe('Parse CSV #size/M');
  expect(host.board).toBe(before);
  expect(save).not.toHaveBeenCalled();
  expect(epicOfMember(host.board, member)?.id).toBe(next.data.blockId);
  mods.removeFromEpic(member, next.data.blockId);
  expect(save).toHaveBeenCalledOnce();
  expect(epicOfMember(host.board, member)).toBeUndefined();
});

it('leaves dangling links intact when a selected endpoint disappears before removal', async () => {
  const { host, manager, view, mods, save } = await setup(relations);
  const chosen = host.board.data.relations.m7p2q1[0];
  const changed = relations.replace('- [ ] Export to CSV ^k3f9a2\n', '');
  await manager.newBoard(view, changed);
  mods.removeRelation('m7p2q1', chosen);
  expect(host.toMarkdown()).toBe(changed);
  expect(save).not.toHaveBeenCalled();
});

it('keeps a replacement relation with the same endpoints and type', async () => {
  const { host, manager, view, mods, save } = await setup(relations);
  const chosen = host.board.data.relations.m7p2q1[0];
  const changed = relations.replace('"card":"k3f9a2"', '"card":"k3f9a2","note":"replacement"');
  await manager.newBoard(view, changed);
  mods.removeRelation('m7p2q1', chosen);
  expect(host.toMarkdown()).toBe(changed);
  expect(save).not.toHaveBeenCalled();
});

it('detects a transitive blocking cycle without changing existing board behavior', async () => {
  const { host, mods, cards, save } = await setup(relations);
  const [, last, unrelated] = cards();
  const first = host.board.children[1].children[0];
  expect(wouldCreateBlockingCycle(host.board, last, blocks, first)).toBe(true);
  expect(wouldCreateBlockingCycle(host.board, first, blocks, last)).toBe(false);
  expect(wouldCreateBlockingCycle(host.board, unrelated, blocks, first)).toBe(false);
  expect(save).not.toHaveBeenCalled();
  mods.addRelation(last, blocks, first);
  expect(save).toHaveBeenCalledOnce();
  const reopened = await loadBoard(host.view.data);
  expect(reopened.board.data.relations.k3f9a2).toEqual([{ type: 'blocks', card: 'd4s1gn' }]);
  expect(reopened.toMarkdown()).toBe(host.view.data);
});

it('retains unreadable relations through an unrelated successful promotion', async () => {
  const source = relations.replace('"d4s1gn":[', '"d4s1gn":oops,[');
  const { host, mods, save, cards } = await setup(source);
  const [one, two, other] = cards();
  mods.addRelation(one, blocks, other);
  expect(save).not.toHaveBeenCalled();
  mods.markEpic([0, 1], two);
  expect(save).toHaveBeenCalledOnce();
  const reopened = await loadBoard(host.view.data);
  expect(reopened.board.data.relationsRaw).toContain('oops');
  expect(reopened.board.data.epics.k3f9a2.cards).toEqual([]);
  expect(reopened.toMarkdown()).toBe(host.view.data);
});

it.each([
  ['unreadable epics', epics.replace('"cards":[', '"cards":oops,[')],
  ['a duplicate ID in the archive', epics.replace('^s9p1ke', '^k3f9a2')],
  ['an existing epic', epics.replace('"ep1mpt":', '"k3f9a2":')],
])('keeps the size and file intact on rejected promotion with %s', async (_reason, source) => {
  const { host, mods, save, cards } = await setup(source);
  const before = host.board;
  mods.markEpic([0, 1], cards()[1]);
  expect(cards()[1].data.titleRaw).toBe('Parse CSV #size/M');
  expect(host.board).toBe(before);
  expect(host.toMarkdown()).toBe(source);
  expect(save).not.toHaveBeenCalled();
});

it('does not save unchanged or missing relations and epic selections', async () => {
  const { host, mods, save, cards } = await setup(epics);
  const [owner, member, , other] = cards();
  mods.markEpic([0, 0], owner);
  mods.setEpicColor(owner, 'green');
  mods.addToEpic(owner, member);
  mods.addToEpic(owner, { ...other, id: 'missing' });
  mods.addToEpic({ ...owner, id: 'missing' }, other);
  mods.removeFromEpic(other);
  mods.unmarkEpic(other);
  mods.addRelation(member, blocks, member);
  mods.removeRelation('missing', { type: 'blocks', card: 'missing' });
  expect(host.toMarkdown()).toBe(epics);
  expect(save).not.toHaveBeenCalled();
});

it('ignores metadata actions while the host is loading a different revision', async () => {
  const { manager, view, mods, save, cards } = await setup(epics);
  const [owner, member, , other] = cards();
  const changed = epics.replace('Importer', 'New name');
  const loading = manager.newBoard(view, changed);
  mods.addRelation(member, blocks, other);
  mods.addToEpic(owner, other);
  mods.removeFromEpic(member);
  mods.setEpicColor(owner, 'blue');
  mods.unmarkEpic(owner);
  await loading;
  expect(manager.data).toBe(changed);
  expect(save).not.toHaveBeenCalled();
});

it('assigns a fresh ID across dangling references and reuses it for a second selection', async () => {
  const source = epics
    .replace('^k3f9a2', '^active')
    .replace('"kanban-starlane":"board"', '"kanban-starlane":"board","card-history":false');
  const { host, mods, cards, save } = await setup(source);
  const [owner, blocker, , picked] = cards();
  const allocate = vi
    .spyOn(ids, 'generateInstanceId')
    .mockReturnValueOnce('k3f9a2')
    .mockReturnValueOnce('fresh1');
  try {
    mods.addRelation(blocker, blocks, picked);
  } finally {
    allocate.mockRestore();
  }
  expect(cards()[3].data.blockId).toBe('fresh1');
  expect(epicOfMember(host.board, cards()[3])).toBeUndefined();
  mods.addToEpic(owner, picked);
  expect(save).toHaveBeenCalledTimes(2);
  const reloaded = await loadBoard(host.view.data);
  const member = reloaded.board.children[0].children[3];
  expect(activeBlockers(reloaded.board, member).map((item) => item.data.blockId)).toEqual([
    'active',
  ]);
  expect(epicOfMember(reloaded.board, member)?.id).toBe('ep1mpt');
  expect(reloaded.board.data.epics.ep1mpt.cards).toContain('k3f9a2');
  expect(reloaded.board.data.history).toBeUndefined();
});
