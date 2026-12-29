export type Action = 'list' | 'complete' | 'reopen';
export type Access = 'deny' | 'confirm' | 'allow';
export interface Policy {
  actor: string;
  boards: string[];
  profile: 'advisor' | 'assistant' | 'autonomous';
  overrides?: Partial<Record<Action, Access>>;
  approval?: StatusCommand;
}

export interface StatusCommand {
  action: 'complete' | 'reopen';
  board: string;
  blockId: string;
  revision: string;
  operationId: string;
}

export type Request = { board: string; action: 'list' } | StatusCommand;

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
  if (!['list', 'complete', 'reopen'].includes(request.action)) throw Error('Unsupported action');
  // Never let a malformed restriction silently inherit an autonomous grant.
  const overrides = policy.overrides;
  if (
    overrides !== undefined &&
    (!overrides ||
      typeof overrides !== 'object' ||
      Array.isArray(overrides) ||
      Object.entries(overrides).some(
        ([action, access]) =>
          !['list', 'complete', 'reopen'].includes(action) ||
          !['allow', 'deny', 'confirm'].includes(access)
      ))
  )
    throw Error('Invalid policy overrides');
  const access =
    policy.overrides?.[request.action] ??
    (request.action === 'list' || policy.profile === 'autonomous' ? 'allow' : 'confirm');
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
  if (access === 'allow') return;
  const approved = policy.approval;
  if (
    access !== 'confirm' ||
    !approved ||
    approved.board !== request.board ||
    approved.action !== request.action ||
    approved.blockId !== request.blockId ||
    approved.revision !== request.revision ||
    approved.operationId !== request.operationId
  )
    throw Error('Requires trusted approval');
}
