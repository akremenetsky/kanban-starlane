import { readRecommendation } from 'src/shared/recommendation';
import { describe, expect, it } from 'vitest';

const start = '2027-01-15T09:00:00Z';
const end = '2027-01-15T18:00:00Z';
const source = [
  '---',
  'source: Hermes',
  'scope: Boards/Work.md',
  'updated: ' + start,
  'expires: ' + end,
  '---',
  'Review <script> once',
  'One more detail',
].join('\n');
const now = Date.parse(start);
const scope = 'Boards/Work.md';
describe('recommendation note', () => {
  it('scopes by exact path and only shows in the current interval', () => {
    expect(readRecommendation(source, scope, now)).toMatchObject({
      source: 'Hermes',
      body: 'Review <script> once\nOne more detail',
    });
    expect(readRecommendation(source, 'Work.md', now)).toBeUndefined();
    expect(readRecommendation(source, 'planning', now)).toBeUndefined();
    expect(readRecommendation(source, scope, now - 1)).toBeUndefined();
    expect(readRecommendation(source, scope, Date.parse(end))).toBeUndefined();
  });
  it('uses the validated instant for expiry even for ISO week dates', () => {
    const weekly = source.replace(end, '2027-W02-5T18:00:00Z');
    expect(readRecommendation(weekly, scope, now)).toMatchObject({ expiresAt: Date.parse(end) });
    expect(readRecommendation(weekly, scope, Date.parse(end))).toBeUndefined();
  });
  it('rejects malformed notes and ambiguous scopes', () => {
    for (const invalid of [
      source.replace('Hermes', ''),
      source.replace(end, 'tomorrow'),
      source.replace(end, '2027-02-30T10:00:00Z'),
      source.replace(end, '2027-01-15T18:00:00'),
      source.replace('source:', 'scope: planning\nsource:'),
      source.slice(0, source.indexOf('Review')),
    ])
      expect(readRecommendation(invalid, scope, now)).toBeUndefined();
  });
});
