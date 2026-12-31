import { EditorView } from '@codemirror/view';
import { Notice } from 'obsidian';
import { memo } from 'preact/compat';
import { Dispatch, StateUpdater, useCallback, useContext, useMemo, useRef } from 'preact/hooks';
import { MarkdownEditor, allowNewLine } from 'src/components/Editor/MarkdownEditor';
import {
  MarkdownClonedPreviewRenderer,
  MarkdownRenderer,
} from 'src/components/MarkdownRenderer/MarkdownRenderer';
import { KanbanContext, SearchContext } from 'src/components/context';
import { c, useGetTagColorFn } from 'src/components/helpers';
import { useNestedEntityPath } from 'src/dnd/components/Droppable';
import { Path } from 'src/dnd/types';
import { getTaskStatusDone, toggleTaskString } from 'src/integrations/tasks';
import { t } from 'src/lang/helpers';
import { EditState, EditingState, Item, isEditing } from 'src/model/types';
import { sizeTag as sizeTagText } from 'src/parsers/cardSize';
import { StateManager } from 'src/state/StateManager';

import { RelativeDate } from './DateAndTime';
import { InlineMetadata } from './InlineMetadata';
import {
  constructDatePicker,
  constructMenuDatePickerOnChange,
  constructMenuTimePickerOnChange,
  constructTimePicker,
} from './pickers';

export function useDatePickers(item: Item, explicitPath?: Path) {
  const { stateManager, boardModifiers } = useContext(KanbanContext);
  const nestedPath = useNestedEntityPath();
  const path = explicitPath || nestedPath;

  return useMemo(() => {
    const onEditDate = (e: MouseEvent) => {
      constructDatePicker(
        e.view,
        stateManager,
        { x: e.clientX, y: e.clientY },
        constructMenuDatePickerOnChange({
          stateManager,
          boardModifiers,
          item,
          hasDate: true,
          path,
        }),
        item.data.metadata.date?.toDate()
      );
    };

    const onEditTime = (e: MouseEvent) => {
      constructTimePicker(
        e.view, // Preact uses real events, so this is safe
        stateManager,
        { x: e.clientX, y: e.clientY },
        constructMenuTimePickerOnChange({
          stateManager,
          boardModifiers,
          item,
          hasTime: true,
          path,
        }),
        item.data.metadata.time
      );
    };

    return {
      onEditDate,
      onEditTime,
    };
  }, [boardModifiers, path, item, stateManager]);
}

export interface ItemContentProps {
  item: Item;
  setEditState: Dispatch<StateUpdater<EditState>>;
  searchQuery?: string;
  showMetadata?: boolean;
  editState: EditState;
  isStatic: boolean;
}

function checkCheckbox(stateManager: StateManager, title: string, checkboxIndex: number) {
  let count = 0;

  const lines = title.split(/\n\r?/g);
  const results: string[] = [];

  lines.forEach((line) => {
    if (count > checkboxIndex) {
      results.push(line);
      return;
    }

    const match = line.match(/^(\s*>)*(\s*[-+*]\s+?\[)([^\]])(\]\s+)/);

    if (match) {
      if (count === checkboxIndex) {
        const updates = toggleTaskString(stateManager.app, line, stateManager.file);
        if (updates) {
          results.push(updates);
        } else {
          const check = match[3] === ' ' ? getTaskStatusDone(stateManager.app) : ' ';
          const m1 = match[1] ?? '';
          const m2 = match[2] ?? '';
          const m4 = match[4] ?? '';
          results.push(m1 + m2 + check + m4 + line.slice(match[0].length));
        }
      } else {
        results.push(line);
      }
      count++;
      return;
    }

    results.push(line);
  });

  return results.join('\n');
}

export function Tags({
  tags,
  searchQuery,
  alwaysShow,
  sizeTag,
}: {
  tags?: string[];
  searchQuery?: string;
  alwaysShow?: boolean;
  /** The card's size tag, lower case, left out of the list. */
  sizeTag?: string;
}) {
  const { stateManager } = useContext(KanbanContext);
  const getTagColor = useGetTagColorFn(stateManager);
  const search = useContext(SearchContext);
  const shouldShow = stateManager.useSetting('move-tags') || alwaysShow;
  // The card's size has its own chip in the footer; later size tags are ordinary tags.
  const sizeIndex = sizeTag ? tags.findIndex((tag) => tag.toLowerCase() === sizeTag) : -1;
  const shown = sizeIndex < 0 ? tags : tags.filter((_, i) => i !== sizeIndex);

  if (!shown.length || !shouldShow) return null;

  return (
    <div className={c('item-tags')}>
      {shown.map((tag, i) => {
        const tagColor = getTagColor(tag);

        return (
          <a
            href={tag}
            onClick={(e) => {
              e.preventDefault();

              const tagAction = stateManager.getSetting('tag-action');
              if (search && tagAction === 'kanban') {
                search.search(tag, true);
                return;
              }

              stateManager.app.internalPlugins
                .getPluginById('global-search')
                .instance.openGlobalSearch(`tag:${tag}`);
            }}
            key={i}
            className={`tag ${c('item-tag')} ${
              searchQuery && tag.toLocaleLowerCase().contains(searchQuery) ? 'is-search-match' : ''
            }`}
            style={
              tagColor && {
                '--tag-color': tagColor.color,
                '--tag-background': tagColor.backgroundColor,
              }
            }
          >
            <span>{tag[0]}</span>
            {tag.slice(1)}
          </a>
        );
      })}
    </div>
  );
}

function CardEditor({
  item,
  editState,
  setEditState,
}: Pick<ItemContentProps, 'item' | 'editState' | 'setEditState'>) {
  const { stateManager, boardModifiers } = useContext(KanbanContext);
  const path = useNestedEntityPath();
  // CodeMirror keeps its initial key handlers. Follow moves but never rebase a draft.
  const original = useRef(item).current;
  const latest = useRef({ boardModifiers, path });
  latest.current = { boardModifiers, path };

  const submit = (cm: EditorView) => {
    const text = cm.state.doc.toString();
    const { boardModifiers, path } = latest.current;
    if (
      text !== original.data.titleRaw &&
      boardModifiers.editItemText(path, original, text.trim()) === 'conflict'
    ) {
      new Notice(t('This card was changed elsewhere. Your changes were not saved.'));
      cm.focus();
      return;
    }
    setEditState(EditingState.complete);
  };

  return (
    <div className={c('item-input-wrapper')}>
      <MarkdownEditor
        editState={editState}
        className={c('item-input')}
        onEnter={(cm, mod, shift) => {
          if (allowNewLine(stateManager, mod, shift)) return false;
          submit(cm);
          return true;
        }}
        onEscape={() => setEditState(EditingState.cancel)}
        onSubmit={submit}
        value={original.data.titleRaw}
      />
    </div>
  );
}

export const ItemContent = memo(function ItemContent({
  item,
  editState,
  setEditState,
  searchQuery,
  showMetadata = true,
  isStatic,
}: ItemContentProps) {
  const { stateManager, boardModifiers } = useContext(KanbanContext);
  const datePosition = stateManager.useSetting('date-position');
  const sizeWord = stateManager.useSetting('size-tag');
  const size = item.data.metadata.size;
  const sizeTag = size ? sizeTagText(size, sizeWord).toLowerCase() : undefined;
  const path = useNestedEntityPath();
  const { onEditDate, onEditTime } = useDatePickers(item);

  const onWrapperClick = useCallback(
    (e: MouseEvent) => {
      if (e.targetNode.instanceOf(HTMLElement)) {
        // A tag date shown as written is a real tag rendered by Obsidian inside the date wrapper.
        // closest(): during a search the click lands on the <mark> inside the tag.
        if (e.targetNode.closest(`.${c('date-tag')} a.tag`)) {
          e.preventDefault();
          onEditDate(e);
        } else if (e.targetNode.hasClass(c('item-metadata-date'))) {
          onEditDate(e);
        } else if (e.targetNode.hasClass(c('item-metadata-time'))) {
          onEditTime(e);
        }
      }
    },
    [onEditDate, onEditTime]
  );

  const onCheckboxContainerClick = useCallback(
    (e: PointerEvent) => {
      const target = e.target as HTMLElement;

      if (target.hasClass('task-list-item-checkbox')) {
        if (target.dataset.src) {
          return;
        }

        const checkboxIndex = parseInt(target.dataset.checkboxIndex, 10);
        boardModifiers.editItemText(path, item, (live) =>
          checkCheckbox(stateManager, live.data.titleRaw, checkboxIndex)
        );
      }
    },
    [path, boardModifiers, stateManager, item]
  );

  if (!isStatic && isEditing(editState)) {
    return <CardEditor item={item} editState={editState} setEditState={setEditState} />;
  }

  return (
    <div onClick={onWrapperClick} className={c('item-title')}>
      {isStatic ? (
        <MarkdownClonedPreviewRenderer
          entityId={item.id}
          className={c('item-markdown')}
          markdownString={item.data.title}
          searchQuery={searchQuery}
          onPointerUp={onCheckboxContainerClick}
        />
      ) : (
        <MarkdownRenderer
          entityId={item.id}
          className={c('item-markdown')}
          markdownString={item.data.title}
          searchQuery={searchQuery}
          onPointerUp={onCheckboxContainerClick}
        />
      )}
      {showMetadata && (
        <div className={c('item-metadata')}>
          {/* In the footer the date chip carries the relative date. */}
          {datePosition === 'body' && <RelativeDate item={item} stateManager={stateManager} />}
          <InlineMetadata item={item} stateManager={stateManager} />
          <Tags tags={item.data.metadata.tags} searchQuery={searchQuery} sizeTag={sizeTag} />
        </div>
      )}
    </div>
  );
});
