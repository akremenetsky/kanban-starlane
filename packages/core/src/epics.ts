import { isUniqueBlockId } from './cardIdentity.js';
import { CARD_SIZES, type CardSize } from './cards.js';

/** Epic colours, as stored; each maps to the theme's `--color-<name>`. */
export const EPIC_COLORS = [
  'blue',
  'green',
  'orange',
  'purple',
  'red',
  'cyan',
  'yellow',
  'pink',
] as const;
export type EpicColor = (typeof EPIC_COLORS)[number];

export interface CardEpic {
  /** An `EpicColor`; an unknown value is kept and shown as the first colour. */
  color?: string;
  /** Block ids of the member cards, in the order they were added. */
  cards: string[];
}

/** Epics by the block id of the epic card. */
export type CardEpics = Record<string, CardEpic>;

export function isEpicColor(color: unknown): color is EpicColor {
  return (EPIC_COLORS as readonly unknown[]).includes(color);
}

function displayColor(epic: CardEpic): EpicColor {
  return isEpicColor(epic.color) ? epic.color : EPIC_COLORS[0];
}

interface Member {
  item: { data: { blockId?: string } };
  archived: boolean;
}

interface Epic<M extends Member> {
  id: string;
  item: M['item'];
  color: EpicColor;
  archived: boolean;
  members: M[];
}

/** Resolve the first card with each ID and the first live epic claiming a member, in file order. */
export function resolveEpics<M extends Member>(stored: CardEpics, placements: Iterable<M>) {
  const byBlockId = new Map<string, M>();
  for (const placement of placements) {
    const id = placement.item.data.blockId;
    if (id && !byBlockId.has(id)) byBlockId.set(id, placement);
  }
  const epics = new Map<string, Epic<M>>();
  const memberOf = new Map<string, string>();
  for (const [id, epic] of Object.entries(stored)) {
    const owner = byBlockId.get(id);
    if (!owner) continue;
    const members: M[] = [];
    for (const card of epic.cards) {
      const member = byBlockId.get(card);
      if (!member || Object.prototype.hasOwnProperty.call(stored, card) || memberOf.has(card))
        continue;
      memberOf.set(card, id);
      members.push(member);
    }
    epics.set(id, {
      id,
      item: owner.item,
      archived: owner.archived,
      color: displayColor(epic),
      members,
    });
  }
  return { epics, memberOf };
}

export interface EpicProgress {
  done: number;
  total: number;
  /** Weights of the members that have a size. */
  weightDone: number;
  weightTotal: number;
  /** Members with a size, per size; sizes without members are left out. */
  bySize: Partial<Record<CardSize, { done: number; total: number }>>;
}

/** Progress of an epic: members done of all, and the same by size weight. */
export function epicProgress(
  members: Iterable<{ done: boolean; size?: CardSize }>,
  weights: Record<CardSize, number>
): EpicProgress {
  const progress: EpicProgress = { done: 0, total: 0, weightDone: 0, weightTotal: 0, bySize: {} };
  for (const { done, size } of members) {
    progress.total++;
    if (done) progress.done++;
    if (!size) continue;
    const entry = progress.bySize[size] ?? { done: 0, total: 0 };
    entry.total++;
    progress.weightTotal += weights[size];
    if (done) {
      entry.done++;
      progress.weightDone += weights[size];
    }
    progress.bySize[size] = entry;
  }
  return progress;
}

/** Sizes in scale order that have members. */
export function epicSizes(progress: EpicProgress): CardSize[] {
  return CARD_SIZES.filter((size) => progress.bySize[size]);
}

/** The palette colour used by the fewest epics, the earliest one on a tie. */
export function nextEpicColor(colors: Iterable<EpicColor>): EpicColor {
  const counts = new Map<string, number>();
  for (const color of colors) counts.set(color, (counts.get(color) ?? 0) + 1);
  let best: EpicColor = EPIC_COLORS[0];
  for (const color of EPIC_COLORS) {
    if ((counts.get(color) ?? 0) < (counts.get(best) ?? 0)) best = color;
  }
  return best;
}

/** A null expectation means the card had no parent when selected. Omit it for immediate actions. */
export type EpicAction =
  | { kind: 'mark'; id: string; expectedEpic?: string | null }
  | { kind: 'unmark'; id: string }
  | { kind: 'leave'; id: string; expectedEpic?: string | null }
  | { kind: 'join'; id: string; expectedEpic?: string | null; epic: string }
  | { kind: 'color'; id: string; color: EpicColor };

function withoutMember(epics: CardEpics, card: string) {
  const result = { ...epics };
  for (const [id, epic] of Object.entries(epics)) {
    if (epic.cards.includes(card))
      result[id] = { ...epic, cards: epic.cards.filter((c) => c !== card) };
  }
  return result;
}

/** Edit one owned epic block. Undefined means the caller must discard any provisional IDs. */
export function editEpics(
  data: { epics?: CardEpics; epicsRaw?: string },
  ids: readonly string[],
  action: EpicAction
): CardEpics | undefined {
  const { id } = action;
  if (data.epicsRaw !== undefined || !isUniqueBlockId(ids, id)) return;
  const epics = data.epics ?? {};
  const owns = (key: string) => Object.prototype.hasOwnProperty.call(epics, key);
  switch (action.kind) {
    case 'unmark': {
      if (!owns(id)) return;
      const next = { ...epics };
      delete next[id];
      return next;
    }
    case 'color': {
      if (!owns(id) || !isEpicColor(action.color) || epics[id].color === action.color) return;
      return { ...epics, [id]: { ...epics[id], color: action.color } };
    }
    case 'mark':
    case 'join':
    case 'leave': {
      if (owns(id)) return;
      const present = new Set(ids);
      // Removing a member clears every stored claim, even if only the first one is shown.
      const owners = Object.keys(epics).filter(
        (key) => present.has(key) && epics[key].cards.includes(id)
      );
      if (owners.some((owner) => !isUniqueBlockId(ids, owner))) return;
      const [current] = owners;
      if (action.expectedEpic !== undefined && action.expectedEpic !== (current ?? null)) return;
      if (action.kind === 'mark') {
        const colors = ids.filter(owns).map((key) => displayColor(epics[key]));
        return { ...withoutMember(epics, id), [id]: { color: nextEpicColor(colors), cards: [] } };
      }
      if (action.kind === 'leave') return current ? withoutMember(epics, id) : undefined;
      if (!isUniqueBlockId(ids, action.epic) || !owns(action.epic) || current === action.epic)
        return;
      const next = withoutMember(epics, id);
      const target = next[action.epic];
      next[action.epic] = { ...target, cards: [...target.cards, id] };
      return next;
    }
  }
}
