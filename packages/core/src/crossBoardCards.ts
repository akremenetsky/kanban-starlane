import {
  type CardRelations,
  type RelationType,
  isRelationType,
  wouldCreateBlockingCycle,
} from './relations.js';

export type { RelationType } from './relations.js';

export interface CardRef {
  board: string;
  id: string;
}

export interface CrossRelation {
  from: CardRef;
  to: CardRef;
  type: RelationType;
}

export interface CrossMembership {
  epic: CardRef;
  member: CardRef;
}

export interface CrossLinks {
  relations: CrossRelation[];
  memberships: CrossMembership[];
}

export function sameRef(a: CardRef, b: CardRef): boolean {
  return a.board === b.board && a.id === b.id;
}

export function refKey(ref: CardRef): string {
  return JSON.stringify([ref.board, ref.id]);
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function boardPath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /(?:^|\/)[^/]+\.md$/i.test(value) &&
    !/[\\:\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(value) &&
    value.split('/').every((part) => part && part.trim() === part && part !== '.' && part !== '..')
  );
}

function validRef(value: unknown): value is CardRef {
  return (
    record(value) &&
    boardPath(value.board) &&
    typeof value.id === 'string' &&
    !!value.id &&
    !/[\s\p{Cc}\p{Cs}]/u.test(value.id)
  );
}

function validRelation(edge: unknown): edge is CrossRelation {
  return (
    record(edge) &&
    typeof edge.type === 'string' &&
    isRelationType(edge.type) &&
    validRef(edge.from) &&
    validRef(edge.to) &&
    !sameRef(edge.from, edge.to)
  );
}

function validMembership(edge: unknown): edge is CrossMembership {
  return (
    record(edge) && validRef(edge.epic) && validRef(edge.member) && !sameRef(edge.epic, edge.member)
  );
}

function relationKey(edge: CrossRelation) {
  const pair = [refKey(edge.from), refKey(edge.to)];
  if (edge.type === 'relates-to') pair.sort();
  return JSON.stringify([edge.type, ...pair]);
}

function validLinks(value: unknown): value is CrossLinks {
  if (!record(value) || !Array.isArray(value.relations) || !Array.isArray(value.memberships))
    return false;
  const relations = new Set<string>();
  for (const edge of value.relations) {
    if (!validRelation(edge)) return false;
    const key = relationKey(edge);
    if (relations.has(key)) return false;
    relations.add(key);
  }
  const members = new Set<string>();
  const epics = new Set<string>();
  for (const edge of value.memberships) {
    if (!validMembership(edge)) return false;
    const epic = refKey(edge.epic);
    const member = refKey(edge.member);
    if (members.has(member) || members.has(epic) || epics.has(member)) return false;
    members.add(member);
    epics.add(epic);
  }
  return true;
}

/** Keep the whole object, including extension fields. Never salvage a partial graph for writing. */
export function validatedCrossLinks(value: unknown): CrossLinks | undefined {
  return validLinks(value) ? value : undefined;
}

/** Include board-local edges in links when checking a path that crosses several boards. */
export function wouldCreateCrossCycle(links: CrossLinks, edge: CrossRelation): boolean {
  if (!validRelation(edge) || edge.type !== 'blocks') return false;
  const relations: CardRelations = {};
  const present = new Set<string>();
  for (const { from, to, type } of links.relations) {
    if (type !== 'blocks') continue;
    const owner = refKey(from);
    const card = refKey(to);
    present.add(owner);
    present.add(card);
    (relations[owner] ??= []).push({ type, card });
  }
  return wouldCreateBlockingCycle(
    relations,
    refKey(edge.from),
    { type: edge.type, outgoing: true },
    refKey(edge.to),
    present
  );
}

export function addCrossRelation(links: CrossLinks, edge: CrossRelation): CrossLinks {
  if (!validRelation(edge) || edge.from.board === edge.to.board) return links;
  const key = relationKey(edge);
  if (links.relations.some((item) => relationKey(item) === key)) return links;
  return { ...links, relations: [...links.relations, edge] };
}

export function removeCrossRelation(links: CrossLinks, edge: CrossRelation): CrossLinks {
  if (!validRelation(edge)) return links;
  const key = relationKey(edge);
  const relations = links.relations.filter((item) => relationKey(item) !== key);
  return relations.length === links.relations.length ? links : { ...links, relations };
}

/** A membership is exclusive. Reassignment moves the member to the end of the new epic. */
export function assignCrossEpic(links: CrossLinks, edge: CrossMembership): CrossLinks {
  if (!validMembership(edge) || edge.epic.board === edge.member.board) return links;
  const current = links.memberships.find((item) => sameRef(item.member, edge.member));
  if (
    (current && sameRef(current.epic, edge.epic)) ||
    links.memberships.some(
      (item) => sameRef(item.member, edge.epic) || sameRef(item.epic, edge.member)
    )
  )
    return links;
  const next = current
    ? { ...current, ...edge, member: { ...current.member, ...edge.member } }
    : edge;
  return { ...links, memberships: [...links.memberships.filter((item) => item !== current), next] };
}

export function removeCrossEpic(links: CrossLinks, edge: CrossMembership): CrossLinks {
  if (!validMembership(edge)) return links;
  const memberships = links.memberships.filter(
    (item) => !sameRef(item.epic, edge.epic) || !sameRef(item.member, edge.member)
  );
  return memberships.length === links.memberships.length ? links : { ...links, memberships };
}

export function removeCrossCard(links: CrossLinks, ref: CardRef): CrossLinks {
  if (!validRef(ref)) return links;
  const relations = links.relations.filter(
    ({ from, to }) => !sameRef(from, ref) && !sameRef(to, ref)
  );
  const memberships = links.memberships.filter(
    ({ epic, member }) => !sameRef(epic, ref) && !sameRef(member, ref)
  );
  if (
    relations.length === links.relations.length &&
    memberships.length === links.memberships.length
  )
    return links;
  return { ...links, relations, memberships };
}

/** Refuse collisions atomically, even when only one of the two kinds of links would collide. */
function relocate(
  links: CrossLinks,
  blocked: (ref: CardRef) => boolean,
  change: (ref: CardRef) => CardRef
): CrossLinks {
  if (
    links.relations.some(({ from, to }) => blocked(from) || blocked(to)) ||
    links.memberships.some(({ epic, member }) => blocked(epic) || blocked(member))
  )
    return links;
  let changed = false;
  const relations = links.relations.map((edge) => {
    const from = change(edge.from);
    const to = change(edge.to);
    if (from === edge.from && to === edge.to) return edge;
    changed = true;
    return { ...edge, from, to };
  });
  const memberships = links.memberships.map((edge) => {
    const epic = change(edge.epic);
    const member = change(edge.member);
    if (epic === edge.epic && member === edge.member) return edge;
    changed = true;
    return { ...edge, epic, member };
  });
  return changed ? { ...links, relations, memberships } : links;
}

export function renameCrossBoard(links: CrossLinks, oldPath: string, newPath: string): CrossLinks {
  if (!boardPath(oldPath) || !boardPath(newPath) || oldPath === newPath) return links;
  return relocate(
    links,
    (ref) => ref.board === newPath,
    (ref) => (ref.board === oldPath ? { ...ref, board: newPath } : ref)
  );
}

export function moveCrossCard(links: CrossLinks, from: CardRef, to: CardRef): CrossLinks {
  if (!validRef(from) || !validRef(to) || sameRef(from, to)) return links;
  return relocate(
    links,
    (ref) => sameRef(ref, to),
    (ref) => (sameRef(ref, from) ? { ...ref, board: to.board, id: to.id } : ref)
  );
}
