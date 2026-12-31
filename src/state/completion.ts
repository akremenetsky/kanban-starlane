import { Path } from 'src/dnd/types';
import { getEntityFromPath } from 'src/dnd/util/data';
import {
  getTaskStatusDone,
  getTaskStatusPreDone,
  isTaskDone,
  toggleTask,
} from 'src/integrations/tasks';
import { Board, Item, Lane } from 'src/model/types';

import { completionChange, statusMark } from '../../packages/core/src/cards';
import { applyCardStatus, statusOccurrences } from '../../packages/core/src/statusRouting';
import { StateManager } from './StateManager';

// Multiple panes can submit the same gesture while the Tasks callback is running.
const pending = new WeakSet<Item>();

/** Ask Tasks to resolve a status once, falling back to the configured board mark. */
export function resolveToggle(manager: StateManager, live: Item, complete?: boolean) {
  if (pending.has(live)) return;
  pending.add(live);
  try {
    // A completing lane advances straight to DONE. A checkbox follows the configured cycle.
    const input = complete
      ? { ...live, data: { ...live.data, checkChar: getTaskStatusPreDone(manager.app) } }
      : live;
    const result = toggleTask(manager.app, input, manager.file);
    if (result) {
      const [lines, marks, original] = result;
      if (lines.length !== marks.length) return;
      const items = lines.map((text, i) => manager.getNewItem(text, marks[i]));
      if (items.some((item, i) => item.data.checkChar !== marks[i])) return;
      return { items, original };
    }
    const action = (complete ?? live.data.checkChar === ' ') ? 'complete' : 'reopen';
    const mark = statusMark(action, live.data.checkChar, {
      kind: 'obsidian',
      doneMark: getTaskStatusDone(manager.app),
    });
    return {
      items: [{ ...live, data: { ...live.data, checkChar: mark, checked: mark !== ' ' } }],
      original: 0,
    };
  } finally {
    pending.delete(live);
  }
}

/** Apply a checkbox, quick action or planning toggle against one revision of the owning board. */
export function toggleCardDone(manager: StateManager, path: Path, expected: Item): boolean {
  if (manager.loadingBoard || manager.hasError()) return false;
  const board = manager.state;
  const revision = manager.data;
  const children = applyCardStatus<Item, Lane>(board.children, path, expected, {
    doneMarks: board.data.doneMarks ?? [getTaskStatusDone(manager.app)],
    destination: board.data.settings['completion-destination'],
    resolve: (live) => resolveToggle(manager, live),
  });
  // Tasks can synchronously trigger a different board edit before returning a result.
  if (
    children === board.children ||
    manager.state !== board ||
    manager.data !== revision ||
    manager.loadingBoard ||
    manager.hasError()
  )
    return false;
  manager.setState({ ...board, children });
  return !manager.hasError();
}

/** Resolve a manual lane change once, leaving any next occurrence at the original position. */
export function maybeCompleteForMove(
  sourceStateManager: StateManager,
  sourceBoard: Board,
  sourcePath: Path,
  destinationStateManager: StateManager,
  destinationBoard: Board,
  destinationPath: Path,
  item: Item
): { next: Item; replacement?: Item } | undefined {
  const sourceParent = getEntityFromPath<Lane>(sourceBoard, sourcePath.slice(0, -1));
  const destinationParent = getEntityFromPath<Lane>(destinationBoard, destinationPath.slice(0, -1));

  const oldShouldComplete = sourceParent?.data?.shouldMarkItemsComplete;
  const newShouldComplete = destinationParent?.data?.shouldMarkItemsComplete;

  const isComplete = isTaskDone(destinationStateManager.app, item.data.checkChar);

  // If it already matches the new lane, leave it alone
  const complete = completionChange(oldShouldComplete, newShouldComplete, isComplete);
  if (complete === undefined) return { next: item };

  const sourceRevision = sourceStateManager.data;
  const destinationRevision = destinationStateManager.data;
  const result = resolveToggle(destinationStateManager, item, complete);
  if (
    !result ||
    result.items.length > 2 ||
    sourceStateManager.state !== sourceBoard ||
    sourceStateManager.data !== sourceRevision ||
    destinationStateManager.state !== destinationBoard ||
    destinationStateManager.data !== destinationRevision ||
    sourceStateManager.loadingBoard ||
    destinationStateManager.loadingBoard
  )
    return;
  const items = statusOccurrences(item, result, sourceBoard.children);
  if (!items) return;
  return { next: items[result.original], replacement: items[1 - result.original] };
}
