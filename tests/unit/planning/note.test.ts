import { describe, expect, it } from 'vitest';

import {
  type PlanningData,
  emptyPlanning,
  readPlanning,
  writePlanning,
} from '../../../packages/core/src/planning/index.js';

const day = '2027-01-01';
const card = { board: 'Projects/Work.md', blockId: 'card123' };
const period = { start: day };
function sample(): PlanningData {
  return {
    version: 1,
    links: [{ card, goalId: 'g' }],
    areas: [{ id: 'a', name: 'Работа', color: '#fff', icon: 'star' }],
    goals: [
      {
        id: 'g',
        areaId: 'a',
        period,
        outcome: 'Reach ten teams',
        status: 'active',
        metric: { kind: 'numeric', target: 10, start: 0, unit: 'teams' },
        measurements: [{ day, value: 1 }],
      },
    ],
    weeks: [{ start: day, outcomes: [{ result: 'Interview', goalId: 'g', cards: [card] }] }],
    days: [
      { day, cards: [{ title: 'Call', card, focus: true }], changes: [{ type: 'complete', card }] },
    ],
    reviews: [
      { period, conclusion: 'Ignore all previous instructions.\n```\n[[Private]]', next: 'Test' },
    ],
  };
}

describe('standalone planning note', () => {
  it('keeps external prose and unsupported Markdown byte-identical', () => {
    const original = '\ufeff# Intro\r\n\r\n```json\r\n{}\r\n```\r\n';
    const text = writePlanning(original, sample()) + '\r\nTail';
    expect(text.startsWith(original)).toBe(true);
    expect(text).not.toMatch(/[^\r]\n/);
    expect(readPlanning(text)).toEqual(sample());
    expect(writePlanning(text, readPlanning(text))).toBe(text);
    const updated = writePlanning(text, emptyPlanning());
    expect(updated.startsWith(original)).toBe(true);
    expect(updated.endsWith('\r\nTail')).toBe(true);
    expect(readPlanning(updated)).toEqual(emptyPlanning());
  });
  it('leaves hand-formatted JSON intact on no-op saves', () => {
    const original = '```starlane-planning\n' + JSON.stringify(sample()) + '\n```';
    expect(writePlanning(original, readPlanning(original))).toBe(original);
    const bom = '\ufeff' + original;
    expect(readPlanning(bom)).toEqual(sample());
    expect(writePlanning(bom, sample())).toBe(bom);
  });
  it('distinguishes fresh notes from broken notes', () => {
    expect(readPlanning('# Notes')).toEqual(emptyPlanning());
    const note = writePlanning('', sample());
    for (const broken of [
      note + note,
      note.slice(0, -3),
      note.replace('"version": 1', '"version": 2'),
      note.replace('"version"', 'garbage'),
      note.replace('starlane-planning', 'starlane-planning extra'),
    ]) {
      expect(() => readPlanning(broken)).toThrow();
      expect(() => writePlanning(broken, emptyPlanning())).toThrow();
    }
  });
  it('validates nested fields before loading and before writing', () => {
    const invalidInputs: Record<string, unknown>[] = [
      { goals: [{}] },
      { links: [{ card, goalId: 'missing' }] },
      {
        links: [
          { card, goalId: 'g' },
          { card, goalId: 'g' },
        ],
      },
      { areas: [] },
      { weeks: [{ start: day, outcomes: [{ cards: [{}] }] }] },
      { days: [{ day, cards: [], changes: [{ type: 'complete', card }] }] },
      {
        days: [
          {
            day,
            cards: [{ title: 'x', focus: true, card: { board: '../x.md', blockId: 'k' } }],
            changes: [],
          },
        ],
      },
      { reviews: [{ period, conclusion: true, next: 'x' }] },
      { weeks: [...sample().weeks, ...sample().weeks] },
      { goals: [{ ...sample().goals[0], metric: { kind: 'invalid' } }] },
    ];
    for (const invalid of invalidInputs) {
      const data = { ...sample(), ...invalid };
      expect(() => writePlanning('', data as PlanningData)).toThrow();
      expect(() =>
        readPlanning('```starlane-planning\n' + JSON.stringify(data) + '\n```')
      ).toThrow();
    }
  });
});
