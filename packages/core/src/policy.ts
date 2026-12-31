const actions = [
  'list',
  'complete',
  'reopen',
  'move',
  'create',
  'edit',
  'archive',
  'restore',
] as const;
export type Action = (typeof actions)[number];
export type Access = 'deny' | 'confirm' | 'allow';
export interface Policy {
  actor: string;
  boards: string[];
  profile: 'advisor' | 'assistant' | 'autonomous';
  overrides?: Partial<Record<Action, Access>>;
  approval?: WriteCommand;
}

interface WriteTarget {
  board: string;
  blockId: string;
  revision: string;
  operationId: string;
}

export interface StatusCommand extends WriteTarget {
  action: 'complete' | 'reopen';
}
export interface MoveCommand extends WriteTarget {
  action: 'move';
  destination: string;
}
export interface CreateCommand extends WriteTarget {
  action: 'create';
  destination: string;
  title: string;
}
export interface EditCommand extends WriteTarget {
  action: 'edit';
  expectedTitle: string;
  title: string;
}
export interface ArchiveCommand extends WriteTarget {
  action: 'archive';
}
export interface RestoreCommand extends WriteTarget {
  action: 'restore';
  destination: string;
}
export type WriteCommand =
  StatusCommand | MoveCommand | CreateCommand | EditCommand | ArchiveCommand | RestoreCommand;
export type Request = { board: string; action: 'list' } | WriteCommand;

function defaultAccess(profile: Policy['profile'], action: Action): Access {
  if (action === 'list' || profile === 'autonomous') return 'allow';
  // The adapter cannot establish direct user intent, so creation is proactive.
  if (action === 'create' && profile === 'advisor') return 'deny';
  return 'confirm';
}

function validateBlockId(blockId: string) {
  if (
    typeof blockId !== 'string' ||
    !/^[A-Za-z0-9-]{1,128}$/.test(blockId) ||
    blockId in Object.prototype
  )
    throw Error('Expected canonical block ID');
}

// Control characters split lines and unpaired surrogates cannot round-trip through UTF-8.
function singleLine(value: string) {
  return (
    typeof value === 'string' &&
    !!value &&
    value.trim() === value &&
    !/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(value)
  );
}

function validateTitle(title: string) {
  if (!singleLine(title) || /%%|<br\b|(?:^|\s)\^\S|\]\s*(?:\(|\[)/i.test(title))
    throw Error('Expected single-line card title');
}

/** Require one ordinary line and a new, explicit Markdown identity. */
export function validateCreateFields({
  blockId,
  destination,
  title,
}: Pick<CreateCommand, 'blockId' | 'destination' | 'title'>) {
  validateBlockId(blockId);
  if (!singleLine(destination)) throw Error('Expected destination list');
  validateTitle(title);
}

/** An ordinary edit must support both the previous title and its proposed replacement. */
export function validateEditFields({
  blockId,
  expectedTitle,
  title,
}: Pick<EditCommand, 'blockId' | 'expectedTitle' | 'title'>) {
  validateBlockId(blockId);
  validateTitle(expectedTitle);
  validateTitle(title);
}

/** Restoring an archived card requires an explicit, exact list title on its owning board. */
export function validateArchiveFields(
  request:
    | Pick<ArchiveCommand, 'action' | 'blockId'>
    | Pick<RestoreCommand, 'action' | 'blockId' | 'destination'>
) {
  validateBlockId(request.blockId);
  if (request.action === 'restore' && !singleLine(request.destination))
    throw Error('Expected destination list');
}

/** Only use policy supplied by the trusted local adapter. An agent cannot assert user intent. */
export function authorize(policy: Policy, request: Request) {
  if (
    !policy ||
    !request ||
    typeof policy.actor !== 'string' ||
    !policy.actor.trim() ||
    !['advisor', 'assistant', 'autonomous'].includes(policy.profile) ||
    !Array.isArray(policy.boards) ||
    !policy.boards.includes(request.board)
  )
    throw Error('Scope denied');
  if (!actions.includes(request.action)) throw Error('Unsupported action');
  // Never let a malformed restriction silently inherit an autonomous grant.
  const overrides = policy.overrides;
  if (
    overrides !== undefined &&
    (!overrides ||
      typeof overrides !== 'object' ||
      Array.isArray(overrides) ||
      Object.entries(overrides).some(
        ([action, access]) =>
          !actions.some((name) => name === action) || !['allow', 'deny', 'confirm'].includes(access)
      ))
  )
    throw Error('Invalid policy overrides');
  const access =
    policy.overrides?.[request.action] ?? defaultAccess(policy.profile, request.action);
  if (access === 'deny') throw Error('Operation denied');
  if (request.action === 'list') {
    if (access !== 'allow') throw Error('Read denied');
    return;
  }
  if (
    ![request.blockId, request.revision, request.operationId].every(
      (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 128
    )
  )
    throw Error('Expected card, revision and operation ID');
  if (
    request.action === 'move' &&
    (typeof request.destination !== 'string' ||
      !request.destination.trim() ||
      /[\r\n]/.test(request.destination))
  )
    throw Error('Expected destination list');
  if (request.action === 'create') validateCreateFields(request);
  if (request.action === 'edit') validateEditFields(request);
  if (request.action === 'archive' || request.action === 'restore') validateArchiveFields(request);
  if (access === 'allow') return;
  const approved = policy.approval;
  if (
    access !== 'confirm' ||
    !approved ||
    approved.board !== request.board ||
    approved.action !== request.action ||
    approved.blockId !== request.blockId ||
    approved.revision !== request.revision ||
    approved.operationId !== request.operationId ||
    ((request.action === 'move' || request.action === 'create' || request.action === 'restore') &&
      (!('destination' in approved) || approved.destination !== request.destination)) ||
    ((request.action === 'create' || request.action === 'edit') &&
      (!('title' in approved) || approved.title !== request.title)) ||
    (request.action === 'edit' &&
      (approved.action !== 'edit' || approved.expectedTitle !== request.expectedTitle))
  )
    throw Error('Requires trusted approval');
}
