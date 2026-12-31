import update from 'immutability-helper';
import type { Path } from 'src/dnd/types';
import type { Board, Lane } from 'src/model/types';
import type { KanbanView } from 'src/view/KanbanView';

import { deleteEntry } from '../../packages/core/src/deletion';
import { insertLaneAt, moveLane } from '../../packages/core/src/lanes';
import type { StateManager } from './StateManager';
import { prepareCardTransfer } from './cardHistory';
import { transferBetweenBoards } from './linkedMove';

// Each pane can have a different (and shorter) list of collapse flags.
function remap(before: Lane[], after: Lane[], incoming = false) {
  const indices = new Map(before.map((lane, i) => [lane.id, i]));
  return (flags: boolean[] = []) =>
    after.map((lane) => {
      const index = indices.get(lane.id);
      return index === undefined ? incoming : !!flags[index];
    });
}

function withLanes(board: Board, children: Lane[], view: KanbanView, incoming = false): Board {
  if (children === board.children) return board;
  const flags = remap(board.children, children, incoming)(view.getViewState('list-collapse'));
  return update(board, {
    children: { $set: children },
    data: { settings: { 'list-collapse': { $set: flags } } },
  });
}

/** Reorder or transfer the selected list. Update each pane only when its board changes. */
export function moveBoardLane(
  source: StateManager,
  sourceView: KanbanView,
  from: Path,
  lane: Lane,
  destination: StateManager,
  destinationView: KanbanView,
  to: Path
) {
  const before = source.state;
  if (from.length !== 1 || before.children[from[0]] !== lane) return;
  if (source === destination) {
    const children = moveLane(before.children, from, lane, to);
    if (children === before.children) return;
    const next = withLanes(before, children, sourceView);
    sourceView.setViewState('list-collapse', undefined, remap(before.children, children));
    source.setState(next);
    return;
  }
  const previous = destination.state;
  const collapsed = !!sourceView.getViewState('list-collapse')?.[from[0]];
  return transferBetweenBoards(
    source,
    destination,
    lane,
    (board) => {
      const moved = prepareCardTransfer(
        before,
        board,
        lane.children,
        { from: lane.data.title, to: lane.data.title },
        destination.getSetting('card-history') !== false
      );
      const children = insertLaneAt(board.children, to, { ...lane, children: moved.items });
      if (children === board.children) return board;
      return withLanes(moved.destination, children, destinationView, collapsed);
    },
    (board) => withLanes(board, deleteEntry(board.children, from, lane.id), sourceView),
    false,
    (manager) => {
      const isSource = manager === source;
      const view = isSource ? sourceView : destinationView;
      const original = isSource ? before : previous;
      view.setViewState(
        'list-collapse',
        undefined,
        remap(original.children, manager.state.children, collapsed)
      );
    }
  );
}
