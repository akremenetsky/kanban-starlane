import { browser, expect } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import { plan, showGoal } from '../goalActivity';
import { cls, expectEventually, readFile, resetWorkspace } from '../helpers';

it('separates raw progress from the capped bar and compares pace only for bounded goals', async () => {
  await resetWorkspace();
  await browser.executeObsidian(async ({ app }) => {
    const store = (app.plugins.plugins['kanban-starlane'] as KanbanPlugin).planning;
    Object.defineProperty(store, 'today', { value: '2027-01-05' });
    await store.setup('Activity', true);
    const start = '2027-01-01';
    const goals = [0, 8.5, 9, 14].map((value, i) => ({
      id: 'g' + i,
      areaId: 'a',
      outcome: 'Reduce defects ' + i,
      status: 'active' as const,
      period: i === 3 ? { start } : { start, end: '2027-01-10' },
      metric: { kind: 'numeric' as const, start: 12, target: 2, unit: 'defects', linear: true },
      measurements: [
        { day: '2027-01-05', value },
        { day: '2027-01-06', value: 2 },
      ],
    }));
    await store.save({
      ...store.data,
      areas: [{ id: 'a', name: 'Product', color: '#4285de', icon: '✦' }],
      goals,
    });
  });
  const original = await readFile(plan);
  await showGoal();
  const cards = browser.$$(cls('planning-grid') + ' article');
  await expectEventually(() => cards[0].$('b').getText(), '0 defects · 120%');
  expect(await cards[0].$('progress').getProperty('value')).toBe(1);
  expect(await cards[0].getText()).toContain('On track');
  expect(await cards[1].getText()).toContain('Slightly behind');
  expect(await cards[2].getText()).toContain('Behind');
  const colors = await browser
    .$$(cls('goal-pace'))
    .map(async (el) => (await el.getCSSProperty('color')).value);
  expect(new Set(colors).size).toBe(3);
  expect(await cards[3].$('b').getText()).toBe('14 defects · -20%');
  expect(await cards[3].$('progress').getProperty('value')).toBe(0);
  expect(await cards[3].getText()).not.toMatch(/behind|on track/i);
  expect(await readFile(plan)).toBe(original);
});
