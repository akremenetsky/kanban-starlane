import { browser, expect } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import { readPlanning } from '../../../packages/core/src/planning';
import { plan, showGoal } from '../goalActivity';
import { cls, expectEventually, readFile, resetWorkspace, waitForFile } from '../helpers';

it('keeps an unscored goal intact and requires an explanation when recording a zero score', async () => {
  await resetWorkspace();
  await browser.executeObsidian(async ({ app }) => {
    const store = (app.plugins.plugins['kanban-starlane'] as KanbanPlugin).planning;
    Object.defineProperty(store, 'today', { value: '2027-02-01' });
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
          metric: { kind: 'numeric', start: 0, target: 10, unit: 'teams', linear: true },
          measurements: [{ day: '2027-01-12', value: 4 }],
        },
      ],
    });
  });
  const original = await readFile(plan);
  await showGoal();
  const goal = browser.$(cls('planning-grid') + ' article');
  await expectEventually(async () => (await goal.getText()).includes('Review overdue'), true);
  await goal.$('button').click();
  const confidence = browser.$('select[name="confidence"]');
  const score = browser.$('input[name="score"]');
  const reason = browser.$('input[name="reason"]');
  const save = browser.$(cls('planning-save'));
  await score.setValue('0');
  await save.scrollIntoView({ block: 'center' });
  await save.waitForStable();
  await save.click();
  await expectEventually(
    () => reason.getProperty('validationMessage'),
    'Explain the score or decision.'
  );
  expect(await readFile(plan)).toBe(original);
  expect(await confidence.getValue()).toBe('');
  await browser.$(cls('planning-outcome')).setValue('Trial adoption');
  await browser.$('input[name="target"]').setValue('12');
  await confidence.selectByAttribute('value', 'low');
  await browser.$('option[value="dropped"]').parentElement().selectByAttribute('value', 'dropped');
  await reason.setValue('Trial ended');
  await save.scrollIntoView({ block: 'center' });
  await save.click();
  const data = readPlanning(await waitForFile(plan, (md) => md.includes('Trial ended')), true);
  expect(data.goals[0]).toEqual({
    ...readPlanning(original, true).goals[0],
    outcome: 'Trial adoption',
    metric: { kind: 'numeric', start: 0, target: 12, unit: 'teams', linear: true },
    status: 'dropped',
    confidence: 'low',
    review: { score: 0, reason: 'Trial ended' },
  });
  await expectEventually(async () => (await goal.getText()).includes('Score (0–1) · 0'), true);
  expect(await goal.getText()).toContain('Confidence · Low');
  expect(await goal.getText()).not.toContain('Review overdue');
  await goal.$('button').click();
  expect(await browser.$('select[name="confidence"]').getValue()).toBe('low');
  expect(await browser.$('input[name="score"]').getValue()).toBe('0');
  expect(await browser.$('input[name="reason"]').getValue()).toBe('Trial ended');
});
