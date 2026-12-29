import { toggleCardDone } from 'src/components/Item/cardActions';
import { getBoardModifiers } from 'src/state/boardModifiers';
import { boardEpics, epicProgress } from 'src/state/cardEpics';
import { activeBlockers } from 'src/state/cardRelations';
import { expect, it } from 'vitest';

import { restoreCard } from '../../../packages/core/src/archive';
import { board, readFixture } from '../../setup/fixtures';
import { loadBoard } from '../../setup/harness';

for (const separate of [true, false]) {
  it(
    'uses the selected archive policy for epic totals and blockers ' + String(separate),
    async () => {
      const configure = (file: string) =>
        readFixture(file).replace(
          '"kanban-starlane":"board"',
          '"kanban-starlane":"board","separate-archive":' + String(separate)
        );
      const { board: b } = await loadBoard(
        configure('boards/card-epics.md').replace('[x] Old spike', '[ ] Old spike')
      );
      const result = epicProgress(boardEpics(b)[0], { XS: 1, S: 2, M: 3, L: 5, XL: 8 });
      expect(result.done).toBe(separate ? 1 : 2);
      const { stateManager: m, view } = await loadBoard(configure('boards/card-relations.md'));
      getBoardModifiers(view as any, m).archiveItem([0, 0], m.state.children[0].children[0].id);
      expect(activeBlockers(m.state, m.state.children[0].children[0])).toHaveLength(
        separate ? 1 : 0
      );
    }
  );
}
for (const target of ['Done', 'Missing', 'Todo', '']) {
  it('moves to an unambiguous completing destination only: ' + target, async () => {
    const { stateManager: m, view } = await loadBoard(
      board(
        'kanban-starlane: board',
        '## Todo\n\n- [ ] Send ^abc\n\n## Done\n\n**Complete**',
        JSON.stringify({ 'completion-destination': target })
      )
    );
    toggleCardDone(m, getBoardModifiers(view as any, m), m.state.children[0].children[0], [0, 0]);
    const lane = target === 'Done' ? 1 : 0;
    expect(m.state.children[lane].children[0]?.data.checkChar).toBe('x');
    expect(m.state.data.history.abc.map((e) => e.type)).toEqual(
      lane ? ['moved', 'checked'] : ['checked']
    );
  });
}

it('distinguishes Tasks in-progress and alternate DONE marks in epic totals', async () => {
  const { stateManager: m } = await loadBoard(readFixture('boards/card-epics.md'));
  const suggests = m.app.workspace.editorSuggest.suggests as unknown[];
  suggests.push({
    settings: {
      taskFormat: 'tasks',
      statusSettings: {
        coreStatuses: [{ symbol: 'x', type: 'DONE' }],
        customStatuses: [
          { symbol: '/', type: 'IN_PROGRESS' },
          { symbol: 'D', type: 'DONE' },
        ],
      },
    },
  });
  const md = readFixture('boards/card-epics.md')
    .replace('[ ] Parse', '[/] Parse')
    .replace('[ ] Map', '[D] Map');
  const b = m.getParsedBoard(md);
  m.setState(b, false);
  await m.archiveCompletedCards();
  expect(m.state.data.archive.map((i) => i.data.checkChar)).toEqual(['x', 'D', 'x']);
  expect(epicProgress(boardEpics(b)[0], { XS: 1, S: 2, M: 3, L: 5, XL: 8 }).done).toBe(3);
});

it('keeps four completed out of ten across archive, restore and bulk archive', async () => {
  const ids = Array.from({ length: 10 }, (_, i) => 'member' + i);
  const md = readFixture('boards/completion-rules.md')
    .replace(
      /## Todo[\s\S]*?%% kanban-starlane:epics/,
      '## Todo\n\n- [ ] Project ^ep1mpt\n' +
        ids.map((id, i) => '- [' + (i < 4 ? 'x' : ' ') + '] Task ^' + id).join('\n') +
        '\n\n\n%% kanban-starlane:epics'
    )
    .replace(/"cards":\[.*?\]/, '"cards":' + JSON.stringify(ids));
  const { stateManager: m, view } = await loadBoard(md);
  const mods = getBoardModifiers(view as any, m);
  for (let i = 0; i < 3; i++) mods.archiveItem([0, 5], m.state.children[0].children[5].id);
  const progress = () => epicProgress(boardEpics(m.state)[0], { XS: 1, S: 2, M: 3, L: 5, XL: 8 });
  expect(m.state.data.archive).toHaveLength(3);
  expect(progress()).toMatchObject({ done: 4, total: 10 });
  const restored = m.state.data.archive[0];
  const result = restoreCard(m.state, {
    boardId: m.state.id,
    card: { blockId: restored.data.blockId },
    laneId: m.state.children[0].id,
    slot: m.state.children[0].children.length,
  });
  expect(result).toBeDefined();
  m.setState((b) => ({
    ...b,
    data: { ...b.data, archive: result.archive },
    children: result.lanes,
  }));
  await m.archiveCompletedCards();
  expect(m.state.data.archive).toHaveLength(6);
  expect(progress()).toMatchObject({ done: 4, total: 10 });
  expect(m.state.data.history[restored.data.blockId].map((e) => e.type)).toEqual([
    'archived',
    'restored',
  ]);
});

it('routes only the transition from a Tasks intermediate mark to alternate DONE', async () => {
  const md = board(
    'kanban-starlane: board',
    '## Todo\n\n- [ ] Send ^abc\n\n## Done\n\n**Complete**\n\n## Other\n\n**Complete**',
    JSON.stringify({ 'completion-destination': 'Other' })
  );
  const { stateManager: m, view } = await loadBoard(md, {
    plugins: {
      'obsidian-tasks-plugin': {
        apiV1: {
          executeToggleTaskDoneCommand: (line: string) =>
            line.includes('[ ]') ? '- [/] Send' : '- [D] Send',
        },
      },
    },
  });
  (m.app.workspace.editorSuggest.suggests as unknown[]).push({
    settings: {
      taskFormat: 'tasks',
      statusSettings: {
        coreStatuses: [{ symbol: 'x', type: 'DONE' }],
        customStatuses: [
          { symbol: '/', type: 'IN_PROGRESS' },
          { symbol: 'D', type: 'DONE' },
        ],
      },
    },
  });
  m.setState(m.getParsedBoard(md), false);
  const mods = getBoardModifiers(view as any, m);
  const toggle = () => toggleCardDone(m, mods, m.state.children[0].children[0], [0, 0]);
  toggle();
  expect(m.state.children[0].children[0].data.checkChar).toBe('/');
  toggle();
  expect(m.state.children[2].children[0].data).toMatchObject({ blockId: 'abc', checkChar: 'D' });
  expect(m.state.data.history.abc.map((e) => [e.type, e.mark])).toEqual([
    ['checked', '/'],
    ['moved', undefined],
    ['checked', 'D'],
  ]);
});

it('ignores a repeated action after a routed completion without replacing the next card', async () => {
  const host = await loadBoard(readFixture('boards/completion-rules.md'));
  const manager = host.stateManager;
  const mods = getBoardModifiers(
    host.view as unknown as Parameters<typeof getBoardModifiers>[0],
    manager
  );
  const original = manager.state.children[0].children[1];
  const click = () => toggleCardDone(manager, mods, original, [0, 1]);
  click();
  const first = host.toMarkdown();
  click();
  expect(host.toMarkdown()).toBe(first);
  expect(manager.state.children[0].children[1].data.blockId).toBe('m7p2q1');
});

it('uses the live text and never asks Tasks to repeat a stale transition', async () => {
  let calls = 0;
  const host = await loadBoard(readFixture('boards/card-history.md'), {
    plugins: {
      'obsidian-tasks-plugin': {
        apiV1: {
          executeToggleTaskDoneCommand: (line: string) => {
            calls++;
            return line.replace('[ ]', '[x]');
          },
        },
      },
    },
  });
  const manager = host.stateManager;
  const mods = getBoardModifiers(
    host.view as unknown as Parameters<typeof getBoardModifiers>[0],
    manager
  );
  const original = manager.state.children[0].children[0];
  mods.updateItem([0, 0], manager.updateItemContent(original, 'Newer text'));
  const click = () => toggleCardDone(manager, mods, original, [0, 0]);
  click();
  click();
  expect(calls).toBe(1);
  expect(host.toMarkdown()).toContain('[x] Newer text ^k3f9a2');
});

it('identifies the menu destination after reordering and ignores deleted targets and stale marks', async () => {
  const { stateManager: m, view } = await loadBoard(
    board(
      'kanban-starlane: board',
      '## Open\n\n- [ ] Send ^orig01\n\n## Shipped\n\n**Complete**\n\n## Done'
    )
  );
  const mods = getBoardModifiers(view as unknown as Parameters<typeof getBoardModifiers>[0], m);
  const [open, shipped, done] = m.state.children;
  const item = open.children[0];
  m.setState((b) => ({ ...b, children: [open, done, shipped] }));
  mods.moveItemToLane(item, [0, 0], { ...shipped, id: 'removed' }, 'top');
  mods.moveItemToLane({ ...item, data: { ...item.data, checkChar: 'x' } }, [0, 0], shipped, 'top');
  expect(m.state.children[0].children[0].id).toBe(item.id);
  mods.moveItemToLane(item, [0, 0], shipped, 'top');
  const moved = m.state.children[2].children[0];
  expect(moved.id).toBe(item.id);
  expect(moved.data.checkChar).toBe('x');
  mods.moveItemToLane(moved, [2, 0], done, 'bottom');
  expect(m.state.children[1].children[0].data).toMatchObject({
    checked: false,
    checkChar: ' ',
    blockId: 'orig01',
  });
  expect(m.state.data.history.orig01.map((e) => e.type)).toEqual([
    'moved',
    'checked',
    'moved',
    'unchecked',
  ]);
});

it('round-trips an anonymous restored card without allocating IDs when history is off', async () => {
  const host = await loadBoard(
    board(
      'kanban-starlane: board',
      '## Todo\n\n- [ ] Same\n- [x] Same',
      JSON.stringify({ 'card-history': false })
    )
  );
  const m = host.stateManager;
  const original = host.toMarkdown();
  await m.archiveCompletedCards();
  const item = m.state.data.archive[0];
  const result = restoreCard(m.state, {
    boardId: m.state.id,
    card: { instanceId: item.id },
    laneId: m.state.children[0].id,
    slot: 1,
  });
  expect(result).toBeDefined();
  m.setState((b) => ({
    ...b,
    children: result.lanes,
    data: { ...b.data, archive: result.archive },
  }));
  expect(host.toMarkdown()).toBe(original);
});

it('retains the epic and dependency on the first part with history disabled', async () => {
  const source = readFixture('boards/card-epics.md').replace(
    'Parse CSV #size/M ^k3f9a2',
    'Parse CSV #size/M ^k3f9a2\n    Follow up'
  );
  const {
    stateManager: m,
    view,
    toMarkdown,
  } = await loadBoard(source, { globalSettings: { 'card-history': false } });
  const mods = getBoardModifiers(view as unknown as Parameters<typeof getBoardModifiers>[0], m);
  const [, item, other] = m.state.children[0].children;
  mods.addRelation(item, { type: 'blocks', outgoing: true }, other);
  const { relations, epics } = m.state.data;
  mods.splitItem([0, 1], item.id);
  const next = await loadBoard(toMarkdown());
  expect(next.board.data.epics).toEqual(epics);
  expect(next.board.data.relations).toEqual(relations);
  expect(next.board.children[0].children[1].data.blockId).toBe('k3f9a2');
  expect(next.board.children[0].children[2].data.blockId).toBeUndefined();
  expect(next.toMarkdown()).not.toContain('kanban-starlane:history');
});
