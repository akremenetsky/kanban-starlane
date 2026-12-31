import { resolvePlan } from 'src/planning/cardAccess';
import { archiveImpact } from 'src/state/archiveImpact';
import { getBoardModifiers } from 'src/state/boardModifiers';
import { epicOfCard, epicOfMember, epicProgress, markEpic } from 'src/state/cardEpics';
import { activeBlockers, addRelation, resolveRelations } from 'src/state/cardRelations';
import { projectCardLinks } from 'src/state/crossBoardIndex';
import { expect, it } from 'vitest';

import { board } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const a = { board: 'A.md', id: 'same' };
const b = { board: 'B.md', id: 'same' };
const links = {
  relations: [{ from: a, to: b, type: 'blocks' as const }],
  memberships: [{ epic: a, member: b }],
};
const note = (title: string) =>
  board('kanban-starlane: board', '## Work\n\n- [ ] ' + title + ' ^same');

it('resolves both directions by board and ID and updates without writing either board', async () => {
  const first = await loadBoard(note('Parent'));
  const second = await loadBoard(note('Member #size/M'));
  const member = second.board.children[0].children[0];
  const parent = first.board.children[0].children[0];
  const owner = markEpic(first.board, parent);
  const boards = new Map([
    [a.board, owner],
    [b.board, second.board],
  ]);
  const original = second.toMarkdown();
  projectCardLinks(links, boards);
  expect(activeBlockers(second.board, member)).toEqual([parent]);
  expect(resolveRelations(owner, parent)[0]).toMatchObject({
    otherBoard: b.board,
    other: member,
    outgoing: true,
  });
  const epic = epicOfCard(owner, parent);
  expect(epicProgress(epic, { XS: 1, S: 2, M: 3, L: 5, XL: 8 })).toMatchObject({
    total: 1,
    done: 0,
    weightTotal: 3,
  });
  expect(epicOfMember(second.board, member)).toMatchObject({
    board: a.board,
    id: a.id,
    color: epic.color,
  });
  expect(
    resolvePlan(second.board, member, b.board, (path) => ({
      focus: false,
      goal: path === a.board ? 'Remote' : undefined,
    }))
  ).toMatchObject({ goal: 'Remote', inherited: true, epic: JSON.stringify([a.board, a.id]) });
  expect(second.toMarkdown()).toBe(original);
  boards.delete(a.board);
  projectCardLinks(links, boards);
  expect(activeBlockers(second.board, member)).toEqual([]);
  expect(epicOfMember(second.board, member)).toBeUndefined();
});

it('ignores ambiguous endpoints and applies the blocking board’s archive policy', async () => {
  const { board: source } = await loadBoard(note('Blocker'));
  const { board: target } = await loadBoard(note('Blocked'));
  const member = target.children[0].children[0];
  const item = source.children[0].children[0];
  for (const [duplicate, separate, expected] of [
    [true, true, 0],
    [false, false, 0],
    [false, true, 1],
  ] as const) {
    const archived = {
      ...source,
      children: duplicate ? source.children : [],
      data: {
        ...source.data,
        archive: [item],
        settings: { ...source.data.settings, 'separate-archive': separate },
      },
    };
    projectCardLinks(
      links,
      new Map([
        [a.board, archived],
        [b.board, target],
      ])
    );
    expect(activeBlockers(target, member)).toHaveLength(expected);
  }
});

it('keeps one link and local navigation when a move brings the endpoints together', async () => {
  const { board: local } = await loadBoard(
    board('kanban-starlane: board', '## Work\n\n- [ ] One ^alpha\n- [ ] Two ^beta')
  );
  const [one, two] = local.children[0].children;
  const owner = markEpic(local, one);
  const first = { board: a.board, id: 'alpha' },
    second = { board: a.board, id: 'beta' };
  projectCardLinks(
    {
      relations: [{ from: first, to: second, type: 'blocks' }],
      memberships: [{ epic: first, member: second }],
    },
    new Map([[a.board, owner]])
  );
  expect(resolveRelations(owner, one)[0].otherBoard).toBeUndefined();
  expect(epicOfCard(owner, one).members[0].board).toBeUndefined();
  expect(epicOfMember(owner, two).board).toBeUndefined();
  expect(addRelation(owner, one, { type: 'blocks', outgoing: true }, two)).toBe(owner);
  expect(addRelation(owner, two, { type: 'blocks', outgoing: false }, one)).toBe(owner);
  expect(addRelation(owner, two, { type: 'blocks', outgoing: true }, one)).not.toBe(owner);
});

it('does not apply a local archive policy preview to a blocker owned by another board', async () => {
  const { board: blocker } = await loadBoard(note('Release'));
  const { board: local } = await loadBoard(
    board('kanban-starlane: board', '## Work\n\n- [ ] Blocked ^same\n- [ ] Other ^there')
  );
  const remote: typeof blocker = {
    ...blocker,
    children: [],
    data: { ...blocker.data, archive: [blocker.children[0].children[0]] },
  };
  const here = {
    ...local,
    data: { ...local.data, archive: [local.children[0].children[1]] },
    children: [{ ...local.children[0], children: [local.children[0].children[0]] }],
  };
  projectCardLinks(
    links,
    new Map([
      [a.board, remote],
      [b.board, here],
    ])
  );
  expect(archiveImpact(here)).toEqual({ unfinished: 1, blocked: 0, epics: 0 });
});

it('does not promote a sized member selected before joining a remote epic', async () => {
  const { board: project } = await loadBoard(note('Release'));
  const { board: tasks, stateManager } = await loadBoard(note('Task #size/M'));
  const member = tasks.children[0].children[0];
  const owner = markEpic(project, project.children[0].children[0]);
  const actions = getBoardModifiers(undefined, stateManager);
  projectCardLinks(
    links,
    new Map([
      [a.board, owner],
      [b.board, tasks],
    ])
  );
  actions.markEpic([0, 0], member, null);
  expect(stateManager.state).toBe(tasks);
});
