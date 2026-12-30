/**
 * Sending a card of a lane that shows linked lanes to one of those lanes' boards (card menu).
 * The card leaves this board's file and lands in the other board's lane; the combined lane
 * then shows it as a linked card.
 */
import update from 'immutability-helper';
import { Notice } from 'obsidian';
import { Nestable, Path } from 'src/dnd/types';
import { getEntityFromPath, insertEntity, removeEntity } from 'src/dnd/util/data';
import { t } from 'src/lang/helpers';
import { Board, DataTypes, Item, Lane } from 'src/model/types';

import { hasSharedCardHistory } from '../../packages/core/src/transferHistory';
import { StateManager } from './StateManager';
import { prepareCardTransfer } from './cardHistory';
import { maybeCompleteForMove } from './completion';
import { resolveDisplayPath } from './linkedDrop';
import { GetBoard, SELF_TOKEN, readLinkedLanes, resolveLaneSources } from './linkedLanes';

export interface LinkedMoveTarget {
  file: string;
  lane: string;
  laneIndex: number;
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
  return resolveLaneSources(linked, getBoard).map(({ file, laneIndex: target }) => ({
    file,
    lane: getBoard(file).children[target].data.title,
    laneIndex: target,
  }));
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

/** The card's path in this board's own file, or null for a card of another board. */
export function ownCardPath(board: Board, path: Path, getBoard: GetBoard): Path | null {
  const resolved = resolveDisplayPath(board, path, getBoard);
  return resolved && resolved.file === null ? resolved.path : null;
}

/**
 * Forget the stored slot of the own card at `ownPath`, so the cards after it keep their
 * places in the combined lane (own cards take `self` slots by count).
 */
export function dropOwnSlot(board: Board, ownPath: Path): Board {
  const [laneIndex, ownIndex] = ownPath;
  const title = board.children[laneIndex]?.data.title;
  const linked = readLinkedLanes(board.data.settings);
  const order = linked[title]?.order;
  if (!order) return board;

  let seen = 0;
  const slot = order.findIndex((token) => token === SELF_TOKEN && seen++ === ownIndex);
  if (slot < 0) return board;

  return update(board, {
    data: {
      settings: {
        'linked-lanes': {
          $set: {
            ...linked,
            [title]: { ...linked[title], order: order.filter((_, i) => i !== slot) },
          },
        },
      },
    },
  });
}

const pendingTransfers = new WeakSet<Nestable>();

/** Commit the destination first, then remove only from the original source snapshot. */
export async function transferBetweenBoards(
  source: StateManager,
  destination: StateManager,
  entity: Nestable,
  insert: (board: Board) => Board,
  remove: (board: Board) => Board,
  linkedSlot = false
): Promise<boolean> {
  if (
    !entity ||
    source === destination ||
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
    const inserted = destination.prepareEdit(insert(previous));
    const arrived = inserted.children.some((lane) =>
      entity.type === DataTypes.Lane
        ? lane.id === entity.id
        : lane.children.some((card) => card.id === entity.id)
    );
    if (!arrived || inserted === previous) return interrupted();
    const ids = new Map<string, string>();
    if (source.onTransfer) {
      const arrivedCards = new Map(
        inserted.children.flatMap((l) => l.children.map((i) => [i.id, i.data.blockId] as const))
      );
      // A duplicate ID, including one in the archive, cannot identify the owner.
      const originals = [...before.children.flatMap((l) => l.children), ...before.data.archive];
      const unique = new Map<string, string>();
      for (const { id, data } of originals) {
        if (data.blockId) unique.set(data.blockId, unique.has(data.blockId) ? null : id);
      }
      const sentIds = new Set(sent.map((item) => item.id));
      for (const [old, id] of unique) {
        const next = arrivedCards.get(id);
        if (id && next && sentIds.has(id)) ids.set(old, next);
      }
    }
    let remaining: Board | undefined;
    if (journal) {
      remaining = source.prepareEdit(remove(before));
      ticket = await journal.begin(
        source,
        destination,
        entity,
        remaining,
        inserted,
        ids,
        linkedSlot
      );
      if (
        source.state !== before ||
        destination.state !== previous ||
        source.hasError() ||
        destination.hasError()
      ) {
        await journal.clear(ticket);
        journal.release(ticket);
        ticket = undefined;
        return interrupted();
      }
    }
    destination.setState(inserted, true, true);
    if (
      !(await destination.confirmSaved()) ||
      source.state !== before ||
      source.hasError() ||
      destination.state !== inserted
    )
      return interrupted();
    if (remaining) source.setState(remaining, true, true);
    else source.setState(remove);
    if (source.state === before || !(await source.confirmSaved())) return interrupted();
    if (ids.size) await source.onTransfer(destination.file.path, ids);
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

/** Apply destination completion rules and insert a single arrival for both menu and drag moves. */
export function insertTransferredCard(
  source: StateManager,
  sourceBoard: Board,
  from: Path,
  destination: StateManager,
  board: Board,
  to: Path,
  item: Item
) {
  const { next, replacement } = maybeCompleteForMove(
    source,
    sourceBoard,
    from,
    destination,
    board,
    to,
    item
  );
  const moved = prepareCardTransfer(
    sourceBoard,
    board,
    [next],
    { from: sourceBoard.children[from[0]]?.data.title, to: board.children[to[0]]?.data.title },
    destination.getSetting('card-history') !== false
  );
  return { board: insertEntity(moved.destination, to, moved.items), replacement };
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
  target: LinkedMoveTarget
): Promise<boolean> {
  const sourceBoard = source.state;
  const item = getEntityFromPath<Item>(sourceBoard, ownPath);
  if (item?.type !== DataTypes.Item) return false;
  // The lane is found by title again: the board may have changed since the menu opened.
  const laneIndex = destination.state?.children.findIndex((l) => l.data.title === target.lane);
  if (laneIndex === undefined || laneIndex < 0 || destination.hasError()) {
    new Notice(t('Could not move the card: the list was not found in the other board'));
    return false;
  }

  let replacement: Item | undefined;

  return transferBetweenBoards(
    source,
    destination,
    item,
    (board) => {
      const lane = board.children[laneIndex];
      const append = (destination.getSetting('new-card-insertion-method') || 'append') === 'append';
      const dropPath = [laneIndex, append ? lane.children.length : 0];
      const moved = insertTransferredCard(
        source,
        sourceBoard,
        ownPath,
        destination,
        board,
        dropPath,
        item
      );
      replacement = moved.replacement;
      return moved.board;
    },
    (board) => {
      const next = removeEntity(board, ownPath, replacement);
      // A replacement takes the card's place, so its slot stays.
      return replacement ? next : dropOwnSlot(next, ownPath);
    },
    true
  );
}
