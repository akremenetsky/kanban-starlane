import { moment } from './moment';

export interface RecommendationData {
  source: string;
  scope: string;
  updated: string;
  expires: string;
  expiresAt: number;
  body: string;
}

function instant(value: string) {
  if (!/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return NaN;
  return moment(value, moment.ISO_8601, true).valueOf();
}

/** A deliberately small plain-text format. A note can never trigger actions. */
export function readRecommendation(
  note: string,
  scope: string,
  now = Date.now()
): RecommendationData | undefined {
  if (note.length > 16000) return;
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(note.replace(/\r\n/g, '\n'));
  if (!match) return;
  const body = match[2].trim();
  if (!body) return;
  const fields = new Map<string, string>();
  for (const line of match[1].split('\n')) {
    const row = /^(source|scope|updated|expires):\s*(.+)$/.exec(line);
    if (!row || fields.has(row[1])) return;
    fields.set(row[1], row[2].trim());
  }
  const source = fields.get('source'),
    updated = fields.get('updated'),
    expires = fields.get('expires');
  if (!source || !updated || !expires || fields.get('scope') !== scope) return;
  // The browser cannot parse every ISO date accepted by Moment.
  const expiresAt = instant(expires);
  if (!(instant(updated) <= now && expiresAt > now)) return;
  return { source, scope, updated, expires, expiresAt, body };
}
