export type PeriodKind = 'week' | 'month' | 'quarter' | 'half-year' | 'year' | 'custom' | 'open';
export interface Period {
  start: string;
  end?: string;
}
const ms = 86400000;

// ISO civil dates use UTC solely for calendar arithmetic, including across DST.
export function ordinal(day: string): number {
  const at = Date.parse(day + 'T00:00:00Z');
  if (!Number.isFinite(at) || new Date(at).toISOString().slice(0, 10) !== day)
    throw new RangeError('Invalid calendar day');
  return at / ms;
}

export function localDay(timestamp: number, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(timestamp);
  const value = (part: string) => parts.find((p) => p.type === part)?.value;
  return [value('year'), value('month'), value('day')].join('-');
}

function iso(index: number) {
  const day = new Date(index * ms).toISOString().slice(0, 10);
  ordinal(day);
  return day;
}

export function weekOf(index: number, weekStart: number) {
  if (!Number.isInteger(weekStart) || weekStart < 0 || weekStart > 6)
    throw new RangeError('Invalid week start');
  return index - ((new Date(index * ms).getUTCDay() - weekStart + 7) % 7);
}

export function period(
  kind: PeriodKind,
  anchor: string,
  { weekStart = 1, end }: { weekStart?: number; end?: string } = {}
): Period {
  const day = ordinal(anchor);
  if (kind === 'open') return { start: anchor };
  if (kind === 'custom') {
    if (!end || ordinal(end) < day) throw new RangeError('Invalid period end');
    return { start: anchor, end };
  }
  if (kind === 'week') {
    const start = weekOf(day, weekStart);
    return { start: iso(start), end: iso(start + 6) };
  }
  const span = { month: 1, quarter: 3, 'half-year': 6, year: 12 }[kind];
  const date = new Date(day * ms);
  date.setUTCMonth(Math.floor(date.getUTCMonth() / span) * span, 1);
  const start = iso(date.getTime() / ms);
  date.setUTCMonth(date.getUTCMonth() + span, 0);
  return { start, end: iso(date.getTime() / ms) };
}
