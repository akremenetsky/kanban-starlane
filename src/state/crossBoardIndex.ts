import type { Board, CardSize } from 'src/model/types';

import {
  type CardRef,
  type CrossLinks,
  type CrossMembership,
  refKey,
} from '../../packages/core/src/crossBoardCards';
import type { EpicMember } from './cardEpics';
import { type Placement, placements } from './cardHistory';
import type { ResolvedRelation } from './cardRelations';

interface Projection {
  relations: Map<string, ResolvedRelation[]>;
  members: Map<string, EpicMember[]>;
  parents: Map<
    string,
    {
      board: Board;
      item: Placement['item'];
      edge: CrossMembership;
      weights?: Record<CardSize, number>;
    }
  >;
  claimed: Set<string>;
  reserved: Set<string>;
  owners: Set<string>;
}

// The projection belongs to a live snapshot only. It must never reach the board serializer.
const projected = new WeakMap<Board, Projection>();

/** Look up the current remote data for a board snapshot. */
export function crossView(board: Board) {
  return projected.get(board);
}

/** Refresh both directions together, hiding missing or ambiguous endpoints. */
export function projectCardLinks(
  links: CrossLinks,
  boards: Map<string, Board>,
  weights?: (path: string) => Record<CardSize, number>
) {
  const cards = new Map<string, Placement | null>();
  for (const [path, board] of boards) {
    projected.set(board, {
      relations: new Map(),
      members: new Map(),
      parents: new Map(),
      claimed: new Set(),
      reserved: new Set(),
      owners: new Set(),
    });
    for (const p of placements(board)) {
      const id = p.item.data.blockId;
      if (!id) continue;
      const key = refKey({ board: path, id });
      cards.set(key, cards.has(key) ? null : p);
    }
  }
  function endpoint(ref: CardRef) {
    const board = boards.get(ref.board);
    if (!board) return;
    const view = projected.get(board);
    view.reserved.add(ref.id);
    const placed = cards.get(refKey(ref));
    if (!placed) return;
    return {
      board,
      view,
      placed,
      ref,
      details: {
        item: placed.item,
        archived: placed.laneIndex < 0,
        laneTitle: placed.laneTitle,
        separateArchive: board.data.settings['separate-archive'] === true,
        doneMarks: board.data.doneMarks,
      },
    };
  }
  for (const cross of links.relations) {
    const from = endpoint(cross.from);
    const to = endpoint(cross.to);
    if (
      !from ||
      !to ||
      from.board.data.relationsRaw !== undefined ||
      to.board.data.relationsRaw !== undefined
    )
      continue;
    for (const [own, other] of [
      [from, to],
      [to, from],
    ]) {
      const list = own.view.relations.get(own.ref.id) ?? [];
      const { item, ...policy } = other.details;
      list.push({
        ...policy,
        type: cross.type,
        outgoing: own === from || cross.type === 'relates-to',
        other: item,
        owner: cross.from.id,
        relation: { type: cross.type, card: cross.to.id },
        otherBoard: own.board === other.board ? undefined : other.ref.board,
        cross,
      });
      own.view.relations.set(own.ref.id, list);
    }
  }
  for (const edge of links.memberships) {
    const owner = endpoint(edge.epic);
    const member = endpoint(edge.member);
    projected.get(boards.get(edge.epic.board))?.owners.add(edge.epic.id);
    projected.get(boards.get(edge.member.board))?.claimed.add(edge.member.id);
    if (
      !owner ||
      !member ||
      !Object.prototype.hasOwnProperty.call(owner.board.data.epics ?? {}, edge.epic.id) ||
      member.board.data.epicsRaw !== undefined ||
      owner.board.data.epicsRaw !== undefined ||
      Object.prototype.hasOwnProperty.call(member.board.data.epics ?? {}, edge.member.id) ||
      Object.values(member.board.data.epics ?? {}).some((e) => e.cards.includes(edge.member.id))
    )
      continue;
    const list = owner.view.members.get(edge.epic.id) ?? [];
    list.push({
      ...member.details,
      board: owner.board === member.board ? undefined : edge.member.board,
      cross: edge,
    });
    owner.view.members.set(edge.epic.id, list);
    member.view.parents.set(edge.member.id, {
      board: owner.board,
      item: owner.placed.item,
      edge,
      weights: weights?.(edge.epic.board),
    });
  }
}
