import { resolvePlan } from 'src/planning/cardAccess';
import { emptyFilter, isFilterActive, itemPassesFilter } from 'src/state/boardFilter';
import { getBoardModifiers } from 'src/state/boardModifiers';
import { type KanbanView } from 'src/view/KanbanView';
import { describe, expect, it } from 'vitest';

import { readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

describe('weekly focus', () => {
  it('identifies an unkeyed card only on request and never reuses stale lane positions', async () => {
    const src = readFixture('boards/basic.md');
    const { board, stateManager, toMarkdown } = await loadBoard(src);
    const item = board.children[0].children[0];
    const actions = getBoardModifiers({} as KanbanView, stateManager);
    expect(toMarkdown()).toBe(src);
    const id = actions.ensureCardId(item);
    expect(id).toBeTruthy();
    expect(actions.ensureCardId(item)).toBe(id);
    expect(toMarkdown()).toBe(src.replace('First card', 'First card ^' + id));
    actions.deleteEntity([0, 0], item.id);
    expect(actions.ensureCardId(item)).toBeUndefined();
    expect(stateManager.state.children[0].children[0].data.blockId).toBeUndefined();
  });
  it('resolves goals by source and inherits only goals from epics, never weekly focus', async () => {
    const { board } = await loadBoard(readFixture('boards/card-epics.md'));
    const m = board.children[0].children[1];
    const get = (path: string, id: string) => ({
      focus: path === 'Work.md' && id === 'ep1mpt',
      goal: id === 'ep1mpt' ? 'Ship' : path === 'Home.md' ? 'DIY' : undefined,
    });
    const work = resolvePlan(board, m, 'Work.md', get);
    expect(work).toMatchObject({ goal: 'Ship', focus: false });
    expect(resolvePlan(board, m, 'Home.md', get).goal).toBe('DIY');
    expect(isFilterActive({ ...emptyFilter, focus: true })).toBe(true);
    expect(itemPassesFilter(m, 'Work.md', { ...emptyFilter, focus: true }, work)).toBe(false);
    expect(
      itemPassesFilter(m, 'Work.md', { ...emptyFilter, goal: 'Ship', epic: work.epic }, work)
    ).toBe(true);
    expect(itemPassesFilter(m, 'Work.md', { ...emptyFilter, goal: 'DIY' }, work)).toBe(false);
    expect(itemPassesFilter(m, 'Work.md', { ...emptyFilter, epic: 'wrong' }, work)).toBe(false);
  });
});
