import { removeEntity } from 'src/dnd/util/data';
import type { Board } from 'src/model/types';
import * as ids from 'src/shared/ids';
import { prepareCardTransfer } from 'src/state/cardHistory';
import { setCardTimer } from 'src/state/cardTimer';
import { transferBetweenBoards } from 'src/state/linkedMove';
import { expect, it, vi } from 'vitest';

import { timerState } from '../../../packages/core/src/planning';
import { board, readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const at = '2026-12-01T13:00:00+03:00';
const move = { from: 'Work', to: 'Work' };
const timers = readFixture('boards/timers.md');

it('blocks a lane sharing history with an archived card before either board is touched', async () => {
  const shared = readFixture('boards/card-history.md').replace('^m1x2c3', '^k3f9a2');
  const source = await loadBoard(shared, { path: 'Source.md' });
  const target = await loadBoard(timers, { path: 'Target.md' });
  const lane = source.board.children[0];
  const insert = vi.fn((current: Board) => ({ ...current, children: [...current.children, lane] }));
  const remove = vi.fn((current: Board) => removeEntity(current, [0]));
  const success = await transferBetweenBoards(
    source.stateManager,
    target.stateManager,
    lane,
    insert,
    remove
  );
  expect(success).toBe(false);
  expect(insert).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
  expect(source.view.data).toBe(shared);
  expect(target.view.data).toBe(timers);
  expect(source.app.vault.writes).toEqual([]);
  expect(target.app.vault.writes).toEqual([]);
});

it.each(['off', 'raw', 'on'])(
  'reserves IDs across the entire lane with history %s',
  async (mode) => {
    const source = await loadBoard(
      board(
        'kanban-starlane: board',
        '## Work\n\n- [ ] First ^write1\n- [ ] Second ^later1\n- [ ] Third ^later1\n- [ ] Last'
      ),
      { path: 'Source.md' }
    );
    const target = await loadBoard(
      mode === 'raw' ? timers.replace('"write1":', 'broken:') : timers
    );
    const lane = source.board.children[0];
    const generate = vi
      .spyOn(ids, 'generateInstanceId')
      .mockReturnValueOnce('later1')
      .mockReturnValueOnce('fresh1')
      .mockReturnValueOnce('fresh1')
      .mockReturnValueOnce('fresh2')
      .mockReturnValueOnce('fresh3');
    try {
      const { items, destination } = prepareCardTransfer(
        source.board,
        target.board,
        lane.children,
        move,
        mode !== 'off',
        at
      );
      expect(items.map((item) => item.data.blockId)).toEqual([
        'fresh1',
        'later1',
        'fresh2',
        mode === 'off' ? undefined : 'fresh3',
      ]);
      expect(items[1]).toBe(lane.children[1]);
      expect(lane.children.map((item) => item.data.blockId)).toEqual([
        'write1',
        'later1',
        'later1',
        undefined,
      ]);
      if (mode === 'raw') expect(destination.data.historyRaw).toContain('broken:');
      if (mode !== 'on') expect(destination).toBe(target.board);
    } finally {
      generate.mockRestore();
    }
  }
);

it.each(['card-relations', 'card-epics'])(
  'reserves archived and dangling IDs from %s',
  async (fixture) => {
    const source = await loadBoard(
      board('kanban-starlane: board', '## Work\n\n- [ ] First ^k3f9a2\n- [ ] Second ^arch01')
    );
    const target = await loadBoard(
      readFixture(`boards/${fixture}.md`).replace(' ^k3f9a2', '').replace('^s9p1ke', '^arch01')
    );
    const { items } = prepareCardTransfer(
      source.board,
      target.board,
      source.board.children[0].children,
      move,
      false,
      at
    );
    for (const item of items) {
      expect(item.data.blockId).toBeTruthy();
      expect(['k3f9a2', 'arch01']).not.toContain(item.data.blockId);
    }
  }
);

it('moves a running timer once, preserves unrelated history and cleans up only after arrival', async () => {
  const source = await loadBoard(timers, { path: 'Source.md' });
  const target = await loadBoard(timers.replace(' ^write1', ''), { path: 'Target.md' });
  const started = '2026-12-01T12:00:00+03:00';
  source.stateManager.setState(
    setCardTimer(source.board, source.board.children[0].children[0], true, started)
  );
  const lane = source.board.children[0];
  const original = target.board.data.history.write1;
  const running = source.board.data.history.write1;
  const moved = { type: 'moved', at, board: 'Source.md', ...move };
  const success = await transferBetweenBoards(
    source.stateManager,
    target.stateManager,
    lane,
    (board) => {
      const { items, destination } = prepareCardTransfer(
        source.board,
        board,
        lane.children,
        move,
        true,
        at
      );
      return { ...destination, children: [...destination.children, { ...lane, children: items }] };
    },
    (board) => removeEntity(board, [0])
  );
  expect(success).toBe(true);
  const saved = await loadBoard(target.app.vault.contents.get('Target.md'));
  const [draft, review] = saved.board.children[1].children;
  const history = saved.board.data.history;
  expect(history.write1).toEqual(original);
  expect(history[draft.data.blockId]).toEqual([...running, moved]);
  expect(timerState(history[draft.data.blockId]).running).toBe(Date.parse(started));
  expect(history[review.data.blockId]).toEqual([moved]);
  expect(source.app.vault.contents.get('Source.md')).not.toContain('write1');
});
