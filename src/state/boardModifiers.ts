import update from 'immutability-helper';
import { Path } from 'src/dnd/types';
import {
  appendEntities,
  getEntityFromPath,
  insertEntity,
  removeEntity,
  updateParentEntity,
} from 'src/dnd/util/data';
import { getTaskStatusDone } from 'src/integrations/tasks';
import { Board, CardRelation, DataTypes, EpicColor, Item, Lane } from 'src/model/types';
import { setCardSize } from 'src/parsers/cardSize';
import { generateInstanceId } from 'src/shared/ids';
import { KanbanView } from 'src/view/KanbanView';

import { statusTransition } from '../../packages/core/src/cards';
import { duplicateEntry, insertCards, splitCard } from '../../packages/core/src/creation';
import { StateManager } from './StateManager';
import { archiveSelection } from './archive';
import { addToEpic, markEpic, removeFromEpic, setEpicColor, unmarkEpic } from './cardEpics';
import { newBlockId, reservedBlockIds, withBlockIds } from './cardHistory';
import { moveBoardCard } from './cardMovement';
import { RelationKind, addRelation, removeRelation } from './cardRelations';
import { setCardTimer } from './cardTimer';
import { followLaneRename } from './linkedLanes';

export interface BoardModifiers {
  /** Resolve a live card by identity, allocating a block ID only on explicit request. */
  setTimer: (item: Item, running: boolean) => void;
  ensureCardId: (item: Item) => string | undefined;
  appendItems: (path: Path, items: Item[]) => void;
  prependItems: (path: Path, items: Item[]) => void;
  insertAdjacent: (path: Path, id: string, side: 'before' | 'after') => void;
  replaceItem: (path: Path, items: Item[]) => void;
  splitItem: (path: Path, id: string) => void;
  moveItemToLane: (item: Item, path: Path, lane: Lane, edge: 'top' | 'bottom') => void;
  moveItemToTop: (path: Path) => void;
  moveItemToBottom: (path: Path) => void;
  addLane: (lane: Lane) => void;
  insertLane: (path: Path, lane: Lane) => void;
  updateLane: (path: Path, lane: Lane) => void;
  archiveLane: (path: Path, id: string) => void;
  archiveLaneItems: (path: Path, id: string) => void;
  deleteEntity: (path: Path) => void;
  updateItem: (path: Path, item: Item) => void;
  archiveItem: (path: Path, id: string) => void;
  duplicateEntity: (path: Path, id: string) => void;
  /** Relates `from` to `to` as `kind` (seen from `from`). */
  addRelation: (from: Item, kind: RelationKind, to: Item) => void;
  /** Removes a stored relation; `owner` is the block id of the card that stores it. */
  removeRelation: (owner: string, relation: CardRelation) => void;
  /** Makes the card at `path` an epic; an epic has no size, so its size tag is removed. */
  markEpic: (path: Path, item: Item) => void;
  unmarkEpic: (epic: Item) => void;
  /** Adds `member` to `epic`, taking it out of its current epic. */
  addToEpic: (epic: Item, member: Item) => void;
  removeFromEpic: (member: Item) => void;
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
    });
  }

  return {
    setTimer: (item, running) => {
      if (stateManager.hasError() || stateManager.getSetting('card-history') === false) return;
      const current = stateManager.state;
      const next = setCardTimer(current, item, running);
      if (next !== current) stateManager.setState(next);
    },
    ensureCardId: (item: Item) => {
      const current = stateManager.state;
      if (
        stateManager.hasError() ||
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

    addLane: (lane: Lane) => {
      stateManager.setState((boardData) => {
        const collapseState = view.getViewState('list-collapse') || [];
        const op = (collapseState: boolean[]) => {
          const newState = [...collapseState];
          newState.push(false);
          return newState;
        };

        view.setViewState('list-collapse', undefined, op);
        return update<Board>(appendEntities(boardData, [], [lane]), {
          data: { settings: { 'list-collapse': { $set: op(collapseState) } } },
        });
      });
    },

    insertLane: (path: Path, lane: Lane) => {
      stateManager.setState((boardData) => {
        const collapseState = view.getViewState('list-collapse');
        const op = (collapseState: boolean[]) => {
          const newState = [...collapseState];
          newState.splice(path.last(), 0, false);
          return newState;
        };

        view.setViewState('list-collapse', undefined, op);

        return update<Board>(insertEntity(boardData, path, [lane]), {
          data: { settings: { 'list-collapse': { $set: op(collapseState) } } },
        });
      });
    },

    updateLane: (path: Path, lane: Lane) => {
      const oldTitle = getEntityFromPath<Lane>(stateManager.state, path)?.data.title;

      stateManager.setState((boardData) => {
        const updated = updateParentEntity(boardData, path, {
          children: {
            [path[path.length - 1]]: {
              $set: lane,
            },
          },
        });
        return followLaneRename(updated, oldTitle, lane.data.title);
      });

      if (oldTitle !== undefined && oldTitle !== lane.data.title) {
        stateManager.onLaneRenamed?.(oldTitle, lane.data.title);
      }
    },

    archiveLane: (path, id) => archiveList(path, id, true),
    archiveLaneItems: (path, id) => archiveList(path, id, false),

    deleteEntity: (path: Path) => {
      stateManager.setState((boardData) => {
        const entity = getEntityFromPath(boardData, path);

        if (entity.type === DataTypes.Lane) {
          const collapseState = view.getViewState('list-collapse');
          const op = (collapseState: boolean[]) => {
            const newState = [...collapseState];
            newState.splice(path.last(), 1);
            return newState;
          };
          view.setViewState('list-collapse', undefined, op);

          return update<Board>(removeEntity(boardData, path), {
            data: { settings: { 'list-collapse': { $set: op(collapseState) } } },
          });
        }

        return removeEntity(boardData, path);
      });
    },

    updateItem: (path: Path, item: Item) => {
      stateManager.setState((boardData) => {
        return afterEdit(boardData, path, [item]);
      });
    },

    archiveItem: ([lane, index], id) => {
      // A delayed action must not archive the card that replaced the original.
      const board = stateManager.state;
      if (board.children[lane]?.children[index]?.id !== id) return;
      stateManager.setState((current) =>
        archiveSelection(stateManager, current, { kind: 'card', lane, index, id })
      );
    },

    addRelation: (from: Item, kind: RelationKind, to: Item) => {
      stateManager.setState((boardData) => addRelation(boardData, from, kind, to));
    },

    removeRelation: (owner: string, relation: CardRelation) => {
      stateManager.setState((boardData) => removeRelation(boardData, owner, relation));
    },

    markEpic: (path: Path, item: Item) => {
      stateManager.setState((boardData) => {
        let board = boardData;
        let card = item;
        // Also with sizes switched off: switching them on later must not give the epic a size.
        const titleRaw = setCardSize(item.data.titleRaw, null, stateManager.getSetting('size-tag'));
        if (titleRaw !== item.data.titleRaw) {
          card = stateManager.updateItemContent(item, titleRaw);
          board = updateParentEntity(board, path, {
            children: { [path[path.length - 1]]: { $set: card } },
          });
        }
        return markEpic(board, card);
      });
    },

    unmarkEpic: (epic: Item) => {
      stateManager.setState((boardData) => unmarkEpic(boardData, epic));
    },

    addToEpic: (epic: Item, member: Item) => {
      stateManager.setState((boardData) => addToEpic(boardData, epic, member));
    },

    removeFromEpic: (member: Item) => {
      stateManager.setState((boardData) => removeFromEpic(boardData, member));
    },

    setEpicColor: (epic: Item, color: EpicColor) => {
      stateManager.setState((boardData) => setEpicColor(boardData, epic, color));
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
