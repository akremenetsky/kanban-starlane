import type { Board, CardRelation, Item } from 'src/model/types';

import type { CrossRelation } from '../../packages/core/src/crossBoardCards';
import {
  type ResolvedRelation as CoreRelation,
  type RelationKind,
  addRelation as add,
  activeBlockers as blockers,
  wouldCreateBlockingCycle as closesCycle,
  indexRelations,
  removeRelation as remove,
} from '../../packages/core/src/relations';
import { currentCard, placements, usedBlockIds, withBlockIds } from './cardHistory';
import { crossView } from './crossBoardIndex';

export {
  RELATION_KINDS,
  type RelationKind,
  isActiveBlocker,
  isRelationType,
} from '../../packages/core/src/relations';

export type ResolvedRelation = CoreRelation<Item> & { otherBoard?: string; cross?: CrossRelation };

const indexCache = new WeakMap<Board, Map<string, ResolvedRelation[]>>();

/** Resolve visible relations once per immutable board, including its archived cards. */
export function resolveRelations(board: Board, item: Item): ResolvedRelation[] {
  const own = item.data.blockId;
  if (!own) return [];
  const remote = crossView(board)?.relations.get(own);
  if (!board.data.relations) return remote ?? [];
  let index = indexCache.get(board);
  if (!index) {
    index = indexRelations(placements(board), board.data.relations, {
      doneMarks: board.data.doneMarks,
      separateArchive: board.data.settings['separate-archive'] === true,
    });
    indexCache.set(board, index);
  }
  const local = index.get(own) ?? [];
  return remote ? local.concat(remote) : local;
}

/** Cards that block this one under the owning board's completion policy. */
export function activeBlockers(board: Board, item: Item): Item[] {
  return blockers(resolveRelations(board, item));
}

/** Check a proposed link without assigning IDs or changing existing dependencies. */
export function wouldCreateBlockingCycle(
  board: Board,
  from: Item,
  kind: RelationKind,
  to: Item
): boolean {
  if (kind.type !== 'blocks' || !board.data.relations || board.data.relationsRaw !== undefined)
    return false;
  const fromId = currentCard(board, from)?.data.blockId;
  const toId = currentCard(board, to)?.data.blockId;
  return (
    !!fromId && !!toId && closesCycle(board.data.relations, fromId, kind, toId, usedBlockIds(board))
  );
}

function cardIds(board: Board) {
  return placements(board).map(({ item }) => item.data.blockId);
}

/** Keep allocated IDs on the owning board only if the new relation is accepted. */
export function addRelation(board: Board, from: Item, kind: RelationKind, to: Item): Board {
  if (board.data.relationsRaw !== undefined || from.id === to.id) return board;
  const {
    board: next,
    ids: [fromId, toId],
  } = withBlockIds(board, [from, to]);
  if (!fromId || !toId) return board;
  // A transfer can bring a shared link onto this board. Keep its single stored record.
  if (
    crossView(board)
      ?.relations.get(fromId)
      ?.some(
        (r) =>
          !r.otherBoard &&
          r.other.data.blockId === toId &&
          r.type === kind.type &&
          (kind.type === 'relates-to' || r.outgoing === kind.outgoing)
      )
  )
    return board;
  const before = next.data.relations ?? {};
  const relations = add(before, fromId, kind, toId, cardIds(next));
  return relations === before ? board : { ...next, data: { ...next.data, relations } };
}

/** A stale popover must not remove a replacement record or a link whose endpoint went missing. */
export function removeRelation(board: Board, owner: string, relation: CardRelation): Board {
  const before = board.data.relations;
  if (!before || board.data.relationsRaw !== undefined) return board;
  const relations = remove(before, owner, relation, cardIds(board));
  return relations === before ? board : { ...board, data: { ...board.data, relations } };
}
