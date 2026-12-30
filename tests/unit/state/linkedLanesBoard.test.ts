import { getBoardModifiers } from 'src/state/boardModifiers';
import { describe, expect, it, vi } from 'vitest';

import { board } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const settings =
  '{"kanban-starlane":"board","linked-lanes":{"Doing":{"sources":[{"file":"Work.md","lane":"Doing"}]}}}';
const md = board('kanban-starlane: board', '## Doing\n\n- [ ] own', settings);

describe('renaming a lane with linked lanes', () => {
  it('moves its linked-lanes entry to the new title', async () => {
    const { stateManager } = await loadBoard(md);
    const lane = stateManager.state.children[0];

    getBoardModifiers(null, stateManager).updateLane([0], lane, { title: 'In progress' });

    expect(stateManager.state.data.settings['linked-lanes']).toEqual({
      'In progress': { sources: [{ file: 'Work.md', lane: 'Doing' }] },
    });
  });

  it('tells boards that link to this lane about the new title', async () => {
    const { stateManager } = await loadBoard(md);
    const onLaneRenamed = vi.fn();
    stateManager.onLaneRenamed = onLaneRenamed;
    const lane = stateManager.state.children[0];

    getBoardModifiers(null, stateManager).updateLane([0], lane, { title: 'In progress' });

    expect(onLaneRenamed).toHaveBeenCalledWith('Doing', 'In progress');
  });

  it('leaves the setting alone when the title does not change', async () => {
    const { stateManager } = await loadBoard(md);
    const before = stateManager.state.data.settings['linked-lanes'];
    const lane = stateManager.state.children[0];

    getBoardModifiers(null, stateManager).updateLane([0], lane, { maxItems: 3 });

    expect(stateManager.state.data.settings['linked-lanes']).toBe(before);
  });
});

it('follows only a successful live rename, leaving newer cards and a description untouched', async () => {
  const host = await loadBoard(
    md.replace('"linked-lanes"', '"completion-destination":"Doing","linked-lanes"')
  );
  const { stateManager, view } = host;
  const mods = getBoardModifiers(null, stateManager);
  const lane = host.board.children[0];
  const renamed = (stateManager.onLaneRenamed = vi.fn());
  mods.appendItems([0, 1], [stateManager.getNewItem('Fresh', ' ')]);
  expect(mods.updateLane([0], lane, { description: 'Details' })).toBe(true);
  expect(mods.updateLane([0], lane, { title: 'Active', maxItems: 4 })).toBe(true);
  expect(host.board.data.settings['completion-destination']).toBe('Active');
  const save = vi.spyOn(view, 'requestSaveToDisk');
  expect(mods.updateLane([0], lane, { title: 'Active', maxItems: 4 })).toBe(true);
  expect(mods.updateLane([0], lane, { title: 'Stale' })).toBe(false);
  expect(mods.updateLane([0], lane, { description: 'Older' })).toBe(false);
  expect(renamed).toHaveBeenCalledTimes(1);
  expect(renamed).toHaveBeenCalledWith('Doing', 'Active');
  expect(save).not.toHaveBeenCalled();
  const saved = await loadBoard(view.data);
  expect(saved.board.children[0].children.map((c) => c.data.titleRaw)).toEqual(['own', 'Fresh']);
  expect(saved.board.children[0].data).toMatchObject({
    title: 'Active',
    maxItems: 4,
    description: 'Details',
  });
  expect(saved.board.data.settings['linked-lanes']).toEqual({
    Active: { sources: [{ file: 'Work.md', lane: 'Doing' }] },
  });
  expect(saved.toMarkdown()).toBe(view.data);
});
