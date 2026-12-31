import { isUniqueBlockId } from './cardIdentity.js';
import { countsAsDone } from './cards.js';

export const RELATION_TYPES = [
  'blocks',
  'relates-to',
  'duplicates',
  'causes',
  'depends-on',
] as const;
export type RelationType = (typeof RELATION_TYPES)[number];

/** Keep unknown relation types and fields when editing other relations. */
export interface CardRelation {
  type: string;
  card: string;
}
export type CardRelations = Record<string, CardRelation[]>;

/** An outgoing relation is stored on the card from which the user sees it. */
export interface RelationKind {
  type: RelationType;
  outgoing: boolean;
}

/** Offer a symmetric relation once and every directed relation from both ends. */
export const RELATION_KINDS: readonly RelationKind[] = RELATION_TYPES.flatMap<RelationKind>(
  (type) =>
    type === 'relates-to'
      ? [{ type, outgoing: true }]
      : [
          { type, outgoing: true },
          { type, outgoing: false },
        ]
);

/** Recognize only relation types this version can display and edit. */
export function isRelationType(type: string): type is RelationType {
  return (RELATION_TYPES as readonly string[]).includes(type);
}

interface RelationCard {
  data: { blockId?: string; checkChar: string; checked: boolean };
}

interface Placement<T> {
  item: T;
  laneIndex: number;
  laneTitle?: string;
}

interface CompletionPolicy {
  separateArchive?: boolean;
  doneMarks?: readonly string[];
}

/** Both views of a relation refer to the same stored entry on the active side. */
export interface ResolvedRelation<T> extends RelationKind, CompletionPolicy {
  other: T;
  archived: boolean;
  laneTitle?: string;
  owner: string;
  relation: CardRelation;
}

/** Index known relations between present cards, outgoing first in stored order. */
export function indexRelations<T extends RelationCard>(
  placements: readonly Placement<T>[],
  relations: CardRelations,
  policy: CompletionPolicy = {}
): Map<string, ResolvedRelation<T>[]> {
  const byBlockId = new Map<string, Placement<T>>();
  for (const p of placements) {
    const id = p.item.data.blockId;
    if (id && !byBlockId.has(id)) byBlockId.set(id, p);
  }
  const index = new Map<string, ResolvedRelation<T>[]>();
  const incoming = new Map<string, ResolvedRelation<T>[]>();
  function push(map: typeof index, id: string, entry: ResolvedRelation<T>) {
    const list = map.get(id);
    if (list) list.push(entry);
    else map.set(id, [entry]);
  }
  for (const [owner, list] of Object.entries(relations)) {
    const source = byBlockId.get(owner);
    if (!source) continue;
    for (const relation of list) {
      const target = byBlockId.get(relation.card);
      if (!target || relation.card === owner || !isRelationType(relation.type)) continue;
      const base = { ...policy, type: relation.type, owner, relation };
      push(index, owner, {
        ...base,
        outgoing: true,
        other: target.item,
        archived: target.laneIndex < 0,
        laneTitle: target.laneTitle,
      });
      push(incoming, relation.card, {
        ...base,
        outgoing: relation.type === 'relates-to',
        other: source.item,
        archived: source.laneIndex < 0,
        laneTitle: source.laneTitle,
      });
    }
  }
  for (const [id, entries] of incoming) {
    const outgoing = index.get(id);
    index.set(id, outgoing ? outgoing.concat(entries) : entries);
  }
  return index;
}

/** Only an incoming blocks edge from unfinished work can block this card. */
export function isActiveBlocker(r: ResolvedRelation<RelationCard>): boolean {
  return (
    r.type === 'blocks' &&
    !r.outgoing &&
    !countsAsDone(
      r.doneMarks?.includes(r.other.data.checkChar) ?? r.other.data.checked,
      r.archived,
      !!r.separateArchive
    )
  );
}

/** Return the unresolved blockers in display order. */
export function activeBlockers<T extends RelationCard>(
  relations: readonly ResolvedRelation<T>[]
): T[] {
  return relations.filter(isActiveBlocker).map((relation) => relation.other);
}

function stored(relations: CardRelations, owner: string): CardRelation[] {
  return Object.prototype.hasOwnProperty.call(relations, owner) ? relations[owner] : [];
}

function endpoints(from: string, kind: RelationKind, to: string) {
  return kind.outgoing ? [from, to] : [to, from];
}

/** Check whether a new blocks edge closes a path through other cards on this board. */
export function wouldCreateBlockingCycle(
  relations: CardRelations,
  from: string,
  kind: RelationKind,
  to: string,
  present: ReadonlySet<string>
): boolean {
  if (kind.type !== 'blocks' || from === to || !present.has(from) || !present.has(to)) return false;
  const [owner, card] = endpoints(from, kind, to);
  if (stored(relations, owner).some((r) => r.type === 'blocks' && r.card === card)) return false;
  const seen = new Set([card]);
  const pending = [card];
  while (pending.length) {
    for (const edge of stored(relations, pending.pop()!)) {
      if (edge.type !== 'blocks' || seen.has(edge.card) || !present.has(edge.card)) continue;
      if (edge.card === owner) return true;
      seen.add(edge.card);
      pending.push(edge.card);
    }
  }
  return false;
}

/** Store one known edge on its active side. Existing blocking cycles remain editable. */
export function addRelation(
  relations: CardRelations,
  from: string,
  kind: RelationKind,
  to: string,
  ids: readonly (string | undefined)[]
): CardRelations {
  if (
    !isUniqueBlockId(ids, from) ||
    !isUniqueBlockId(ids, to) ||
    from === to ||
    !isRelationType(kind.type) ||
    typeof kind.outgoing !== 'boolean'
  )
    return relations;
  const [owner, card] = endpoints(from, kind, to);
  const exists = (source: string, target: string) =>
    stored(relations, source).some((r) => r.type === kind.type && r.card === target);
  if (exists(owner, card) || (kind.type === 'relates-to' && exists(card, owner))) return relations;
  return { ...relations, [owner]: [...stored(relations, owner), { type: kind.type, card }] };
}

/** Remove the selected record only. A newer equal-looking entry can have different metadata. */
export function removeRelation(
  relations: CardRelations,
  owner: string,
  relation: CardRelation,
  ids: readonly (string | undefined)[]
): CardRelations {
  if (
    !isUniqueBlockId(ids, owner) ||
    !isUniqueBlockId(ids, relation.card) ||
    owner === relation.card ||
    !isRelationType(relation.type)
  )
    return relations;
  const list = stored(relations, owner);
  const index = list.indexOf(relation);
  if (index < 0) return relations;
  const next = { ...relations };
  if (list.length === 1) delete next[owner];
  else next[owner] = list.filter((_, i) => i !== index);
  return next;
}
