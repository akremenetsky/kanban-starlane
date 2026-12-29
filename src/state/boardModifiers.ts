import update from 'immutability-helper';
import { Path } from 'src/dnd/types';
import {
  appendEntities,
  getEntityFromPath,
  insertEntity,
  prependEntities,
  removeEntity,
  updateEntity,
  updateParentEntity,
} from 'src/dnd/util/data';
import { getTaskStatusDone } from 'src/integrations/tasks';
import { Board, CardRelation, DataTypes, EpicColor, Item, Lane } from 'src/model/types';
import { setCardSize } from 'src/parsers/cardSize';
import { generateInstanceId } from 'src/shared/ids';
import { moment } from 'src/shared/moment';
import { KanbanView } from 'src/view/KanbanView';

import { statusTransition } from '../../packages/core/src/cards';
import { StateManager } from './StateManager';
import { addToEpic, markEpic, removeFromEpic, setEpicColor, unmarkEpic } from './cardEpics';
import { withBlockIds } from './cardHistory';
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
  insertItems: (path: Path, items: Item[]) => void;
  replaceItem: (path: Path, items: Item[]) => void;
  splitItem: (path: Path, items: Item[]) => void;
  moveItemToLane: (item: Item, path: Path, lane: Lane, edge: 'top' | 'bottom') => void;
  moveItemToTop: (path: Path) => void;
  moveItemToBottom: (path: Path) => void;
  addLane: (lane: Lane) => void;
  insertLane: (path: Path, lane: Lane) => void;
  updateLane: (path: Path, lane: Lane) => void;
  archiveLane: (path: Path) => void;
  archiveLaneItems: (path: Path) => void;
  deleteEntity: (path: Path) => void;
  updateItem: (path: Path, item: Item) => void;
  archiveItem: (path: Path) => void;
  duplicateEntity: (path: Path) => void;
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
  const appendArchiveDate = (item: Item) => {
    const archiveDateFormat = stateManager.getSetting('archive-date-format');
    const archiveDateSeparator = stateManager.getSetting('archive-date-separator');
    const archiveDateAfterTitle = stateManager.getSetting('append-archive-date');

    const newTitle = [moment().format(archiveDateFormat)];

    if (archiveDateSeparator) newTitle.push(archiveDateSeparator);

    newTitle.push(item.data.titleRaw);

    if (archiveDateAfterTitle) newTitle.reverse();

    const titleRaw = newTitle.join(' ');
    return stateManager.updateItemContent(item, titleRaw);
  };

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
    appendItems: (path: Path, items: Item[]) => {
      stateManager.setState((boardData) => appendEntities(boardData, path, items));
    },

    prependItems: (path: Path, items: Item[]) => {
      stateManager.setState((boardData) => prependEntities(boardData, path, items));
    },

    insertItems: (path: Path, items: Item[]) => {
      stateManager.setState((boardData) => insertEntity(boardData, path, items));
    },

    replaceItem: (path: Path, items: Item[]) => {
      stateManager.setState((boardData) => afterEdit(boardData, path, items));
    },

    splitItem: (path: Path, items: Item[]) => {
      stateManager.setState((boardData) => {
        return insertEntity(removeEntity(boardData, path), path, items);
      });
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

    archiveLane: (path: Path) => {
      stateManager.setState((boardData) => {
        const lane = getEntityFromPath<Lane>(boardData, path);
        const items = lane.children;

        try {
          const collapseState = view.getViewState('list-collapse');
          const op = (collapseState: boolean[]) => {
            const newState = [...collapseState];
            newState.splice(path.last(), 1);
            return newState;
          };
          view.setViewState('list-collapse', undefined, op);

          return update<Board>(removeEntity(boardData, path), {
            data: {
              settings: { 'list-collapse': { $set: op(collapseState) } },
              archive: {
                $unshift: stateManager.getSetting('archive-with-date')
                  ? items.map(appendArchiveDate)
                  : items,
              },
            },
          });
        } catch (e) {
          stateManager.setError(e);
          return boardData;
        }
      });
    },

    archiveLaneItems: (path: Path) => {
      stateManager.setState((boardData) => {
        const lane = getEntityFromPath<Lane>(boardData, path);
        const items = lane.children;

        try {
          return update(
            updateEntity(boardData, path, {
              children: {
                $set: [],
              },
            }),
            {
              data: {
                archive: {
                  $unshift: stateManager.getSetting('archive-with-date')
                    ? items.map(appendArchiveDate)
                    : items,
                },
              },
            }
          );
        } catch (e) {
          stateManager.setError(e);
          return boardData;
        }
      });
    },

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

    archiveItem: (path: Path) => {
      stateManager.setState((boardData) => {
        const item = getEntityFromPath<Item>(boardData, path);
        try {
          return update(removeEntity(boardData, path), {
            data: {
              archive: {
                $push: [
                  stateManager.getSetting('archive-with-date') ? appendArchiveDate(item) : item,
                ],
              },
            },
          });
        } catch (e) {
          stateManager.setError(e);
          return boardData;
        }
      });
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

    duplicateEntity: (path: Path) => {
      stateManager.setState((boardData) => {
        const entity = getEntityFromPath(boardData, path);
        // Copies get new ids; a block id must stay unique, so they do not get the original's.
        const copyItem = (item: Item) =>
          update(item, { id: { $set: generateInstanceId() }, data: { $unset: ['blockId'] } });
        const entityWithNewID =
          entity.type === DataTypes.Item
            ? copyItem(entity as Item)
            : update(entity, {
                id: { $set: generateInstanceId() },
                children: { $set: (entity as Lane).children.map(copyItem) },
              });

        if (entity.type === DataTypes.Lane) {
          const collapseState = view.getViewState('list-collapse');
          const op = (collapseState: boolean[]) => {
            const newState = [...collapseState];
            newState.splice(path.last(), 0, collapseState[path.last()]);
            return newState;
          };
          view.setViewState('list-collapse', undefined, op);

          return update<Board>(insertEntity(boardData, path, [entityWithNewID]), {
            data: { settings: { 'list-collapse': { $set: op(collapseState) } } },
          });
        }

        return insertEntity(boardData, path, [entityWithNewID]);
      });
    },
  };
}
