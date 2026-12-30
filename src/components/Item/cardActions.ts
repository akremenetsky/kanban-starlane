import { Menu, TFolder } from 'obsidian';
import { Path } from 'src/dnd/types';
import { applyTemplate } from 'src/integrations/templates';
import { t } from 'src/lang/helpers';
import { CARD_SIZES, CardSize, Item } from 'src/model/types';
import { setCardSize } from 'src/parsers/cardSize';
import { StateManager } from 'src/state/StateManager';
import { BoardModifiers } from 'src/state/boardModifiers';
import { linkCardTitleToNote, noteNameFromCardTitle } from 'src/state/noteFromCard';

import { matchesCardText } from '../../../packages/core/src/editing';

/** Adds one item per lane of the card's board; picking one moves the card there. */
export function addMoveToLaneItems(
  menu: Menu,
  stateManager: StateManager,
  modifiers: BoardModifiers,
  card: Item,
  path: Path
) {
  const lanes = stateManager.state.children;
  if (lanes.length <= 1) return;
  lanes.forEach((lane, i) =>
    menu.addItem((item) =>
      item
        .setIcon('lucide-square-kanban')
        .setChecked(path[0] === i)
        .setTitle(lane.data.title)
        .onClick(() => modifiers.moveItemToLane(card, path, lane, 'top'))
    )
  );
}

/** Creates a note named after the card, opens it beside the board and links the card to it. */
export async function createNoteFromCard(
  stateManager: StateManager,
  boardModifiers: BoardModifiers,
  item: Item,
  path: Path
) {
  if (
    stateManager.loadingBoard ||
    stateManager.hasError() ||
    !matchesCardText(stateManager.state.children[path[0]]?.children[path[1]], item)
  )
    return;
  const { app } = stateManager;
  const triggers = {
    dateTrigger: stateManager.getSetting('date-trigger'),
    timeTrigger: stateManager.getSetting('time-trigger'),
  };
  const sanitizedTitle = noteNameFromCardTitle(item.data.titleRaw, triggers);

  const newNoteFolder = stateManager.getSetting('new-note-folder');
  const newNoteTemplatePath = stateManager.getSetting('new-note-template');

  const configuredFolder = newNoteFolder ? app.vault.getAbstractFileByPath(newNoteFolder) : null;
  const targetFolder =
    configuredFolder instanceof TFolder
      ? configuredFolder
      : app.fileManager.getNewFileParent(stateManager.file.path);

  const newFile = await app.fileManager.createNewMarkdownFile(targetFolder, sanitizedTitle);
  const newLeaf = app.workspace.getLeaf('split');
  await newLeaf.openFile(newFile);
  app.workspace.setActiveLeaf(newLeaf, { focus: true });

  await applyTemplate(stateManager, newNoteTemplatePath);

  const newTitleRaw = linkCardTitleToNote(
    item.data.titleRaw,
    app.fileManager.generateMarkdownLink(newFile, stateManager.file.path),
    triggers
  );

  boardModifiers.editItemText(path, item, newTitleRaw);
}

/** Sets the card's size, or removes it for null, by rewriting its size tag. */
export function setItemSize(
  stateManager: StateManager,
  boardModifiers: BoardModifiers,
  item: Item,
  path: Path,
  size: CardSize | null
) {
  const titleRaw = setCardSize(item.data.titleRaw, size, stateManager.getSetting('size-tag'));
  boardModifiers.editItemText(path, item, titleRaw);
}

/** Adds one item per size, and one to remove the size; the card's size is checked. */
export function addSizeItems(
  menu: Menu,
  stateManager: StateManager,
  boardModifiers: BoardModifiers,
  item: Item,
  path: Path
) {
  const current = item.data.metadata.size;
  for (const size of CARD_SIZES) {
    menu.addItem((i) =>
      i
        .setTitle(size)
        .setChecked(current === size)
        .onClick(() => setItemSize(stateManager, boardModifiers, item, path, size))
    );
  }
  if (current) {
    menu.addItem((i) =>
      i
        .setIcon('lucide-x')
        .setTitle(t('Remove size'))
        .onClick(() => setItemSize(stateManager, boardModifiers, item, path, null))
    );
  }
}
