import { collapsedChipIds } from 'src/components/Item/zones/overflow';
import { describe, expect, it } from 'vitest';

describe('chip visibility priority', () => {
  it.each([
    [205, ['relations', 'size']],
    [272, ['relations']],
    [370, []],
  ])('preserves deadline and timer at %ipx', (width, expected) => {
    expect(
      collapsedChipIds(['date', 'size', 'relations', 'timer'], [80, 40, 49, 50], width - 29, 12, 22)
    ).toEqual(expected);
  });
  it('reserves the counter and protects a blocker from long epic names', () => {
    expect(collapsedChipIds(['epic', 'blocked'], [330, 50], 200, 12, 20)).toEqual(['epic']);
    expect(collapsedChipIds(['date', 'size'], [170, 22], 190, 12, 20)).toEqual(['size', 'date']);
  });
});
