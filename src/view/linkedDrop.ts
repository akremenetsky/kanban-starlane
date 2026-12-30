/**
 * Drag and drop of cards in lanes that show linked lanes (see state/linkedDrop.ts).
 * Positions coming from the DnD engine are positions in the combined lists; these helpers
 * turn them into moves inside the cards' own files.
 */
import { TFile } from 'obsidian';
import { Entity, Path } from 'src/dnd/types';
import { DataTypes, Item, Lane, LinkedLanes } from 'src/model/types';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';
import { getBoardColor } from 'src/shared/colors';
import { StateManager } from 'src/state/StateManager';
import { moveBoardCard } from 'src/state/cardMovement';
import {
  LinkedDropPlan,
  applyBlockIds,
  applyOrders,
  isMixedLane,
  planLinkedDrop,
  resolveDisplayPath,
  toOwnSlot,
} from 'src/state/linkedDrop';
import { GetBoard, readLinkedLanes, resolveLaneSources } from 'src/state/linkedLanes';

function stateManagerByPath(plugin: KanbanPlugin, path: string): StateManager | undefined {
  const file = plugin.app.vault.getAbstractFileByPath(path);
  return file instanceof TFile ? plugin.stateManagers.get(file) : undefined;
}

/** Linked boards as the UI sees them: a board never shows itself (see useLinkedBoards). */
export function boardGetter(plugin: KanbanPlugin, own: StateManager): GetBoard {
  return (path) => (path === own.file.path ? undefined : stateManagerByPath(plugin, path)?.state);
}

function stateManagerOf(plugin: KanbanPlugin, entity: Entity) {
  const view = plugin.getKanbanView(entity.scopeId, entity.getData().win);
  return view ? plugin.stateManagers.get(view.file) : undefined;
}

// Drag completion runs after the drop animation. The same slot may already hold a different card.
const laneOrigins = new WeakMap<Entity, Lane>();
const origins = new WeakMap<Entity, { item: Item; file: string | null; links?: LinkedLanes }>();

function ready(manager: StateManager | undefined): manager is StateManager {
  return !!manager?.state && !manager.loadingBoard && !manager.hasError();
}

/** Cards of linked boards may only be dropped into lanes that show a lane of their board. */
export function getLinkedDropFilter(plugin: KanbanPlugin, dragEntity: Entity) {
  const renderedData = dragEntity.getData();
  const stateManager = stateManagerOf(plugin, dragEntity);
  if (renderedData.type === DataTypes.Lane) {
    laneOrigins.delete(dragEntity);
    if (!ready(stateManager)) return null;
    const path = dragEntity.getPath();
    const lane = stateManager.state.children[path[0]];
    if (
      path.length === 1 &&
      lane &&
      lane.id === renderedData.id &&
      'data' in renderedData &&
      lane.data === renderedData.data
    )
      laneOrigins.set(dragEntity, lane);
    return null;
  }
  if (renderedData.type !== DataTypes.Item) return null;
  origins.delete(dragEntity);
  if (!ready(stateManager)) return null;

  const getBoard = boardGetter(plugin, stateManager);
  const board = stateManager.state;
  const resolved = resolveDisplayPath(board, dragEntity.getPath(), getBoard);
  if (!resolved) return null;
  const owner = resolved.file ? stateManagerByPath(plugin, resolved.file) : stateManager;
  if (!ready(owner)) return null;
  const [lane, index] = resolved.path;
  const item = owner.state.children[lane]?.children[index];
  const rendered = getEntityData(dragEntity.getData());
  if (!item || item.id !== rendered.id || item.data !== rendered.data) return null;
  origins.set(dragEntity, {
    item,
    file: resolved.file,
    links: board.data.settings['linked-lanes'],
  });
  if (!resolved.file) return null;

  const linked = readLinkedLanes(board.data.settings);
  const allowed = new Set<number>();
  board.children.forEach((lane, i) => {
    const sources = resolveLaneSources(linked[lane.data.title], getBoard);
    if (sources.some((s) => s.file === resolved.file)) allowed.add(i);
  });

  return (dropEntity: Entity) =>
    dropEntity.scopeId === dragEntity.scopeId && allowed.has(dropEntity.getPath()[0]);
}

export type LinkedDropResult =
  /** Not about linked lanes: handle as usual. */
  | null
  /** Done (or refused). */
  | 'handled'
  /** A move between two boards: handle as usual with these own-board paths. */
  | { dragPath: Path; dropPath: Path };

/** Handle an item drop if a lane with linked lanes is involved. */
export function handleLinkedDrop(
  plugin: KanbanPlugin,
  dragEntity: Entity,
  dropEntity: Entity,
  dropPath: Path
): LinkedDropResult {
  const dragStateManager = stateManagerOf(plugin, dragEntity);
  const dropStateManager = stateManagerOf(plugin, dropEntity);
  if (dragEntity.getData().type === DataTypes.Lane) {
    const lane = laneOrigins.get(dragEntity);
    laneOrigins.delete(dragEntity);
    if (!lane || !ready(dragStateManager) || !ready(dropStateManager)) return 'handled';
    const path = dragEntity.getPath();
    return path.length === 1 && dragStateManager.state.children[path[0]] === lane
      ? null
      : 'handled';
  }
  const origin = origins.get(dragEntity);
  origins.delete(dragEntity);
  if (!origin || !ready(dragStateManager) || !ready(dropStateManager)) return 'handled';
  if (origin.links !== dragStateManager.state.data.settings['linked-lanes']) return 'handled';

  const dragGetBoard = boardGetter(plugin, dragStateManager);
  const dropGetBoard = boardGetter(plugin, dropStateManager);
  const dragPath = dragEntity.getPath();
  const resolved = resolveDisplayPath(dragStateManager.state, dragPath, dragGetBoard);
  if (!resolved || resolved.file !== origin.file) return 'handled';
  const owner = resolved.file ? stateManagerByPath(plugin, resolved.file) : dragStateManager;
  const [lane, index] = resolved.path;
  // A Markdown reload can reuse a runtime ID for the replacement at the same position.
  if (!ready(owner) || owner.state.children[lane]?.children[index] !== origin.item)
    return 'handled';
  const dragMixed = isMixedLane(dragStateManager.state, dragPath[0], dragGetBoard);
  const dropMixed = isMixedLane(dropStateManager.state, dropPath[0], dropGetBoard);
  if (!dragMixed && !dropMixed) return null;

  if (dragStateManager === dropStateManager) {
    const plan = planLinkedDrop(dragStateManager.state, dragGetBoard, dragPath, dropPath);
    if (plan) applyPlan(plugin, dragStateManager, plan);
    return 'handled';
  }

  // Between two boards: only own cards travel, and only their own-board positions matter.
  if (resolved.file !== null) return 'handled';
  const slot = dropMixed ? toOwnSlot(dropStateManager.state, dropPath, dropGetBoard) : dropPath;
  return slot ? { dragPath: resolved.path, dropPath: slot } : 'handled';
}

function applyPlan(plugin: KanbanPlugin, stateManager: StateManager, plan: LinkedDropPlan) {
  const idsByFile = new Map<string, LinkedDropPlan['blockIds']>();
  plan.blockIds.forEach((b) => idsByFile.set(b.file, [...(idsByFile.get(b.file) ?? []), b]));

  // Do not save slots for IDs whose owners are still loading an external revision.
  for (const file of idsByFile.keys()) {
    if (!ready(stateManagerByPath(plugin, file))) return;
  }

  if (plan.move) {
    const { file, from, to } = plan.move;
    const target = file === null ? stateManager : stateManagerByPath(plugin, file);

    if (!ready(target)) return;
    const before = target.state;
    const display = stateManager.state;
    const next = moveBoardCard(before, from, to, target);
    if (next === before || stateManager.state !== display) return;
    target.setState(
      file === null
        ? applyOrders(next, plan.orders)
        : applyBlockIds(next, idsByFile.get(file) ?? [])
    );

    if (file) idsByFile.delete(file);
  }

  idsByFile.forEach((ids, file) => {
    stateManagerByPath(plugin, file)?.setState((board) => applyBlockIds(board, ids));
  });

  if (plan.move?.file !== null) {
    stateManager.setState((board) => applyOrders(board, plan.orders));
  }
}

/** For the drag overlay: the linked board a dragged card belongs to, if any. */
export function getLinkedOverlaySource(
  plugin: KanbanPlugin,
  stateManager: StateManager,
  path: Path
) {
  const resolved = resolveDisplayPath(stateManager.state, path, boardGetter(plugin, stateManager));
  if (!resolved?.file) return null;

  const source = stateManagerByPath(plugin, resolved.file);
  return source
    ? {
        stateManager: source,
        color: getBoardColor(resolved.file, source.getSetting('board-color')),
      }
    : null;
}

/** Entity data without the fields the DnD engine adds (sortAxis, win). */
export function getEntityData(data: object): Item {
  const { sortAxis, win, ...entity } = data as { sortAxis?: unknown; win?: unknown };
  return entity as Item;
}
