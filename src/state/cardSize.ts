import { CardSize, Item } from 'src/model/types';

import { sizeTotals } from '../../packages/core/src/cards';

export interface SizeTotal {
  /** Sum of the weights of the sized cards. */
  total: number;
  /** Cards per size; sizes without cards are left out. */
  counts: Partial<Record<CardSize, number>>;
}

/** The weight total of a list's cards, or null when none has a size. */
export function sizeTotal(items: Item[], weights: Record<CardSize, number>): SizeTotal | null {
  return sizeTotals(
    items.map((item) => item.data.metadata.size),
    weights
  );
}
