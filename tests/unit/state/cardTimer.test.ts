import * as ids from 'src/shared/ids';
import { getBoardModifiers } from 'src/state/boardModifiers';
import { setCardTimer } from 'src/state/cardTimer';
import type { KanbanView } from 'src/view/KanbanView';
import { expect, it, vi } from 'vitest';

import { timerState } from '../../../packages/core/src/planning';
import { board, readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

const source = readFixture('boards/timers.md');
const start = '2026-12-01T12:00:00+03:00';

it('rejects invalid timestamps on start and stop and compares instants across offsets', async () => {
  const { board: initial } = await loadBoard(source);
  const item = initial.children[0].children[1];
  const running = setCardTimer(initial, item, true, start);
  const id = running.children[0].children[1].data.blockId;
  for (const invalid of [
    '2026-12-01T12:30:00',
    '2026-12-01T12:30:00+25:00',
    '2027-02-29T12:30:00Z',
  ]) {
    expect(setCardTimer(initial, item, true, invalid)).toBe(initial);
    expect(setCardTimer(running, item, false, invalid)).toBe(running);
  }
  expect(setCardTimer(running, item, false, '2026-12-01T12:59:59+04:00')).toBe(running);
  const stop = '2026-12-01T09:00:01Z';
  const stopped = setCardTimer(running, item, false, stop);
  expect(stopped.data.history[id]).toEqual([
    { type: 'timer-start', at: start },
    { type: 'timer-stop', at: stop },
  ]);
});

it('refuses an old stop command after another pane restarts within the same second', async () => {
  const { stateManager, view } = await loadBoard(source);
  const mods = getBoardModifiers(undefined, stateManager);
  const item = stateManager.state.children[0].children[0];
  const latest = () => stateManager.state.data.history.write1.at(-1);
  const save = vi.spyOn(view, 'requestSaveToDisk');
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    vi.setSystemTime(Date.parse(start));
    const initialStop = latest();
    mods.setTimer(item, true, initialStop);
    const first = latest();
    mods.setTimer(item, false, first);
    mods.setTimer(item, true);
    const second = latest();
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    const active = stateManager.state;
    mods.setTimer(item, false, first);
    expect(stateManager.state).toBe(active);
    expect(save).toHaveBeenCalledTimes(3);
    // An unrelated text edit does not replace the current timer event.
    mods.editItemText([0, 0], item, 'Updated draft');
    mods.setTimer(item, false, second);
    expect(latest().type).toBe('timer-stop');
    const stopped = stateManager.state;
    mods.setTimer(item, true, initialStop);
    mods.setTimer(item, true, null);
    expect(stateManager.state).toBe(stopped);
  } finally {
    vi.useRealTimers();
  }
});

it('cannot start a timer against a previous revision during prerender', async () => {
  const { stateManager, view } = await loadBoard(source);
  const save = vi.spyOn(view, 'requestSaveToDisk');
  const item = stateManager.state.children[0].children[1];
  const newer = source.replace('Review', 'Other card');
  const loading = stateManager.newBoard(view as unknown as KanbanView, newer);
  getBoardModifiers(undefined, stateManager).setTimer(item, true);
  await loading;
  expect(save).not.toHaveBeenCalled();
  expect(stateManager.data).toBe(newer);
});

it('skips stale, missing and ambiguous card identities including archived duplicates', async () => {
  const { board: initial } = await loadBoard(source);
  const item = initial.children[0].children[0];
  const changed = { ...item, data: { ...item.data, blockId: 'changed' } };
  const missing = { ...item, id: 'missing' };
  expect(setCardTimer(initial, missing, true, start)).toBe(initial);
  expect(setCardTimer(initial, changed, true, start)).toBe(initial);
  for (const duplicate of [missing, changed]) {
    const current = { ...initial, data: { ...initial.data, archive: [duplicate] } };
    expect(setCardTimer(current, item, true, start)).toBe(current);
  }
});

it('leaves unreadable history untouched and does not save or assign an ID', async () => {
  const raw = source.replace('"write1":[', '"write1":invalid[');
  const { stateManager, view, toMarkdown } = await loadBoard(raw);
  const save = vi.spyOn(view, 'requestSaveToDisk');
  const before = stateManager.state;
  expect(before.data.historyRaw).toBeDefined();
  getBoardModifiers(undefined, stateManager).setTimer(before.children[0].children[1], true);
  expect(stateManager.state).toBe(before);
  expect(toMarkdown()).toBe(raw);
  expect(save).not.toHaveBeenCalled();
});

it('reserves IDs of manually removed cards before starting a new timer', async () => {
  const { board: initial } = await loadBoard(source.replace(' ^write1', ''));
  const allocate = vi
    .spyOn(ids, 'generateInstanceId')
    .mockReturnValueOnce('write1')
    .mockReturnValueOnce('fresh1');
  try {
    const running = setCardTimer(initial, initial.children[0].children[1], true, start);
    expect(running.children[0].children[1].data.blockId).toBe('fresh1');
    expect(running.data.history.write1).toEqual(initial.data.history.write1);
    expect(running.data.history.fresh1).toEqual([{ type: 'timer-start', at: start }]);
  } finally {
    allocate.mockRestore();
  }
});

it('keeps independent starts through reload and ignores repeated or stale commands', async () => {
  const { stateManager: sm, toMarkdown } = await loadBoard(source);
  const modifier = getBoardModifiers(undefined, sm);
  const [a, b] = sm.state.children[0].children;
  modifier.setTimer(a, true);
  modifier.setTimer(b, true);
  modifier.setTimer(b, true);
  const id = sm.state.children[0].children[1].data.blockId;
  expect(sm.state.data.history[id]).toHaveLength(1);
  const { stateManager: again } = await loadBoard(toMarkdown());
  const live = again.state.children[0].children[0];
  const actions = getBoardModifiers(undefined, again);
  actions.setTimer(live, false);
  actions.setTimer(live, false);
  expect(again.state.data.history.write1.map((e) => e.type)).toEqual([
    'timer-start',
    'timer-stop',
    'timer-start',
    'timer-stop',
  ]);
  expect(timerState(again.state.data.history[id]).running).toBeDefined();
});
it('does not allocate an id with disabled history', async () => {
  const { stateManager: sm } = await loadBoard(
    board(
      'kanban-starlane: board',
      '## A\n\n- [ ] Test',
      JSON.stringify({ 'kanban-starlane': 'board', 'card-history': false })
    )
  );
  const before = sm.state;
  const item = before.children[0].children[0];
  expect(setCardTimer(before, item, true, start)).toBe(before);
  getBoardModifiers(undefined, sm).setTimer(item, true);
  expect(sm.state).toBe(before);
});
it('skips invalid, reversed and orphan events without manufacturing time', () => {
  const start = { type: 'timer-start', at: '2026-10-01T12:00:00Z' };
  const stop = { type: 'timer-stop', at: '2026-10-01T11:00:00Z' };
  expect(timerState([stop, start, stop, { ...start, at: 'bad' }])).toMatchObject({
    intervals: [],
    invalid: true,
  });
  expect(
    timerState([
      start,
      { type: 'edited', at: start.at },
      { ...stop, at: '2026-10-01T14:15:00+02:00' },
    ]).intervals
  ).toEqual([{ start: Date.parse(start.at), end: Date.parse(start.at) + 900000 }]);
});
