import update from 'immutability-helper';
import { Path } from 'src/dnd/types';
import { getEntityFromPath, insertEntity, removeEntity } from 'src/dnd/util/data';
import { getTaskStatusDone } from 'src/integrations/tasks';
import { Board, CardEvent, CardRelation, EpicColor, Item, Lane, LaneData } from 'src/model/types';
import { setCardSize } from 'src/parsers/cardSize';
import { generateInstanceId } from 'src/shared/ids';
import { KanbanView } from 'src/view/KanbanView';

import { statusTransition } from '../../packages/core/src/cards';
import { duplicateEntry, insertCards, splitCard } from '../../packages/core/src/creation';
import { deleteEntry } from '../../packages/core/src/deletion';
import { TextEditResult, editCardText, matchesCardText } from '../../packages/core/src/editing';
import { addLane, insertLane, sortLane, updateLane } from '../../packages/core/src/lanes';
import { StateManager } from './StateManager';
import { archiveSelection } from './archive';
import { addToEpic, markEpic, removeFromEpic, setEpicColor, unmarkEpic } from './cardEpics';
import {
  historyTimestamp,
  newBlockId,
  reservedBlockIds,
  withBlockIds,
  withFreeBlockId,
} from './cardHistory';
import { moveBoardCard } from './cardMovement';
import { RelationKind, addRelation, removeRelation } from './cardRelations';
import { setCardTimer } from './cardTimer';
import { followLaneRename } from './linkedLanes';

export interface BoardModifiers {
  /** Delayed controls carry the last timer event they displayed, or null for a first start. */
  setTimer: (item: Item, running: boolean, expectedTimer?: CardEvent | null) => void;
  /** Resolve a live card by identity, allocating a block ID only on explicit request. */
  ensureCardId: (item: Item) => string | undefined;
  appendItems: (path: Path, items: Item[]) => void;
  prependItems: (path: Path, items: Item[]) => void;
  insertAdjacent: (path: Path, id: string, side: 'before' | 'after') => void;
  replaceItem: (path: Path, items: Item[]) => void;
  splitItem: (path: Path, id: string) => void;
  moveItemToLane: (item: Item, path: Path, lane: Lane, edge: 'top' | 'bottom') => void;
  moveItemToTop: (path: Path) => void;
  moveItemToBottom: (path: Path) => void;
  addLane: (lane: Lane) => boolean;
  insertLane: (path: Path, anchor: Lane, side: 'before' | 'after', lane: Lane) => void;
  updateLane: (
    path: Path,
    expected: Lane,
    patch: Partial<Pick<LaneData, 'title' | 'maxItems' | 'description' | 'shouldMarkItemsComplete'>>
  ) => boolean;
  sortLane: (
    path: Path,
    expected: Lane,
    sort: (live: Lane) => Pick<Lane, 'children'> & { sorted: NonNullable<LaneData['sorted']> }
  ) => void;
  archiveLane: (path: Path, id: string) => void;
  archiveLaneItems: (path: Path, id: string) => void;
  deleteEntity: (path: Path, id: string) => void;
  /** Recheck the rendered text before parsing a change against the live card. */
  editItemText: (
    path: Path,
    expected: Item,
    text: string | ((live: Item) => string)
  ) => TextEditResult;
  archiveItem: (path: Path, id: string) => void;
  duplicateEntity: (path: Path, id: string) => void;
  /** Relates `from` to `to` as `kind` (seen from `from`). */
  addRelation: (from: Item, kind: RelationKind, to: Item) => void;
  /** Removes a stored relation; `owner` is the block id of the card that stores it. */
  removeRelation: (owner: string, relation: CardRelation) => void;
  /** Makes the card at `path` an epic; an epic has no size, so its size tag is removed. */
  markEpic: (path: Path, item: Item, expectedEpic?: string | null) => void;
  unmarkEpic: (epic: Item) => void;
  /** Adds `member` to `epic`, taking it out of its current epic. */
  addToEpic: (epic: Item, member: Item, expectedEpic?: string | null) => void;
  removeFromEpic: (member: Item, expectedEpic?: string) => void;
  setEpicColor: (epic: Item, color: EpicColor) => void;
}

export function getBoardModifiers(view: KanbanView, stateManager: StateManager): BoardModifiers {
  function createCards(lane: number, position: 'first' | 'last' | number, items: Item[]) {
    stateManager.setState((board) => {
      const slot =
        position === 'first'
          ? 0
          : position === 'last'
            ? board.children[lane]?.children.length
            : position;
      const reserved = items.some((item) => item.data.blockId)
        ? reservedBlockIds(board)
        : new Set<string>();
      const children = insertCards(board.children, lane, slot, items, reserved, newBlockId);
      return children === board.children ? board : { ...board, children };
    });
  }

  function editMetadata(apply: (board: Board) => Board) {
    if (stateManager.hasError() || stateManager.loadingBoard) return;
    const current = stateManager.state;
    const next = apply(current);
    if (next !== current) stateManager.setState(next);
  }

  function editText(
    path: Path,
    expected: Item,
    text: string | ((live: Item) => string),
    promotion?: { expectedEpic?: string | null }
  ): TextEditResult {
    if (stateManager.hasError() || stateManager.loadingBoard) return 'conflict';
    const board = stateManager.state;
    const revision = stateManager.data;
    const { status, lanes: children } = editCardText<Item, Lane>(
      board.children,
      path,
      expected,
      text,
      (live, content) => {
        const parsed = stateManager.updateItemContent(live, content);
        // A pasted first ID must not inherit another card's history or links.
        if (!live.data.blockId && parsed.data.blockId) return withFreeBlockId(board, parsed);
        return parsed;
      }
    );
    // Host callbacks can synchronously change the board while resolving Tasks or metadata.
    if (board !== stateManager.state || revision !== stateManager.data || stateManager.loadingBoard)
      return 'conflict';
    if (status !== 'applied') return status;
    const next = { ...board, children };
    const result = promotion
      ? markEpic(next, children[path[0]].children[path[1]], promotion.expectedEpic)
      : next;
    // The size removal belongs to the promotion. Neither change may be saved alone.
    if (promotion && result === next) return 'conflict';
    stateManager.setState(result);
    return stateManager.hasError() ? 'conflict' : 'applied';
  }

  function afterEdit(board: Board, path: Path, replacements: Item[]) {
    const original = getEntityFromPath<Item>(board, path);
    const edited = insertEntity(removeEntity(board, path), path, replacements);
    const index = replacements.findIndex((i) => i.id === original.id);
    if (index < 0) return edited;
    const transition = statusTransition({
      previous: original.data.checkChar,
      mark: replacements[index].data.checkChar,
      doneMarks: board.data.doneMarks ?? [getTaskStatusDone(stateManager.app)],
      lanes: board.children.map((l) => l.data),
      destination: board.data.settings['completion-destination'],
    });
    if (!transition.changed || transition.destination < 0 || transition.destination === path[0])
      return edited;
    return moveBoardCard(edited, [path[0], path[1] + index], [transition.destination, 0]);
  }
  function archiveList(path: Path, id: string, remove: boolean) {
    const board = stateManager.state;
    const index = path[0];
    if (board.children[index]?.id !== id) return;
    stateManager.setState((board) => {
      const next = archiveSelection(stateManager, board, {
        kind: 'lane',
        lane: index,
        id,
        remove,
      });
      if (!remove || next === board) return next;
      return removeLaneCollapse(next, index);
    });
  }

  function createLane(
    lane: Lane,
    anchor?: { path: Path; expected: Lane; side: 'before' | 'after' }
  ) {
    if (stateManager.hasError() || stateManager.loadingBoard) return false;
    const board = stateManager.state;
    const children = anchor
      ? insertLane(board.children, anchor.path, anchor.expected, anchor.side, lane)
      : addLane(board.children, lane);
    if (children === board.children) return false;
    const index = children.indexOf(lane);
    const expand = (values: boolean[] = []) => {
      const next = [...values];
      next.splice(index, 0, false);
      return next;
    };
    const collapsed = expand(view.getViewState('list-collapse'));
    view.setViewState('list-collapse', undefined, expand);
    stateManager.setState(
      update<Board>(
        { ...board, children },
        {
          data: { settings: { 'list-collapse': { $set: collapsed } } },
        }
      )
    );
    return !stateManager.hasError();
  }

  function removeLaneCollapse(next: Board, index: number) {
    const collapse = view.getViewState('list-collapse');
    const withoutLane = (values: boolean[]) => {
      const result = [...values];
      result.splice(index, 1);
      return result;
    };
    view.setViewState('list-collapse', undefined, withoutLane);
    return update<Board>(next, {
      data: { settings: { 'list-collapse': { $set: withoutLane(collapse) } } },
    });
  }

  return {
    setTimer: (item, running, expectedTimer) => {
      editMetadata((board) =>
        setCardTimer(board, item, running, historyTimestamp(), {
          enabled: stateManager.getSetting('card-history') !== false,
          expectedTimer,
        })
      );
    },
    ensureCardId: (item: Item) => {
      const current = stateManager.state;
      if (
        stateManager.hasError() ||
        stateManager.loadingBoard ||
        !current.children.some((l) => l.children.some((i) => i.id === item.id))
      )
        return;
      const { board, ids } = withBlockIds(current, [item]);
      if (board !== current) stateManager.setState(board);
      return ids[0];
    },
    appendItems: ([lane], items) => createCards(lane, 'last', items),
    prependItems: ([lane], items) => createCards(lane, 'first', items),
    insertAdjacent: ([lane, index], id, side) => {
      if (stateManager.state.children[lane]?.children[index]?.id !== id) return;
      createCards(lane, side === 'before' ? index : index + 1, [
        stateManager.getNewItem('', ' ', true),
      ]);
    },

    replaceItem: (path: Path, items: Item[]) => {
      stateManager.setState((boardData) => afterEdit(boardData, path, items));
    },

    splitItem: (path, id) => {
      const board = stateManager.state;
      const children = splitCard<Item, Lane>(board.children, path, id, {
        edit: (item, text) => stateManager.updateItemContent(item, text),
        create: (text, mark) => stateManager.getNewItem(text, mark),
        reserved: reservedBlockIds(board),
        allocate: newBlockId,
      });
      if (children !== board.children) stateManager.setState({ ...board, children });
    },

    moveItemToLane: (item, path, lane, edge) => {
      stateManager.setState((board) => {
        // A second click or an open menu may still reference the previous row.
        const current = board.children[path[0]]?.children[path[1]];
        if (!current || current.id !== item.id || current.data.checkChar !== item.data.checkChar)
          return board;
        const target = board.children.findIndex((candidate) => candidate.id === lane.id);
        if (target < 0 || target === path[0]) return board;
        const index = edge === 'top' ? 0 : board.children[target].children.length;
        return moveBoardCard(board, path, [target, index], stateManager);
      });
    },

    moveItemToTop: (path: Path) => {
      stateManager.setState((boardData) => moveBoardCard(boardData, path, [path[0], 0]));
    },

    moveItemToBottom: (path: Path) => {
      stateManager.setState((boardData) => {
        const laneIndex = path[0];
        const lane = boardData.children[laneIndex];
        return moveBoardCard(boardData, path, [laneIndex, lane.children.length]);
      });
    },

    addLane: (lane) => createLane(lane),
    insertLane: (path, expected, side, lane) => createLane(lane, { path, expected, side }),

    updateLane: (path, expected, patch) => {
      if (stateManager.hasError() || stateManager.loadingBoard) return false;
      const board = stateManager.state;
      const children = updateLane(board.children, path, expected, patch);
      if (!children) return false;
      if (children === board.children) return true;
      const from = board.children[path[0]].data.title;
      const to = children[path[0]].data.title;
      stateManager.setState(followLaneRename({ ...board, children }, from, to));
      if (stateManager.hasError()) return false;
      if (from !== to) stateManager.onLaneRenamed?.(from, to);
      return true;
    },

    sortLane: (path, expected, sort) => {
      if (stateManager.hasError() || stateManager.loadingBoard) return;
      const board = stateManager.state;
      const children = sortLane(board.children, path, expected, sort);
      if (children === board.children || board !== stateManager.state || stateManager.loadingBoard)
        return;
      // Sorting an already ordered list only toggles the next direction in memory.
      stateManager.setState(
        { ...board, children },
        children[path[0]].children !== board.children[path[0]].children
      );
    },

    archiveLane: (path, id) => archiveList(path, id, true),
    archiveLaneItems: (path, id) => archiveList(path, id, false),

    deleteEntity: (path, id) => {
      const board = stateManager.state;
      const children = deleteEntry(board.children, path, id);
      if (children === board.children) return;
      stateManager.setState(() => {
        const next = { ...board, children };
        return path.length === 1 ? removeLaneCollapse(next, path[0]) : next;
      });
    },

    editItemText: editText,

    archiveItem: ([lane, index], id) => {
      // A delayed action must not archive the card that replaced the original.
      const board = stateManager.state;
      if (board.children[lane]?.children[index]?.id !== id) return;
      stateManager.setState((current) =>
        archiveSelection(stateManager, current, { kind: 'card', lane, index, id })
      );
    },

    addRelation: (from: Item, kind: RelationKind, to: Item) => {
      editMetadata((boardData) => addRelation(boardData, from, kind, to));
    },

    removeRelation: (owner: string, relation: CardRelation) => {
      editMetadata((boardData) => removeRelation(boardData, owner, relation));
    },

    markEpic: (path, item, expectedEpic) => {
      if (stateManager.hasError() || stateManager.loadingBoard) return;
      const board = stateManager.state;
      const live = board.children[path[0]]?.children[path[1]];
      if (!matchesCardText(live, item)) return;
      // Remove the size even when sizes are hidden. The two changes share one history diff.
      const text = setCardSize(live.data.titleRaw, null, stateManager.getSetting('size-tag'));
      if (text !== live.data.titleRaw) editText(path, live, text, { expectedEpic });
      else editMetadata((current) => markEpic(current, live, expectedEpic));
    },

    unmarkEpic: (epic: Item) => {
      editMetadata((boardData) => unmarkEpic(boardData, epic));
    },

    addToEpic: (epic, member, expectedEpic) => {
      editMetadata((boardData) => addToEpic(boardData, epic, member, expectedEpic));
    },

    removeFromEpic: (member, expectedEpic) => {
      editMetadata((current) => removeFromEpic(current, member, expectedEpic));
    },

    setEpicColor: (epic: Item, color: EpicColor) => {
      editMetadata((boardData) => setEpicColor(boardData, epic, color));
    },

    duplicateEntity: (path, id) => {
      const lane = stateManager.state.children[path[0]];
      const current = path.length === 1 ? lane : lane?.children[path[1]];
      if (current?.id !== id) return;
      stateManager.setState((boardData) => {
        const children = duplicateEntry(boardData.children, path, generateInstanceId);
        if (children === boardData.children) return boardData;
        const next = { ...boardData, children };
        if (path.length === 1) {
          const collapseState = view.getViewState('list-collapse');
          const op = (collapseState: boolean[]) => {
            const newState = [...collapseState];
            newState.splice(path.last(), 0, collapseState[path.last()]);
            return newState;
          };
          view.setViewState('list-collapse', undefined, op);

          return update<Board>(next, {
            data: { settings: { 'list-collapse': { $set: op(collapseState) } } },
          });
        }

        return next;
      });
    },
  };
}
