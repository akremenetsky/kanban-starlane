/**
 * Sending a card of a lane that shows linked lanes to one of those lanes' boards (card menu).
 * The card leaves this board's file and lands in the other board's lane; the combined lane
 * then shows it as a linked card.
 */
import update from 'immutability-helper';
import { Notice } from 'obsidian';
import { Nestable, Path } from 'src/dnd/types';
import { t } from 'src/lang/helpers';
import { Board, DataTypes, Item, Lane } from 'src/model/types';

import { insertPreparedCards } from '../../packages/core/src/creation';
import { deleteEntry } from '../../packages/core/src/deletion';
import { removeOwnSlot, resolveLaneSources } from '../../packages/core/src/linkedLanes';
import { linkedMenuLane, selectedMoveCard } from '../../packages/core/src/movement';
import { hasSharedCardHistory } from '../../packages/core/src/transferHistory';
import { StateManager } from './StateManager';
import { placements, prepareCardTransfer, reservedBlockIds } from './cardHistory';
import { maybeCompleteForMove } from './completion';
import { crossView } from './crossBoardIndex';
import { GetBoard, linkedBoards, readLinkedLanes } from './linkedLanes';

export interface LinkedMoveTarget {
  file: string;
  lane: string;
  laneIndex: number;
  laneId: string;
}

/** The lanes an own card of lane `laneIndex` can be sent to: the lanes it is linked with. */
export function linkedMoveTargets(
  board: Board,
  laneIndex: number,
  getBoard: GetBoard
): LinkedMoveTarget[] {
  const title = board.children[laneIndex]?.data.title;
  if (title === undefined) return [];

  const linked = readLinkedLanes(board.data.settings)[title];
  const boards = linkedBoards(board, getBoard, [laneIndex]);
  return resolveLaneSources(linked, boards).map(({ file, laneIndex: target }) => {
    const lane = boards.get(file).children[target];
    return { file, lane: lane.data.title, laneIndex: target, laneId: lane.id };
  });
}

/**
 * How a target is named in the card menu: the board, plus its lane when that is not obvious
 * (the lane is named differently from the card's own, or the board has several targets).
 */
export function linkedMoveLabel(
  target: LinkedMoveTarget,
  targets: LinkedMoveTarget[],
  laneTitle: string | undefined,
  boardName: string
): string {
  const sameBoard = targets.filter((other) => other.file === target.file).length;
  return sameBoard > 1 || target.lane !== laneTitle ? `${boardName} / ${target.lane}` : boardName;
}

/**
 * Forget the stored slot of the own card at `ownPath`, so the cards after it keep their
 * places in the combined lane (own cards take `self` slots by count).
 */
export function dropOwnSlot(board: Board, ownPath: Path): Board {
  const [laneIndex, ownIndex] = ownPath;
  const title = board.children[laneIndex]?.data.title;
  const linked = readLinkedLanes(board.data.settings);
  if (title === undefined) return board;
  const next = removeOwnSlot(linked, title, ownIndex);
  return next === linked
    ? board
    : update(board, { data: { settings: { 'linked-lanes': { $set: next } } } });
}

// Match the IDs after allocation, before the journal records either revision.
function transferLinks(
  before: Board,
  previous: Board,
  inserted: Board,
  sent: Item[],
  ids: Map<string, string>
): Board | undefined {
  const links = crossView(before);
  const target = crossView(previous);
  const originals = new Map<string, string | null>();
  for (const { item } of placements(before)) {
    const id = item.data.blockId;
    if (id) originals.set(id, originals.has(id) ? null : item.id);
  }
  const arrived = new Map(
    inserted.children.flatMap((lane) => lane.children.map((i) => [i.id, i.data.blockId] as const))
  );
  const reserved =
    links?.reserved.size || target?.reserved.size ? reservedBlockIds(previous) : undefined;
  let epics = inserted.data.epics;
  for (const item of sent) {
    const old = item.data.blockId;
    const next = arrived.get(item.id);
    if (next && reserved) {
      if (reserved.has(next)) return;
      reserved.add(next);
    }
    const unique = old && originals.get(old) === item.id;
    if (unique && next) ids.set(old, next);
    if (!links?.reserved.has(old)) continue;
    if (!unique || !next) return;
    if (!links.owners.has(old)) continue;

    // The remote members follow the card. Local claims stay scoped to the old board.
    if (
      before.data.epicsRaw !== undefined ||
      inserted.data.epicsRaw !== undefined ||
      !Object.prototype.hasOwnProperty.call(before.data.epics ?? {}, old)
    )
      return;
    epics = { ...epics, [next]: { ...before.data.epics[old], cards: [] } };
  }
  return epics === inserted.data.epics
    ? inserted
    : { ...inserted, data: { ...inserted.data, epics } };
}

const pendingTransfers = new WeakSet<Nestable>();

/** Commit the destination first, then remove only from the original source snapshot. */
export async function transferBetweenBoards(
  source: StateManager,
  destination: StateManager,
  entity: Nestable,
  insert: (board: Board) => Board,
  remove: (board: Board) => Board,
  linkedSlot = false,
  onApplied?: (manager: StateManager) => void
): Promise<boolean> {
  if (
    !entity ||
    source === destination ||
    source.loadingBoard ||
    destination.loadingBoard ||
    source.hasError() ||
    destination.hasError() ||
    pendingTransfers.has(entity)
  )
    return false;
  const before = source.state;
  const sent = entity.type === DataTypes.Lane ? (entity as Lane).children : [entity as Item];
  if (hasSharedCardHistory(before, sent)) {
    new Notice(
      t('Cannot move cards with shared history. Fix duplicate block IDs on the source board first.')
    );
    return false;
  }
  const previous = destination.state;
  // A new Markdown revision arrives before its prerender replaces manager.state.
  const current = (target: Board) =>
    source.state === before &&
    destination.state === target &&
    !source.loadingBoard &&
    !destination.loadingBoard &&
    !source.hasError() &&
    !destination.hasError();
  let ticket: string | undefined;
  const interrupted = () => {
    new Notice(
      ticket
        ? t('Run Recover interrupted transfer to check unfinished board moves.')
        : t('Transfer interrupted. Check both boards before retrying.')
    );
    return false;
  };
  pendingTransfers.add(entity);
  const resumeSource = source.deferMetadataRefresh();
  const resumeDestination = destination.deferMetadataRefresh();
  const journal = source.transferJournal;
  try {
    let inserted = destination.prepareEdit(insert(previous));
    const arrived = inserted.children.some((lane) =>
      entity.type === DataTypes.Lane
        ? lane.id === entity.id
        : lane.children.some((card) => card.id === entity.id)
    );
    if (!arrived || inserted === previous) return interrupted();
    const ids = new Map<string, string>();
    if (
      source.onTransfer ||
      crossView(before)?.reserved.size ||
      crossView(previous)?.reserved.size
    ) {
      inserted = transferLinks(before, previous, inserted, sent, ids);
      if (!inserted) {
        new Notice(
          t(
            'Cannot move cards. Check card IDs and epic data on both boards to preserve cross-board links.'
          )
        );
        return false;
      }
    }
    const remaining = source.prepareEdit(remove(before));
    if (remaining === before || !current(previous)) return interrupted();
    if (journal) {
      ticket = await journal.begin(
        source,
        destination,
        entity,
        remaining,
        inserted,
        ids,
        linkedSlot
      );
      if (!current(previous)) {
        await journal.clear(ticket);
        journal.release(ticket);
        ticket = undefined;
        return interrupted();
      }
    }
    destination.setState(inserted, true, true);
    if (destination.state === inserted) onApplied?.(destination);
    if (!(await destination.confirmSaved()) || !current(inserted)) return interrupted();
    source.setState(remaining, true, true);
    if (source.state === remaining) onApplied?.(source);
    if (source.state === before || !(await source.confirmSaved())) return interrupted();
    if (ids.size) await source.onTransfer?.(destination.file.path, ids);
    if (ticket) await journal.clear(ticket);
    return true;
  } catch {
    return interrupted();
  } finally {
    if (ticket) journal.release(ticket);
    pendingTransfers.delete(entity);
    resumeSource();
    resumeDestination();
  }
}

/**
 * Send the own card at `ownPath` of `source` to the lane `target` of `destination`. The other
 * board must persist its copy before the source is removed. The two writes
 * are not atomic. Completion rules and history follow a drag to another board.
 */
export async function sendCardToLinkedBoard(
  source: StateManager,
  destination: StateManager,
  ownPath: Path,
  target: LinkedMoveTarget,
  expected: Item
): Promise<boolean> {
  if (
    source.loadingBoard ||
    destination.loadingBoard ||
    source.hasError() ||
    destination.hasError()
  )
    return false;
  const sourceBoard = source.state;
  if (!sourceBoard || !destination.state) return false;
  const item = selectedMoveCard(sourceBoard.children, ownPath, expected);
  if (!item) return false;
  const title = sourceBoard.children[ownPath[0]].data.title;
  const linked = readLinkedLanes(sourceBoard.data.settings)[title];
  const laneIndex = linkedMenuLane(
    linked?.sources,
    destination.state.children,
    destination.file.path,
    target
  );
  if (laneIndex < 0) {
    new Notice(t('Could not move the card: the list was not found in the other board'));
    return false;
  }

  const lane = destination.state.children[laneIndex];
  const append = (destination.getSetting('new-card-insertion-method') || 'append') === 'append';
  return transferBoardCard(
    source,
    destination,
    ownPath,
    [laneIndex, append ? lane.children.length : 0],
    item,
    true
  );
}

/** Share completion, transfer history and successor placement between menu and drag moves. */
export function transferBoardCard(
  source: StateManager,
  destination: StateManager,
  from: Path,
  to: Path,
  item: Item,
  linkedSlot = false
): Promise<boolean> {
  const sourceBoard = source.state;
  if (from.length !== 2 || sourceBoard.children[from[0]]?.children[from[1]] !== item)
    return Promise.resolve(false);
  let replacement: Item | undefined;
  return transferBetweenBoards(
    source,
    destination,
    item,
    (board) => {
      const completed = maybeCompleteForMove(
        source,
        sourceBoard,
        from,
        destination,
        board,
        to,
        item
      );
      if (!completed) return board;
      replacement = completed.replacement;
      const moved = prepareCardTransfer(
        sourceBoard,
        board,
        [completed.next],
        { from: sourceBoard.children[from[0]].data.title, to: board.children[to[0]]?.data.title },
        destination.getSetting('card-history') !== false
      );
      const children = insertPreparedCards(board.children, to, moved.items);
      return children === board.children ? board : { ...moved.destination, children };
    },
    (board) => {
      const next = removeTransferredEntry(board, from, item.id, replacement);
      if (next === board || replacement || !linkedSlot) return next;
      return dropOwnSlot(next, from);
    },
    linkedSlot
  );
}

/** Keep a recurring successor in the original slot, including during journal replay. */
export function removeTransferredEntry(
  board: Board,
  path: Path,
  id: string,
  replacement?: Item
): Board {
  const children = deleteEntry(board.children, path, id, replacement);
  return children === board.children ? board : { ...board, children };
}
