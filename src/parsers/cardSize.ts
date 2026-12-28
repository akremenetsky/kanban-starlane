import { CARD_SIZES, CardSize } from 'src/model/types';

import { sizeTag } from '../../packages/core/src/cards';
import { addTag, removeTag } from './cardTags';

export { parseSizeTag, sizeTag } from '../../packages/core/src/cards';

/** Card text with its size set to `size` (or removed for null): one size tag at most. */
export function setCardSize(titleRaw: string, size: CardSize | null, word: string) {
  const without = CARD_SIZES.reduce((text, s) => removeTag(text, sizeTag(s, word)), titleRaw);
  return size ? addTag(without, sizeTag(size, word)) : without;
}
