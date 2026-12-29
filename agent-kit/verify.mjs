const routines = ['Morning', 'Weekly focus', 'Weekly review', 'Period close'];
const text = (value) => typeof value === 'string' && value.trim().length > 0;
const unique = (values) => values.every(text) && new Set(values).size === values.length;

// UTC with whole seconds keeps verification independent of the machine's clock and locale.
function instant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value)) return;
  const date = new Date(value);
  if (Number.isFinite(date.getTime()) && date.toISOString() === value.slice(0, -1) + '.000Z')
    return date;
}

function localMinute(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const part = (name) => parts.find((p) => p.type === name).value;
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

function checkJob(job, routine, expected, at) {
  const issues = [];
  if (job.enabled === false) return ['paused'];
  if (job.enabled !== true) return ['unknown state'];
  if (job.private !== true || job.recipient !== expected.recipient)
    issues.push('check private recipient');
  if (
    job.verifiedInJob !== true ||
    job.profile !== expected.profile ||
    job.readOnly !== expected.readOnly ||
    !Array.isArray(job.sources) ||
    !unique(job.sources) ||
    job.sources.length !== expected.sources.length ||
    !job.sources.every((source) => expected.sources.includes(source))
  )
    issues.push('check scheduled access');
  const next = instant(job.nextRun);
  if (
    job.timeZone !== expected.timeZone ||
    !next ||
    next <= at ||
    next.getUTCSeconds() !== 0 ||
    localMinute(next, expected.timeZone) !== routine.nextLocal
  )
    issues.push('wrong next run');
  return issues;
}

/** Compare a redacted snapshot only. No job control, provider access or live verification. */
export function inspectSetup({ expected, observed }) {
  const at = instant(observed.at);
  if (
    !at ||
    !['hermes', 'openclaw', 'generic'].includes(expected.provider) ||
    ![expected.workspace, expected.recipient, expected.timeZone].every(text) ||
    !['Advisor', 'Assistant', 'Autonomous'].includes(expected.profile) ||
    typeof expected.readOnly !== 'boolean' ||
    typeof expected.disconnect !== 'boolean' ||
    !Array.isArray(expected.sources) ||
    !unique(expected.sources) ||
    !Array.isArray(expected.routines) ||
    (expected.disconnect && expected.routines.length > 0) ||
    !unique(expected.routines.map((r) => r.key)) ||
    !expected.routines.every((r) => routines.includes(r.key) && text(r.nextLocal)) ||
    !Array.isArray(observed.jobs)
  )
    throw Error('Invalid setup snapshot');

  const issues = [];
  const requested = expected.routines.length > 0;
  if (observed.provider !== expected.provider) issues.push('check provider');
  if (expected.disconnect) {
    if (observed.access !== 'revoked') issues.push('verify revocation');
  } else if (observed.access === 'revoked') issues.push('access revoked');
  else if (requested && (observed.access !== 'verified' || !expected.sources.length))
    issues.push('verify access');
  if (requested) {
    if (observed.scheduler !== true) issues.push('scheduler unavailable');
    if (expected.provider === 'openclaw' && observed.gateway !== true)
      issues.push('Gateway unavailable');
    const receipt = observed.delivery;
    if (
      !text(expected.testId) ||
      receipt?.confirmed !== true ||
      receipt.private !== true ||
      receipt.recipient !== expected.recipient ||
      receipt.testId !== expected.testId
    )
      issues.push('verify test receipt');
  }
  // Inspect all secretary jobs for this workspace, including paused jobs and old recipients.
  const jobs = observed.jobs.filter((job) => job.workspace === expected.workspace);
  if (
    observed.inventoryComplete !== true ||
    observed.jobs.some((job) => !text(job.workspace)) ||
    !unique(jobs.map((job) => job.id)) ||
    jobs.some((job) => !routines.includes(job.key))
  )
    issues.push('check job inventory');
  for (const key of routines) {
    const routine = expected.routines.find((r) => r.key === key);
    const matches = jobs.filter((job) => job.key === key);
    if (matches.length > 1) issues.push(key + ': duplicate jobs');
    if (!routine) {
      if (matches.some((job) => job.enabled !== false)) issues.push(key + ': still enabled');
    } else if (!matches.length) issues.push(key + ': missing job');
    else if (matches.length === 1)
      for (const issue of checkJob(matches[0], routine, expected, at))
        issues.push(key + ': ' + issue);
  }
  return { asOf: observed.at, mode: requested && !issues.length ? 'consistent' : 'manual', issues };
}
