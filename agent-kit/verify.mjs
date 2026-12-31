const routines = ['Morning', 'Weekly focus', 'Weekly review', 'Period close'];
// Aliases are compared literally. Padding can make an active job look unrelated.
const text = (value) =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.trim() === value &&
  !/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(value);
const unique = (values) => values.every(text) && new Set(values).size === values.length;

// UTC with whole seconds keeps verification independent of the machine's clock and locale.
function instant(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value)) return;
  const date = new Date(value);
  if (Number.isFinite(date.getTime()) && date.toISOString() === value.slice(0, -1) + '.000Z')
    return date;
}

// Check the calendar fields without applying the local machine's time zone.
function calendarMinute(value) {
  return text(value) && !!instant(value + ':00Z');
}

function localClock(timeZone) {
  // A fixed UTC offset cannot describe the agreed zone across seasonal clock changes.
  if (/^[+-]/.test(timeZone)) throw Error('Invalid setup snapshot');
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
  } catch {
    throw Error('Invalid setup snapshot');
  }
}

function localMinute(date, clock) {
  const parts = clock.formatToParts(date);
  const part = (name) => parts.find((p) => p.type === name).value;
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

function checkJob(job, routine, expected, at, clock) {
  const issues = [];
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
    localMinute(next, clock) !== routine.nextLocal
  )
    issues.push('wrong next run');
  return issues;
}

/** Compare a redacted snapshot only. No job control, provider access or live verification. */
export function inspectSetup({ expected, observed }) {
  const at = instant(observed.at);
  if (
    !at ||
    !['hermes', 'openclaw', 'opencode', 'generic'].includes(expected.provider) ||
    ![expected.workspace, expected.recipient, expected.timeZone].every(text) ||
    !['Advisor', 'Assistant', 'Autonomous'].includes(expected.profile) ||
    typeof expected.readOnly !== 'boolean' ||
    typeof expected.disconnect !== 'boolean' ||
    !Array.isArray(expected.sources) ||
    !unique(expected.sources) ||
    !Array.isArray(expected.routines) ||
    (expected.disconnect && expected.routines.length > 0) ||
    !unique(expected.routines.map((r) => r.key)) ||
    !expected.routines.every((r) => routines.includes(r.key) && calendarMinute(r.nextLocal)) ||
    !Array.isArray(observed.jobs)
  )
    throw Error('Invalid setup snapshot');

  const clock = localClock(expected.timeZone);
  const issues = [];
  const requested = expected.routines.length > 0;
  const needsGrant = requested || expected.sources.length > 0;
  if (observed.provider !== expected.provider) issues.push('check provider');
  if (expected.disconnect) {
    if (observed.access !== 'revoked') issues.push('verify revocation');
  } else if (observed.access === 'revoked') issues.push('access revoked');
  else if (needsGrant && (!expected.sources.length || observed.access !== 'verified'))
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
    const unpaused = matches.filter((job) => job.enabled !== false);
    if (matches.length > 1) issues.push(key + ': duplicate jobs');
    if (!routine) {
      if (unpaused.length) issues.push(key + ': still enabled');
    } else if (!matches.length) issues.push(key + ': missing job');
    else if (!unpaused.length) issues.push(key + ': paused');
    else {
      // A duplicate must not mask an old recipient or a broader grant on another active job.
      const findings = new Set(
        unpaused.flatMap((job) => checkJob(job, routine, expected, at, clock))
      );
      for (const issue of findings) issues.push(key + ': ' + issue);
    }
  }
  return { asOf: observed.at, mode: requested && !issues.length ? 'consistent' : 'manual', issues };
}
