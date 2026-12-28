import { ordinal } from './calendar.js';
import type { Goal } from './goals.js';

type Reading = Goal['measurements'][number];
export interface MeasurementChange {
  goalId: string;
  outcome: string;
  unit?: string;
  before?: Reading;
  after?: Reading;
  baseline: boolean;
  delta?: number;
}

/** Compare dated observations, retaining the last edit for each calendar day. */
export function measurementChanges(
  goals: readonly Goal[],
  period: { start: string; end: string },
  today: string
): MeasurementChange[] {
  if (ordinal(period.start) > ordinal(period.end)) throw Error('Invalid period');
  ordinal(today);
  const through = period.end < today ? period.end : today;
  if (through < period.start) return [];
  const rows: MeasurementChange[] = [];
  for (const { id, metric, period: span, measurements, outcome } of goals) {
    if (metric.kind !== 'numeric' && metric.kind !== 'maintenance') continue;
    const end = span.end && span.end < through ? span.end : through;
    if (span.start > end || end < period.start) continue;
    let previous: Reading | undefined, first: Reading | undefined, after: Reading | undefined;
    for (const sample of measurements) {
      if (sample.day < span.start || sample.day > end) continue;
      if (sample.day < period.start) {
        if (!previous || sample.day >= previous.day) previous = sample;
        continue;
      }
      if (!first || sample.day <= first.day) first = sample;
      if (!after || sample.day >= after.day) after = sample;
    }
    const initial =
      metric.kind === 'numeric' && span.start >= period.start
        ? { day: span.start, value: metric.start }
        : undefined;
    const before = previous ?? initial ?? (first?.day !== after?.day ? first : undefined);
    const delta =
      before && after ? Number((after.value - before.value).toPrecision(12)) : undefined;
    rows.push({
      goalId: id,
      outcome,
      unit: metric.unit,
      before,
      after,
      baseline: !!initial,
      delta,
    });
  }
  return rows;
}
