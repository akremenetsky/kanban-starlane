import { compileSettings } from 'src/state/compileSettings';
import { describe, expect, it } from 'vitest';

const defaults = { dateFormat: 'YYYY-MM-DD', timeFormat: 'HH:mm' };

describe('compileSettings', () => {
  it('fills defaults when nothing is set', () => {
    const s = compileSettings([], {}, defaults);

    expect(s).toMatchObject({
      'kanban-starlane': 'board',
      'date-format': 'YYYY-MM-DD',
      'date-display-format': 'YYYY-MM-DD',
      'date-time-display-format': 'YYYY-MM-DD HH:mm',
      'archive-date-format': 'YYYY-MM-DD HH:mm',
      'date-syntax': 'trigger',
      'date-trigger': '@',
      'time-trigger': '@@',
      'inline-metadata-position': 'body',
      'date-position': 'footer',
      'quick-actions': ['done', 'date', 'next-lane'],
      'show-add-list': true,
      'show-filter': true,
      'show-planning': true,
      'tag-action': 'obsidian',
      'tag-colors': [],
    });
  });

  it('prefers earlier board layers, then global settings', () => {
    const s = compileSettings(
      [{ 'date-format': 'DD.MM' }, { 'date-format': 'ignored', 'time-format': 'h a' }],
      { 'time-format': 'ignored', 'date-trigger': '!' },
      defaults
    );

    expect(s['date-format']).toBe('DD.MM');
    expect(s['time-format']).toBe('h a');
    expect(s['date-trigger']).toBe('!');
    expect(s['date-time-display-format']).toBe('DD.MM h a');
  });

  it('turns daily note links off for tag dates', () => {
    const global = { 'link-date-to-daily-note': true };

    expect(compileSettings([], global, defaults)['link-date-to-daily-note']).toBe(true);
    expect(
      compileSettings([{ 'date-syntax': 'tag' }], global, defaults)['link-date-to-daily-note']
    ).toBe(false);
  });

  it('keeps explicit false for boolean settings with a true default', () => {
    expect(compileSettings([{ 'show-search': false }], {}, defaults)['show-search']).toBe(false);
    expect(compileSettings([], { 'show-filter': false }, defaults)['show-filter']).toBe(false);
  });

  it('reads the legacy move-dates toggle as the date position, layer by layer', () => {
    const position = (layers: object[], global: object = {}) =>
      compileSettings(layers, global, defaults)['date-position'];

    expect(position([{ 'move-dates': true }])).toBe('footer');
    expect(position([{ 'move-dates': false }])).toBe('body');
    expect(position([{ 'date-position': 'both', 'move-dates': false }])).toBe('both');
    // A board's own legacy value beats the global setting, and the global legacy value applies.
    expect(position([{ 'move-dates': false }], { 'date-position': 'footer' })).toBe('body');
    expect(position([], { 'move-dates': false })).toBe('body');
    expect(position([{}], { 'date-position': 'both' })).toBe('both');
  });

  it('keeps only known quick actions, once each, in panel order, at most five', () => {
    const actions = (value: unknown) =>
      compileSettings([{ 'quick-actions': value as never }], {}, defaults)['quick-actions'];

    expect(actions(['unknown', 'timer', 'date', 'done', 'date'])).toEqual([
      'done',
      'date',
      'timer',
    ]);
    expect(
      actions(['duplicate', 'archive', 'note', 'move-to-lane', 'next-lane', 'date', 'done'])
    ).toEqual(['done', 'date', 'next-lane', 'move-to-lane', 'note']);
    expect(actions('done')).toEqual(['done', 'date', 'next-lane']);
    expect(actions([])).toEqual([]);
  });
});
