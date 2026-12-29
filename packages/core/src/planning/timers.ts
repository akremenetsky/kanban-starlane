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
