import { browser, expect } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import { readPlanning } from '../../../packages/core/src/planning';
import { plan, showGoal } from '../goalActivity';
import { cls, expectEventually, readFile, resetWorkspace, waitForFile } from '../helpers';

it('shows the latest readings first without sorting the saved record and rejects a zero denominator', async () => {
  await resetWorkspace();
  await browser.executeObsidian(async ({ app }) => {
    const store = (app.plugins.plugins['kanban-starlane'] as KanbanPlugin).planning;
    Object.defineProperty(store, 'today', { value: '2027-01-15' });
    await store.setup('Activity', true);
    await store.save({
      ...store.data,
      areas: [{ id: 'a', name: 'Product', icon: '✦', color: '#4285de' }],
      goals: [
        {
          id: 'g',
          areaId: 'a',
          outcome: 'Adoption',
          status: 'active',
          period: { start: '2027-01-01', end: '2027-01-31' },
          metric: { kind: 'numeric', start: 0, target: 10, unit: 'kg' },
          measurements: [
            { day: '2027-01-12', value: 4 },
            { day: '2027-01-03', value: 1 },
            { day: '2027-01-12', value: 5 },
          ],
        },
      ],
    });
  });
  const original = await readFile(plan);
  await showGoal();
  const goal = browser.$(cls('planning-grid') + ' article');
  await goal.$('button').click();
  const target = browser.$('input[name="target"]');
  await target.setValue('0');
  const save = browser.$(cls('planning-save'));
  await save.scrollIntoView({ block: 'center' });
  await save.waitForStable();
  await save.click();
  await expectEventually(
    () => target.getProperty('validationMessage'),
    'Target must differ from baseline.'
  );
  expect(await readFile(plan)).toBe(original);
  await target.setValue('10');
  await browser.$('input[name="measurement"]').setValue('6');
  await save.scrollIntoView({ block: 'center' });
  await save.click();
  const saved = readPlanning(await waitForFile(plan, (md) => md.includes('2027-01-15')), true);
  expect(saved.goals[0].measurements.map((m) => m.value)).toEqual([4, 1, 5, 6]);
  await expectEventually(() => goal.$('summary').getText(), 'Measurements · 2027-01-15');
  await goal.$('summary').click();
  await expectEventually(
    () => goal.$$('details p').map((el) => el.getText()),
    ['2027-01-15 · 6 kg', '2027-01-12 · 5 kg', '2027-01-12 · 4 kg', '2027-01-03 · 1 kg']
  );
});
