import classcat from 'classcat';
import { JSX, createPortal, memo, useCallback, useMemo } from 'preact/compat';
import { DraggableItem } from 'src/components/Item/Item';
import { DraggableLane } from 'src/components/Lane/Lane';
import { KanbanContext } from 'src/components/context';
import { c } from 'src/components/helpers';
import { FRONTMATTER_KEY } from 'src/constants';
import { DndContext } from 'src/dnd/components/DndContext';
import { DragOverlay } from 'src/dnd/components/DragOverlay';
import { Entity } from 'src/dnd/types';
import { getEntityFromPath } from 'src/dnd/util/data';
import { DataTypes, Item, Lane } from 'src/model/types';
import KanbanPlugin from 'src/plugin/KanbanPlugin';
import { getBoardModifiers } from 'src/state/boardModifiers';
import { moveBoardCard } from 'src/state/cardMovement';
import { insertExternalCards } from 'src/state/externalDrop';
import { moveBoardLane } from 'src/state/laneMovement';
import { transferBoardCard } from 'src/state/linkedMove';

import { KanbanView } from './KanbanView';
import {
  boardGetter,
  getEntityData,
  getLinkedDropFilter,
  getLinkedOverlaySource,
  handleLinkedDrop,
} from './linkedDrop';

export function createApp(win: Window, plugin: KanbanPlugin) {
  return <DragDropApp win={win} plugin={plugin} />;
}

const View = memo(function View({ view }: { view: KanbanView }) {
  return createPortal(view.getPortal(), view.contentEl);
});

export function DragDropApp({ win, plugin }: { win: Window; plugin: KanbanPlugin }) {
  const views = plugin.useKanbanViews(win);
  const portals: JSX.Element[] = views.map((view) => <View key={view.id} view={view} />);

  const handleDrop = useCallback(
    (dragEntity: Entity, dropEntity: Entity) => {
      if (!dragEntity || !dropEntity) {
        return;
      }

      if (dragEntity.scopeId === 'htmldnd') {
        const data = dragEntity.getData();
        const target = dropEntity.getData();
        const manager = plugin.getStateManagerFromViewID(data.viewId, data.win);
        if (
          !manager ||
          manager !== plugin.getStateManagerFromViewID(dropEntity.scopeId, target.win)
        )
          return;
        try {
          insertExternalCards(
            manager,
            dropEntity.getPath(),
            target,
            data.content,
            boardGetter(plugin, manager)
          );
        } catch (error) {
          manager.setError(error);
          console.error(error);
        }
        return;
      }

      let dragPath = dragEntity.getPath();
      let dropPath = dropEntity.getPath();
      const dragEntityData = dragEntity.getData();
      const dropEntityData = dropEntity.getData();
      const linked = handleLinkedDrop(plugin, dragEntity, dropEntity, dropPath);
      if (linked === 'handled') return;
      if (linked) {
        dragPath = linked.dragPath;
        dropPath = linked.dropPath;
      }

      const sourceView = plugin.getKanbanView(dragEntity.scopeId, dragEntityData.win);
      const destinationView = plugin.getKanbanView(dropEntity.scopeId, dropEntityData.win);
      const source = plugin.stateManagers.get(sourceView?.file);
      const destination = plugin.stateManagers.get(destinationView?.file);
      if (!source || !destination) return;
      const board = source.state;

      if (dragEntityData.type === DataTypes.Lane) {
        void moveBoardLane(
          source,
          sourceView,
          dragPath,
          board.children[dragPath[0]],
          destination,
          destinationView,
          dropPath
        );
        return;
      }
      const inDropArea =
        dropEntityData.acceptsSort && !dropEntityData.acceptsSort.includes(dragEntityData.type);
      if (inDropArea) {
        const parent = destination.state.children[dropPath[0]];
        if (!parent) return;
        const append =
          source !== destination &&
          (destination.getSetting('new-card-insertion-method') || 'append') === 'append';
        dropPath = [...dropPath, append ? parent.children.length : 0];
      }
      if (source === destination) {
        const next = moveBoardCard(board, dragPath, dropPath, source);
        if (next !== board) source.setState(next);
        return;
      }

      const item = board.children[dragPath[0]]?.children[dragPath[1]];
      if (item) void transferBoardCard(source, destination, dragPath, dropPath, item);
    },
    [views]
  );

  const getDropFilter = useCallback(
    (dragEntity: Entity) => getLinkedDropFilter(plugin, dragEntity),
    [plugin]
  );

  if (portals.length)
    return (
      <DndContext win={win} onDrop={handleDrop} getDropFilter={getDropFilter}>
        {...portals}
        <DragOverlay>
          {(entity, styles) => {
            const [data, context] = useMemo(() => {
              if (entity.scopeId === 'htmldnd') {
                return [null, null];
              }

              const overlayData = entity.getData();

              const view = plugin.getKanbanView(entity.scopeId, overlayData.win);
              const ownStateManager = plugin.stateManagers.get(view.file);

              if (overlayData.type === DataTypes.Item) {
                // In combined lanes the card may belong to a linked board.
                const source = getLinkedOverlaySource(plugin, ownStateManager, entity.getPath());
                const stateManager = source?.stateManager ?? ownStateManager;
                return [
                  getEntityData(overlayData),
                  {
                    view,
                    stateManager,
                    boardModifiers: getBoardModifiers(view, stateManager),
                    filePath: stateManager.file.path,
                    linkedColor: source?.color,
                  },
                ];
              }

              const data = getEntityFromPath(ownStateManager.state, entity.getPath());
              const boardModifiers = getBoardModifiers(view, ownStateManager);
              const filePath = view.file.path;

              return [
                data,
                {
                  view,
                  stateManager: ownStateManager,
                  boardModifiers,
                  filePath,
                },
              ];
            }, [entity]);

            if (data?.type === DataTypes.Lane) {
              const boardView =
                context?.view.viewSettings[FRONTMATTER_KEY] ||
                context?.stateManager.getSetting(FRONTMATTER_KEY);
              const collapseState =
                context?.view.viewSettings['list-collapse'] ||
                context?.stateManager.getSetting('list-collapse');
              const laneIndex = entity.getPath().last();

              return (
                <KanbanContext.Provider value={context}>
                  <div
                    className={classcat([
                      c('drag-container'),
                      {
                        [c('horizontal')]: boardView !== 'list',
                        [c('vertical')]: boardView === 'list',
                      },
                    ])}
                    style={styles}
                  >
                    <DraggableLane
                      lane={data as Lane}
                      laneIndex={laneIndex}
                      isStatic={true}
                      isCollapsed={!!collapseState[laneIndex]}
                      collapseDir={boardView === 'list' ? 'vertical' : 'horizontal'}
                    />
                  </div>
                </KanbanContext.Provider>
              );
            }

            if (data?.type === DataTypes.Item) {
              return (
                <KanbanContext.Provider value={context}>
                  <div className={c('drag-container')} style={styles}>
                    <DraggableItem
                      item={data as Item}
                      itemIndex={0}
                      isStatic={true}
                      linkedColor={(context as { linkedColor?: string }).linkedColor}
                    />
                  </div>
                </KanbanContext.Provider>
              );
            }

            return <div />;
          }}
        </DragOverlay>
      </DndContext>
    );
}
