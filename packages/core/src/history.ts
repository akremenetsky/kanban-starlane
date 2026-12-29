import { statusEvent } from './cards.js';

/** What happened to a card. Lane titles are stored as they were at that moment. */
export type CardEventType =
  | 'created'
  | 'edited'
  | 'moved'
  | 'checked'
  | 'unchecked'
  | 'archived'
  | 'restored'
  | 'timer-start'
  | 'timer-stop';

export interface CardEvent {
  /** Local time with UTC offset, e.g. `2026-09-26T10:31:05+03:00`. */
  at: string;
  type: CardEventType;
  /** Optional attribution and retry identity from the standalone adapter. */
  actor?: string;
  operationId?: string;
  /** `created`, `archived`, `restored`: the lane of the card. */
  lane?: string;
  /** `moved`: the lanes it moved between. */
  from?: string;
  to?: string;
  /** `moved` from another board: that board's path. */
  board?: string;
  /** `checked`: the status character (`x`, `/`, ...). */
  mark?: string;
}

interface Snapshot {
  laneId?: string;
  laneTitle?: string;
  mark: string;
  text: string;
}

/** Compare one matched card. An absent lane denotes the archive. */
export function cardEvents(
  before: Snapshot | undefined,
  after: Snapshot,
  at: string,
  arrived = false
): CardEvent[] {
  if (!before)
    return arrived || after.laneId === undefined
      ? []
      : [{ at, type: 'created', lane: after.laneTitle }];
  const events: CardEvent[] = [];
  const archived = before.laneId !== undefined && after.laneId === undefined;
  if (archived) events.push({ at, type: 'archived', lane: before.laneTitle });
  else if (before.laneId === undefined && after.laneId !== undefined)
    events.push({ at, type: 'restored', lane: after.laneTitle });
  else if (before.laneId !== after.laneId)
    events.push({ at, type: 'moved', from: before.laneTitle, to: after.laneTitle });

  // Archiving and Tasks completion can add dates to the text.
  if (before.mark !== after.mark) events.push(statusEvent(at, after.mark));
  else if (!archived && before.text !== after.text) events.push({ at, type: 'edited' });
  return events;
}
