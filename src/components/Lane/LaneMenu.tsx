import { Menu, Platform } from 'obsidian';
import { Dispatch, StateUpdater, useContext, useEffect, useMemo, useState } from 'preact/hooks';
import { KanbanContext } from 'src/components/context';
import { c } from 'src/components/helpers';
import { Path } from 'src/dnd/types';
import { t } from 'src/lang/helpers';
import { anyToString } from 'src/model/metadataValues';
import { EditState, Item, Lane, LaneSort, LaneTemplate } from 'src/model/types';
import { lableToName } from 'src/parsers/helpers/inlineMetadata';
import { generateInstanceId } from 'src/shared/ids';
import { defaultSort } from 'src/shared/util';

import { LinkLanesModal } from './LinkLanesModal';

export type LaneAction = 'delete' | 'archive' | 'archive-items' | null;

const actionLabels = {
  delete: {
    description: t('Are you sure you want to delete this list and all its cards?'),
    confirm: t('Yes, delete list'),
  },
  archive: {
    description: t('Are you sure you want to archive this list and all its cards?'),
    confirm: t('Yes, archive list'),
  },
  'archive-items': {
    description: t('Are you sure you want to archive all cards in this list?'),
    confirm: t('Yes, archive cards'),
  },
};

export interface ConfirmActionProps {
  lane: Lane;
  action: LaneAction;
  cancel: () => void;
  onAction: () => void;
}

export function ConfirmAction({ action, cancel, onAction, lane }: ConfirmActionProps) {
  useEffect(() => {
    // Immediately execute action if lane is empty
    if (action && lane.children.length === 0) {
      onAction();
    }
  }, [action, lane.children.length]);

  if (!action || (action && lane.children.length === 0)) return null;

  return (
    <div className={c('action-confirm-wrapper')}>
      <div className={c('action-confirm-text')}>{actionLabels[action].description}</div>
      <div>
        <button onClick={onAction} className={c('confirm-action-button')}>
          {actionLabels[action].confirm}
        </button>
        <button onClick={cancel} className={c('cancel-action-button')}>
          Cancel
        </button>
      </div>
    </div>
  );
}

export interface UseSettingsMenuParams {
  setEditState: Dispatch<StateUpdater<EditState>>;
  setDescriptionEditState: Dispatch<StateUpdater<EditState>>;
  path: Path;
  lane: Lane;
}

export function useSettingsMenu({
  setEditState,
  setDescriptionEditState,
  path,
  lane,
}: UseSettingsMenuParams) {
  const { stateManager, boardModifiers, view } = useContext(KanbanContext);
  const [confirmAction, setConfirmAction] = useState<LaneAction>(null);

  const settingsMenu = useMemo(() => {
    const metadataSortOptions = new Set<string>();
    let canSortDate = false;
    let canSortTags = false;

    lane.children.forEach((item) => {
      const taskData = item.data.metadata.inlineMetadata;
      if (taskData) {
        taskData.forEach((m) => {
          if (m.key === 'repeat') return;
          if (!metadataSortOptions.has(m.key)) metadataSortOptions.add(m.key);
        });
      }

      if (!canSortDate && item.data.metadata.date) canSortDate = true;
      if (!canSortTags && item.data.metadata.tags?.length) canSortTags = true;
    });

    function insert(side: 'before' | 'after') {
      boardModifiers.insertLane(path, lane, side, {
        ...LaneTemplate,
        id: generateInstanceId(),
        children: [],
        data: { title: '', shouldMarkItemsComplete: false, editInViewId: view.id },
      });
    }

    const menu = new Menu()
      .addItem((item) => {
        item
          .setIcon('lucide-edit-3')
          .setTitle(t('Edit list'))
          .onClick(() => setEditState({ x: 0, y: 0 }));
      })
      .addItem((item) => {
        item
          .setIcon('lucide-text')
          .setTitle(lane.data.description ? t('Edit description') : t('Add description'))
          .onClick(() => setDescriptionEditState({ x: 0, y: 0 }));
      })
      .addItem((item) => {
        item
          .setIcon('lucide-archive')
          .setTitle(t('Archive cards'))
          .onClick(() => setConfirmAction('archive-items'));
      })
      .addItem((item) => {
        item
          .setIcon('lucide-link')
          .setTitle(t('Show cards from other boards'))
          .onClick(() => new LinkLanesModal(view, stateManager, lane.data.title).open());
      })
      .addSeparator()
      .addItem((i) => {
        i.setIcon('arrow-left-to-line')
          .setTitle(t('Insert list before'))
          .onClick(() => insert('before'));
      })
      .addItem((i) => {
        i.setIcon('arrow-right-to-line')
          .setTitle(t('Insert list after'))
          .onClick(() => insert('after'));
      })
      .addSeparator()
      .addItem((item) => {
        item
          .setIcon('lucide-archive')
          .setTitle(t('Archive list'))
          .onClick(() => setConfirmAction('archive'));
      })
      .addItem((item) => {
        item
          .setIcon('lucide-trash-2')
          .setTitle(t('Delete list'))
          .onClick(() => setConfirmAction('delete'));
      })
      .addSeparator();

    const addSortOptions = (menu: Menu) => {
      function addSort(
        title: string,
        ascending: LaneSort | string,
        descending: LaneSort | string,
        sort: (children: Item[], desc: boolean) => void
      ) {
        menu.addItem((item) => {
          item
            .setIcon('arrow-down-up')
            .setTitle(title)
            .onClick(() => {
              // The menu can stay open while another pane changes the order or adds cards.
              boardModifiers.sortLane(path, lane, (live) => {
                const children = live.children;
                const desc = live.data.sorted === ascending;
                sort(children, desc);
                return { children, sorted: desc ? descending : ascending };
              });
            });
        });
      }

      addSort(t('Sort by card text'), LaneSort.TitleAsc, LaneSort.TitleDsc, (children, desc) => {
        children.sort((a, b) =>
          desc ? b.data.title.localeCompare(a.data.title) : a.data.title.localeCompare(b.data.title)
        );
      });

      if (canSortDate) {
        addSort(t('Sort by date'), LaneSort.DateAsc, LaneSort.DateDsc, (children, desc) => {
          const mod = desc ? -1 : 1;
          children.sort((a, b) => {
            const aDate = a.data.metadata.time || a.data.metadata.date;
            const bDate = b.data.metadata.time || b.data.metadata.date;
            if (aDate && !bDate) return -mod;
            if (bDate && !aDate) return mod;
            if (!aDate && !bDate) return 0;
            return (aDate.isBefore(bDate) ? -1 : 1) * mod;
          });
        });
      }

      if (canSortTags) {
        addSort(t('Sort by tags'), LaneSort.TagsAsc, LaneSort.TagsDsc, (children, desc) => {
          const tagSortOrder = stateManager.getSetting('tag-sort');
          children.sort((a, b) => {
            const tagsA = a.data.metadata.tags;
            const tagsB = b.data.metadata.tags;
            if (!tagsA?.length && !tagsB?.length) return 0;
            if (!tagsA?.length) return 1;
            if (!tagsB?.length) return -1;

            const aSortOrder = tagSortOrder?.findIndex((sort) => tagsA.includes(sort.tag)) ?? -1;
            const bSortOrder = tagSortOrder?.findIndex((sort) => tagsB.includes(sort.tag)) ?? -1;
            if (aSortOrder > -1 && bSortOrder < 0) return desc ? 1 : -1;
            if (bSortOrder > -1 && aSortOrder < 0) return desc ? -1 : 1;
            if (aSortOrder > -1 && bSortOrder > -1) {
              return desc ? bSortOrder - aSortOrder : aSortOrder - bSortOrder;
            }
            return desc
              ? defaultSort(tagsB.join(''), tagsA.join(''))
              : defaultSort(tagsA.join(''), tagsB.join(''));
          });
        });
      }

      metadataSortOptions.forEach((key) => {
        const title = t('Sort by') + ' ' + lableToName(key).toLocaleLowerCase();
        addSort(title, key + '-asc', key + '-desc', (children, desc) => {
          children.sort((a, b) => {
            const valA = a.data.metadata.inlineMetadata?.find((m) => m.key === key);
            const valB = b.data.metadata.inlineMetadata?.find((m) => m.key === key);
            if (valA === undefined && valB === undefined) return 0;
            if (valA === undefined) return 1;
            if (valB === undefined) return -1;

            const textA = anyToString(valA.value, stateManager);
            const textB = anyToString(valB.value, stateManager);
            return desc ? defaultSort(textB, textA) : defaultSort(textA, textB);
          });
        });
      });
    };

    if (Platform.isPhone) {
      addSortOptions(menu);
    } else {
      menu.addItem((item) => {
        const submenu = item.setTitle(t('Sort by')).setIcon('arrow-down-up').setSubmenu();

        addSortOptions(submenu);
      });
    }

    return menu;
  }, [
    stateManager,
    boardModifiers,
    view,
    setConfirmAction,
    setDescriptionEditState,
    setEditState,
    path,
    lane,
  ]);

  return {
    settingsMenu,
    confirmAction,
    setConfirmAction,
  };
}
