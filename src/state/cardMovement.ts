import { Path } from 'src/dnd/types';
import { updateEntity } from 'src/dnd/util/data';
import { Board, Lane } from 'src/model/types';

import { moveCard } from '../../packages/core/src/movement';
import type { StateManager } from './StateManager';
import { maybeCompleteForMove } from './completion';

/** Pass the owning manager for manual moves. Automatic routing already resolved Tasks. */
export function moveBoardCard(board: Board, from: Path, to: Path, manager?: StateManager): Board {
  const children = moveCard(
    board.children,
    from,
    to,
    manager
      ? (item) => maybeCompleteForMove(manager, board, from, manager, board, to, item)
      : undefined
  );
  if (children === board.children) return board;
  const moved = { ...board, children };
  return manager && children[to[0]].data.sorted !== undefined
    ? updateEntity<Board, Lane>(moved, [to[0]], { data: { $unset: ['sorted'] } })
    : moved;
}
