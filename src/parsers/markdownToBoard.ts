import update from 'immutability-helper';
import { Content, List, PhrasingContent, Root } from 'mdast';
import { ListItem } from 'mdast-util-from-markdown/lib';
import { toString } from 'mdast-util-to-string';
import { getInlineFieldSources } from 'src/integrations/inlineFields';
import { taskDoneMarks } from 'src/integrations/tasks';
import { shouldUseTabs } from 'src/integrations/vaultConfig';
import {
  Board,
  BoardData,
  BoardTemplate,
  Item,
  ItemData,
  ItemTemplate,
  Lane,
  LaneTemplate,
} from 'src/model/types';
import { KanbanSettings } from 'src/settings/types';
import { generateInstanceId } from 'src/shared/ids';
import { defaultSort } from 'src/shared/util';
import { StateManager } from 'src/state/StateManager';
import { visit } from 'unist-util-visit';

import { parseSizeTag } from './cardSize';
import { isEpicsBlockStart } from './epics';
import {
  ContentBoundary,
  getNextOfType,
  getNodeContentBoundary,
  getPrevSibling,
  getStringFromBoundary,
} from './helpers/ast';
import { InlineField, extractInlineFields, taskFields } from './helpers/inlineMetadata';
import {
  addBlockId,
  dedentNewLines,
  executeDeletion,
  indentNewLines,
  markRangeForDeletion,
  parseLaneTitle,
  removeBlockId,
  replaceBrs,
} from './helpers/strings';
import { isHistoryBlockStart } from './history';
import { hydrateItem, preprocessTitle } from './hydrate';
import { isArchiveHeadingText, isCompleteMarkerText, isSettingsBlockStart } from './markers';
import { parseFragment } from './parseMarkdown';
import { isRelationsBlockStart } from './relations';
import { parseTagDate } from './tagDate';

interface TaskItem extends ListItem {
  checkChar?: string;
}

/** The text a node contributes to search: its value, or an image's alt text. */
function nodeText(node: object): string {
  if ('value' in node && typeof node.value === 'string' && node.value) return node.value;
  if ('alt' in node && typeof node.alt === 'string') return node.alt;
  return '';
}

function startsWithCodeFence(node: object | undefined): boolean {
  return (
    !!node && 'value' in node && typeof node.value === 'string' && node.value.startsWith('```')
  );
}

export function listItemToItemData(stateManager: StateManager, md: string, item: TaskItem) {
  const moveTags = stateManager.getSetting('move-tags');
  const moveDates = stateManager.getSetting('date-position') === 'footer';
  const tagDates = stateManager.getSetting('date-syntax') === 'tag';
  const sizeWord = stateManager.getSetting('show-card-size')
    ? stateManager.getSetting('size-tag')
    : null;

  const startNode = item.children.first();
  const endNode = item.children.last();

  const start =
    startNode.type === 'paragraph'
      ? getNodeContentBoundary(startNode).start
      : startNode.position.start.offset;
  const end =
    endNode.type === 'paragraph'
      ? getNodeContentBoundary(endNode).end
      : endNode.position.end.offset;
  const itemBoundary: ContentBoundary = { start, end };

  let itemContent = getStringFromBoundary(md, itemBoundary);
  // `%% … %%` comments: a size tag there is not the card's size (writing a size cannot reach it).
  const comments = [...itemContent.matchAll(/%%[\s\S]*?%%/g)].map((m) => ({
    start: itemBoundary.start + m.index,
    end: itemBoundary.start + m.index + m[0].length,
  }));
  const inComment = (offset: number) => comments.some((r) => offset >= r.start && offset < r.end);

  // Handle empty task
  if (itemContent === '[' + (item.checked ? item.checkChar : ' ') + ']') {
    itemContent = '';
  }

  let title = itemContent;
  let titleSearch = '';

  visit(
    item,
    ['text', 'wikilink', 'embedWikilink', 'image', 'inlineCode', 'code', 'hashtag'],
    (node, i, parent) => {
      if (node.type === 'hashtag') {
        if (!startsWithCodeFence(parent.children.first())) {
          titleSearch += ' #' + node.value;
        }
      } else {
        titleSearch += nodeText(node);
      }
    }
  );

  const itemData: ItemData = {
    titleRaw: removeBlockId(dedentNewLines(replaceBrs(itemContent))),
    blockId: undefined,
    title: '',
    titleSearch,
    titleSearchRaw: titleSearch,
    metadata: {
      dateStr: undefined,
      date: undefined,
      time: undefined,
      timeStr: undefined,
      tags: [],
      fileAccessor: undefined,
      file: undefined,
      fileMetadata: undefined,
      fileMetadataOrder: undefined,
    },
    checked: item.checked,
    checkChar: item.checked ? item.checkChar || ' ' : ' ',
  };

  visit(
    item,
    (node) => {
      return node.type !== 'paragraph';
    },
    (node, i, parent) => {
      const genericNode = node as PhrasingContent;

      if (genericNode.type === 'blockid') {
        itemData.blockId = genericNode.value;

        // The id is written at the end of the first line, so in a multi-line card it sits
        // inside the item boundary and would be rendered as text.
        if (node.position.end.offset <= itemBoundary.end) {
          title = markRangeForDeletion(title, {
            start: node.position.start.offset - itemBoundary.start,
            end: node.position.end.offset - itemBoundary.start,
          });
        }
        return true;
      }

      const tag = genericNode.type === 'hashtag' ? '#' + genericNode.value : null;
      const tagDate =
        tag &&
        tagDates &&
        !itemData.metadata.dateStr &&
        !startsWithCodeFence(parent.children.first())
          ? parseTagDate(tag)
          : null;

      if (tagDate) {
        // The first tag date is the card's date (the one menus and pickers edit); hydrateItem
        // parses both strings with the tag format.
        itemData.metadata.dateStr = tag;
        if (tagDate.hasTime) itemData.metadata.timeStr = tag;

        if (moveDates) {
          title = markRangeForDeletion(title, {
            start: node.position.start.offset - itemBoundary.start,
            end: node.position.end.offset - itemBoundary.start,
          });
        }
        return true;
      }

      if (genericNode.type === 'hashtag' && !startsWithCodeFence(parent.children.first())) {
        if (!itemData.metadata.tags) {
          itemData.metadata.tags = [];
        }

        itemData.metadata.tags.push('#' + genericNode.value);

        // The first size tag is the card's size, shown as a footer chip instead of in the text.
        // It stays among the tags, so the tag filter and search find it.
        const size =
          sizeWord && !itemData.metadata.size && !inComment(node.position.start.offset)
            ? parseSizeTag('#' + genericNode.value, sizeWord)
            : null;
        if (size) itemData.metadata.size = size;

        if (moveTags || size) {
          title = markRangeForDeletion(title, {
            start: node.position.start.offset - itemBoundary.start,
            end: node.position.end.offset - itemBoundary.start,
          });
        }
        return true;
      }

      if (genericNode.type === 'date' || genericNode.type === 'dateLink') {
        itemData.metadata.dateStr = genericNode.date;

        if (moveDates) {
          title = markRangeForDeletion(title, {
            start: node.position.start.offset - itemBoundary.start,
            end: node.position.end.offset - itemBoundary.start,
          });
        }
        return true;
      }

      if (genericNode.type === 'time') {
        itemData.metadata.timeStr = genericNode.time;
        if (moveDates) {
          title = markRangeForDeletion(title, {
            start: node.position.start.offset - itemBoundary.start,
            end: node.position.end.offset - itemBoundary.start,
          });
        }
        return true;
      }

      if (genericNode.type === 'embedWikilink') {
        itemData.metadata.fileAccessor = genericNode.fileAccessor;
        return true;
      }

      if (genericNode.type === 'wikilink') {
        itemData.metadata.fileAccessor = genericNode.fileAccessor;
        itemData.metadata.fileMetadata = genericNode.fileMetadata;
        itemData.metadata.fileMetadataOrder = genericNode.fileMetadataOrder;
        return true;
      }

      if (genericNode.type === 'link' && genericNode.fileAccessor) {
        itemData.metadata.fileAccessor = genericNode.fileAccessor;
        itemData.metadata.fileMetadata = genericNode.fileMetadata;
        itemData.metadata.fileMetadataOrder = genericNode.fileMetadataOrder;
        return true;
      }

      if (genericNode.type === 'embedLink') {
        itemData.metadata.fileAccessor = genericNode.fileAccessor;
        return true;
      }
    }
  );

  itemData.title = preprocessTitle(stateManager, dedentNewLines(executeDeletion(title)));

  const firstLineEnd = itemData.title.indexOf('\n');
  const inlineFields = extractInlineFields(
    itemData.title,
    getInlineFieldSources(stateManager.app),
    true
  );

  if (inlineFields?.length) {
    const inlineMetadata = (itemData.metadata.inlineMetadata = inlineFields.reduce<InlineField[]>(
      (acc, curr) => {
        if (!taskFields.has(curr.key)) acc.push(curr);
        else if (firstLineEnd <= 0 || curr.end < firstLineEnd) acc.push(curr);

        return acc;
      },
      []
    ));

    const moveTaskData = stateManager.getSetting('move-task-metadata');
    const moveMetadata = stateManager.getSetting('inline-metadata-position') !== 'body';

    if (moveTaskData || moveMetadata) {
      let title = itemData.title;
      for (const item of [...inlineMetadata].reverse()) {
        const isTask = taskFields.has(item.key);

        if (isTask && !moveTaskData) continue;
        if (!isTask && !moveMetadata) continue;

        title = title.slice(0, item.start) + title.slice(item.end);
      }

      itemData.title = title;
    }
  }

  itemData.metadata.tags?.sort(defaultSort);

  return itemData;
}

/** Source of a block node from the start of its line, so leading indentation is kept. */
function getNodeText(md: string, node: Content) {
  const lineStart = md.lastIndexOf('\n', node.position.start.offset - 1) + 1;
  return md.slice(lineStart, node.position.end.offset).trimEnd();
}

function isArchiveLane(child: Content, children: Content[], currentIndex: number) {
  if (
    child.type !== 'heading' ||
    !isArchiveHeadingText(toString(child, { includeImageAlt: false }))
  ) {
    return false;
  }

  const prev = getPrevSibling(children, currentIndex);

  return prev && prev.type === 'thematicBreak';
}

export function astToUnhydratedBoard(
  stateManager: StateManager,
  settings: KanbanSettings,
  frontmatter: Record<string, unknown>,
  root: Root,
  md: string
): Board {
  const lanes: Lane[] = [];
  const archive: Item[] = [];
  root.children.forEach((child, index) => {
    if (child.type === 'heading') {
      const isArchive = isArchiveLane(child, root.children, index);
      const headingBoundary = getNodeContentBoundary(child);
      const title = getStringFromBoundary(md, headingBoundary);

      let shouldMarkItemsComplete = false;
      const descriptionParts: string[] = [];
      let descriptionEnded = false;

      const list = getNextOfType(root.children, index, 'list', (child) => {
        if (child.type === 'heading') return false;

        if (child.type === 'paragraph') {
          const childStr = toString(child);

          if (
            isSettingsBlockStart(childStr) ||
            isHistoryBlockStart(childStr) ||
            isRelationsBlockStart(childStr) ||
            isEpicsBlockStart(childStr)
          ) {
            return false;
          }

          if (isCompleteMarkerText(childStr)) {
            shouldMarkItemsComplete = true;
            return true;
          }
        }

        // The break before the archive heading ends what belongs to this lane.
        if (child.type === 'thematicBreak') descriptionEnded = true;
        if (!descriptionEnded) descriptionParts.push(getNodeText(md, child));

        return true;
      });
      const description = descriptionParts.join('\n\n') || undefined;

      if (isArchive && list) {
        archive.push(
          ...(list as List).children.map((listItem) => {
            return {
              ...ItemTemplate,
              id: generateInstanceId(),
              data: listItemToItemData(stateManager, md, listItem),
            };
          })
        );

        return;
      }

      if (!list) {
        lanes.push({
          ...LaneTemplate,
          children: [],
          id: generateInstanceId(),
          data: {
            ...parseLaneTitle(title),
            description,
            shouldMarkItemsComplete,
          },
        });
      } else {
        lanes.push({
          ...LaneTemplate,
          children: (list as List).children.map((listItem) => {
            const data = listItemToItemData(stateManager, md, listItem);
            return {
              ...ItemTemplate,
              id: generateInstanceId(),
              data,
            };
          }),
          id: generateInstanceId(),
          data: {
            ...parseLaneTitle(title),
            description,
            shouldMarkItemsComplete,
          },
        });
      }
    }
  });

  return {
    ...BoardTemplate,
    id: stateManager.file.path,
    children: lanes,
    data: {
      settings,
      doneMarks: taskDoneMarks(stateManager.app),
      // YAML values are kept as they are; the board only writes them back.
      frontmatter: frontmatter as BoardData['frontmatter'],
      archive,
      isSearching: false,
      errors: [],
    },
  };
}

export function updateItemContent(stateManager: StateManager, oldItem: Item, newContent: string) {
  const md = `- [${oldItem.data.checkChar}] ${addBlockId(
    indentNewLines(newContent, shouldUseTabs(stateManager.app)),
    oldItem
  )}`;

  const ast = parseFragment(stateManager, md);
  const itemData = listItemToItemData(stateManager, md, (ast.children[0] as List).children[0]);
  const newItem = update(oldItem, {
    data: {
      $set: itemData,
    },
  });

  try {
    hydrateItem(stateManager, newItem);
  } catch (e) {
    console.error(e);
  }

  return newItem;
}

export function newItem(
  stateManager: StateManager,
  newContent: string,
  checkChar: string,
  forceEdit?: boolean
) {
  const md = `- [${checkChar}] ${indentNewLines(newContent, shouldUseTabs(stateManager.app))}`;
  const ast = parseFragment(stateManager, md);
  const itemData = listItemToItemData(stateManager, md, (ast.children[0] as List).children[0]);

  itemData.forceEditMode = !!forceEdit;

  const newItem: Item = {
    ...ItemTemplate,
    id: generateInstanceId(),
    data: itemData,
  };

  try {
    hydrateItem(stateManager, newItem);
  } catch (e) {
    console.error(e);
  }

  return newItem;
}

export function reparseBoard(stateManager: StateManager, board: Board) {
  try {
    return update(board, {
      children: {
        $set: board.children.map((lane) => {
          return update(lane, {
            children: {
              $set: lane.children.map((item) => {
                return updateItemContent(stateManager, item, item.data.titleRaw);
              }),
            },
          });
        }),
      },
    });
  } catch (e) {
    stateManager.setError(e);
    throw e;
  }
}
