import { getBoardModifiers } from 'src/state/boardModifiers';
import { expect, it } from 'vitest';

import { timerState } from '../../../packages/core/src/planning';
import { board, readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

it('keeps independent starts through reload and ignores repeated or stale commands', async () => {
  const { stateManager: sm, toMarkdown } = await loadBoard(readFixture('boards/timers.md'));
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
  getBoardModifiers(undefined, sm).setTimer(before.children[0].children[0], true);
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
