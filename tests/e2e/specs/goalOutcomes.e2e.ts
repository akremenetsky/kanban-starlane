import { browser, expect } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import { readPlanning } from '../../../packages/core/src/planning';
import { plan, showGoal } from '../goalActivity';
import { cls, expectEventually, resetWorkspace, waitForFile } from '../helpers';

it('shows maintenance bounds and preserves the milestone date on review edits', async () => {
  await resetWorkspace();
  await browser.executeObsidian(async ({ app }) => {
    const store = (app.plugins.plugins['kanban-starlane'] as KanbanPlugin).planning;
    await store.setup('Activity', true);
    const common = { areaId: 'product', period: { start: '2025-01-01' }, measurements: [] };
    await store.save({
      ...store.data,
      areas: [{ id: 'product', name: 'Product', color: '#4285de', icon: '✦' }],
      goals: [
        {
          ...common,
          id: 'rating',
          outcome: 'Feedback',
          status: 'maintenance',
          metric: { kind: 'maintenance', min: 3, max: 5 },
        },
        {
          ...common,
          id: 'release',
          outcome: 'Publish',
          status: 'achieved',
          metric: { kind: 'milestone', achievedOn: '2025-02-10' },
          review: { reason: 'Published.' },
        },
      ],
    });
  });
  await showGoal();
  const goal = (i: number) => browser.$$(cls('planning-grid') + ' article')[i];
  const save = async () => {
    const button = browser.$(cls('planning-save'));
    await button.scrollIntoView({ block: 'center' });
    await button.waitForStable();
    await button.click();
    await browser.$(cls('planning-new')).waitForDisplayed();
  };
  await expectEventually(
    async () => (await goal(0).getText()).includes('Minimum 3 · Maximum 5'),
    true
  );
  expect(await goal(0).getText()).toContain('No measurement in this period');
  for (const [value, state] of [
    ['5', 'In range'],
    ['2.5', 'Outside range'],
  ]) {
    await goal(0).$('button').click();
    expect(await browser.$('input[name="unit"]').getValue()).toBe('');
    await browser.$('input[name="measurement"]').setValue(value);
    await save();
    await expectEventually(async () => (await goal(0).getText()).includes(state), true);
    expect(await goal(0).$('progress').isExisting()).toBe(false);
  }
  expect(await goal(1).getText()).toContain('Achieved on · 2025-02-10');
  await goal(1).$('button').click();
  await browser.$('input[name="reason"]').setValue('Confirmed publication');
  await save();
  const saved = readPlanning(
    await waitForFile(plan, (md) => md.includes('Confirmed publication')),
    true
  );
  expect(saved.goals[0].metric).toEqual({ kind: 'maintenance', min: 3, max: 5 });
  expect(saved.goals[0].measurements.map((m) => m.value)).toEqual([5, 2.5]);
  expect(saved.goals[1].metric).toEqual({ kind: 'milestone', achievedOn: '2025-02-10' });
});
