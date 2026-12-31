/** Both readers accept unknown event and relation types to preserve newer board data. */
export function isCardEvent(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const { at, type } = e as { at?: unknown; type?: unknown };
  return typeof at === 'string' && typeof type === 'string';
}

export function isRelation(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const { type, card } = e as { type?: unknown; card?: unknown };
  return typeof type === 'string' && typeof card === 'string';
}

function isEpic(e: unknown): boolean {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return false;
  const { color, cards } = e as { color?: unknown; cards?: unknown };
  return (
    (color === undefined || typeof color === 'string') &&
    Array.isArray(cards) &&
    cards.every((card) => typeof card === 'string')
  );
}

export function isEpics(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  return Object.values(value as Record<string, unknown>).every(isEpic);
}
