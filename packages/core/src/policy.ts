export type Action = 'list' | 'complete' | 'reopen';
export type Access = 'deny' | 'confirm' | 'allow';
export interface Policy {
  actor: string;
  boards: string[];
  profile: 'advisor' | 'assistant' | 'autonomous';
  overrides?: Partial<Record<Action, Access>>;
  approval?: {
    action: Action;
    board: string;
    blockId: string;
    revision: string;
    operationId: string;
  };
}
export type Request =
  | { board: string; action: 'list' }
  | {
      board: string;
      action: 'complete' | 'reopen';
      blockId: string;
      revision: string;
      operationId: string;
    };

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
      (v) => typeof v === 'string' && v.length > 0 && v.length <= 128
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
