import { FuzzyMatch, FuzzySuggestModal, Notice, TFile } from 'obsidian';
import { c } from 'src/components/helpers';
import { VIEW_TYPE } from 'src/constants';
import { getParentWindow } from 'src/dnd/util/getWindow';
import { t } from 'src/lang/helpers';
import { Board, Item } from 'src/model/types';
import { hasFrontmatterKey } from 'src/parsers/boardDetection';
import type { StateManager } from 'src/state/StateManager';
import { Placement, currentCard, placements } from 'src/state/cardHistory';
import type { KanbanView } from 'src/view/KanbanView';

/** A card's text without markdown syntax, on one line, for lists of cards. */
export function plainCardTitle(item: Item): string {
  return item.data.title
    .replace(/!?\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2')
    .replace(/!?\[\[([^\]]*)\]\]/g, '$1')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__|~~|==|`)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Preserve the folder so two boards with the same name stay distinguishable. */
export function boardLabel(path: string) {
  return path.replace(/\.md$/i, '');
}

interface PickerTexts {
  placeholder?: string;
  empty?: string;
}

interface OtherBoard extends PickerTexts {
  retainBoard: (file: TFile) => Promise<StateManager>;
  filter?: (board: Board, item: Item) => boolean;
  onPick: (manager: StateManager, item: Item) => Promise<void> | void;
}

function active(manager: StateManager, card: Item) {
  if (manager.loadingBoard || manager.hasError()) return;
  const live = currentCard(manager.state, card);
  const id = card.data.blockId;
  if (!live && id && placements(manager.state).filter((p) => p.item.data.blockId === id).length > 1)
    new Notice(
      t('Fix duplicate card IDs on this board before linking cards.') + ' ' + manager.file.path
    );
  if (live && manager.state.children.some((lane) => lane.children.includes(live))) return live;
}

type Choice = Placement | 'external';

class CardList extends FuzzySuggestModal<Choice> {
  constructor(
    manager: StateManager,
    private cards: Choice[],
    texts: PickerTexts,
    private choose: (choice: Choice) => void,
    private dismiss?: () => void
  ) {
    super(manager.app);
    this.setPlaceholder(texts.placeholder ?? t('Choose a card'));
    this.emptyStateText = texts.empty ?? t('No other cards on this board');
  }

  getItems() {
    return this.cards;
  }

  getItemText(p: Choice) {
    return p === 'external' ? t('Choose another board') : plainCardTitle(p.item);
  }

  renderSuggestion(match: FuzzyMatch<Choice>, el: HTMLElement) {
    super.renderSuggestion(match, el);
    if (match.item !== 'external' && match.item.laneTitle) {
      el.createDiv({ cls: c('card-picker-lane'), text: match.item.laneTitle });
    }
  }

  onChooseItem(p: Choice) {
    this.choose(p);
  }

  onClose() {
    super.onClose();
    // Obsidian can close before onChooseItem in the same event. Let a choice settle first.
    if (this.dismiss) queueMicrotask(this.dismiss);
  }
}

/** Local cards come first, even when another board is available. */
export class CardPickerModal extends CardList {
  constructor(
    manager: StateManager,
    source: Item,
    cards: Placement[],
    onPick: (item: Item) => void,
    texts: PickerTexts = {},
    external?: OtherBoard
  ) {
    super(manager, external ? [...cards, 'external'] : cards, texts, (choice) => {
      if (!active(manager, source)) return;
      if (choice === 'external') {
        if (external) new BoardPicker(manager, source, external).open();
      } else if (active(manager, choice.item)) onPick(choice.item);
    });
  }
}

class BoardPicker extends FuzzySuggestModal<TFile> {
  constructor(
    private manager: StateManager,
    private source: Item,
    private options: OtherBoard
  ) {
    super(manager.app);
    this.setPlaceholder(t('Choose a board'));
    this.emptyStateText = t('No other boards');
  }

  getItems() {
    return this.app.vault
      .getMarkdownFiles()
      .filter((file) => file !== this.manager.file && hasFrontmatterKey(this.app, file))
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  getItemText(file: TFile) {
    return boardLabel(file.path);
  }

  onChooseItem(file: TFile) {
    void this.pickCard(file).catch(() => new Notice(t('Could not open this board')));
  }

  private async pickCard(file: TFile) {
    if (!active(this.manager, this.source) || this.app.vault.getFileByPath(file.path) !== file)
      return;
    const { filter, onPick, placeholder, empty } = this.options;
    const target = await this.options.retainBoard(file);
    try {
      if (target.hasError() || target.loadingBoard) {
        new Notice(t('Could not open this board'));
        return;
      }
      const cards = placements(target.state).filter(
        (p) => p.laneIndex >= 0 && (!filter || filter(target.state, p.item))
      );
      const picked = await new Promise<Item | undefined>((resolve) => {
        new CardList(
          target,
          cards,
          { placeholder, empty: empty ?? t('No matching cards on this board') },
          (p) => resolve(p === 'external' ? undefined : p.item),
          () => resolve(undefined)
        ).open();
      });
      const live = picked && active(target, picked);
      if (live && active(this.manager, this.source) && (!filter || filter(target.state, live))) {
        await onPick(target, live);
      }
    } finally {
      target.release();
    }
  }
}

const FLASH_MS = 1500;

/** Opening a board may rebuild its runtime IDs before its cards are mounted. */
export async function revealExternalCard(manager: StateManager, path: string, item: Item) {
  const { app } = manager;
  const file = app.vault.getFileByPath(path);
  const id = item.data.blockId;
  if (!file || !id || !hasFrontmatterKey(app, file)) {
    new Notice(t('Could not open this board'));
    return;
  }
  const leaf = app.workspace.getLeaf('tab');
  try {
    await leaf.openFile(file);
  } catch {
    new Notice(t('Could not open this board'));
    return;
  }
  if (leaf.view.getViewType() !== VIEW_TYPE) return;
  const view = leaf.view as KanbanView;
  const win = view.getWindow();
  const observer = new win.MutationObserver(findCard);
  const timeout = win.setTimeout(() => {
    observer.disconnect();
    new Notice(t('The card is not shown on the board right now'));
  }, 3000);
  function findCard() {
    const board = view.plugin.getStateManager(file)?.state;
    if (board && leaf.view === view && view.file === file) {
      const matches = placements(board).filter((p) => p.item.data.blockId === id);
      if (matches.length !== 1 || matches[0].laneIndex < 0) return;
      const live = matches[0].item;
      if (!view.contentEl.querySelector(`[data-card-id="${live.id}"]`)) return;
      revealCard(view.contentEl, live);
    } else if (leaf.view === view && view.file === file) return;
    observer.disconnect();
    win.clearTimeout(timeout);
  }
  observer.observe(view.contentEl, { childList: true, subtree: true });
  findCard();
}

/** Scrolls the board in `container` to the card and flashes it. */
export function revealCard(container: HTMLElement, item: Item) {
  const el = container.querySelector<HTMLElement>(`[data-card-id="${item.id}"]`);
  if (!el) {
    new Notice(t('The card is not shown on the board right now'));
    return;
  }

  el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
  el.removeClass(c('item-flash'));
  // Restart the animation when the same card is revealed twice in a row.
  void el.offsetWidth;
  el.addClass(c('item-flash'));
  getParentWindow(el).setTimeout(() => el.removeClass(c('item-flash')), FLASH_MS);
}
