import { currentPlacement } from '../cardIdentity.js';
import { reservedBlockIds } from '../creation.js';
import {
  CardEvent,
  CardHistory,
  HistoryData,
  appendCardEvent,
  eventTimestamp,
} from '../history.js';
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
    const at = eventTimestamp(event.at);
    if (!Number.isFinite(at)) {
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

/** The event reference distinguishes restarts even when their timestamps are identical. */
export function lastTimerEvent(events: readonly CardEvent[]): CardEvent | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i];
    if (event.type === 'timer-start' || event.type === 'timer-stop') return event;
  }
  return null;
}

interface TimerIntent {
  running: boolean;
  at: string;
  enabled: boolean;
  expectedTimer?: CardEvent | null;
}

/** Apply an explicit start or stop to one live card, allocating its first ID only on success. */
export function setCardTimer<P extends { item: { id: string; data: { blockId?: string } } }>(
  placements: readonly P[],
  expected: P['item'],
  data: HistoryData,
  intent: TimerIntent,
  allocate: (used: Set<string>) => string
): { placement: P; blockId: string; history: CardHistory } | undefined {
  if (intent.enabled !== true || data.historyRaw !== undefined) return;
  if (typeof intent.running !== 'boolean' || typeof intent.at !== 'string') return;
  const at = eventTimestamp(intent.at);
  if (!Number.isFinite(at)) return;
  const placement = currentPlacement(placements, expected);
  if (!placement) return;
  let blockId = placement.item.data.blockId;
  const history = data.history ?? {};
  const events =
    blockId && Object.prototype.hasOwnProperty.call(history, blockId) ? history[blockId] : [];
  if (intent.expectedTimer !== undefined && intent.expectedTimer !== lastTimerEvent(events)) return;
  const { running } = timerState(events);
  if (intent.running === (running !== undefined) || (running !== undefined && at < running)) return;

  if (!blockId) {
    const ids = new Set<string>();
    for (const { item } of placements) if (item.data.blockId) ids.add(item.data.blockId);
    blockId = allocate(reservedBlockIds(ids, history, data.relations, data.epics));
  }
  const event: CardEvent = { at: intent.at, type: intent.running ? 'timer-start' : 'timer-stop' };
  return {
    placement,
    blockId,
    history: { ...history, [blockId]: appendCardEvent(events, event) },
  };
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
