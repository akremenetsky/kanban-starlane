import { trackedMinutes } from './days.js';

interface EventStamp {
  type: string;
  at: string;
}

/** Pair explicit timer events in history order, ignoring status and lane changes. */
export function timerState(events: readonly EventStamp[]) {
  const intervals: { start: number; end: number }[] = [];
  let running: number | undefined;
  let invalid = false;
  for (const event of events) {
    if (event.type !== 'timer-start' && event.type !== 'timer-stop') continue;
    const at = Date.parse(event.at);
    if (
      !Number.isFinite(at) ||
      new Date(event.at.slice(0, 10) + 'T00:00:00Z').toJSON()?.slice(0, 10) !==
        event.at.slice(0, 10) ||
      event.at.slice(11, 13) > '23' ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(event.at)
    ) {
      invalid = true;
      running = undefined;
      continue;
    }
    if (event.type === 'timer-start') {
      if (running !== undefined) invalid = true;
      running = at;
    } else {
      if (running === undefined || at < running) invalid = true;
      else intervals.push({ start: running, end: at });
      running = undefined;
    }
  }
  return { intervals, running, invalid };
}

/** Union finished work across distinct cards within a half-open reporting window. */
export function reviewTimers(
  histories: readonly (readonly EventStamp[] | undefined)[],
  window: { start: number; end: number }
) {
  const intervals: { start: number; end: number }[] = [];
  let missing = 0,
    invalid = 0,
    unfinished = 0;
  for (const events of histories) {
    const timer = timerState(events ?? []);
    if (timer.invalid) invalid++;
    if (timer.running !== undefined && timer.running < window.end) unfinished++;
    const before = intervals.length;
    for (const segment of timer.intervals) {
      if (segment.start >= window.end || segment.end < window.start) continue;
      if (segment.end === window.start && segment.start < window.start) continue;
      intervals.push(segment);
    }
    if (intervals.length === before) missing++;
  }
  const minutes = intervals.length ? trackedMinutes(intervals, window) : undefined;
  return { minutes, missing, unfinished, invalid };
}

/** Elapsed clock time without wrapping after 24 hours. */
export function elapsedClock(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((v) => String(v).padStart(2, '0'))
    .join(':');
}
