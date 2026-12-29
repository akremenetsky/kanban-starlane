import { browser, expect } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import { readPlanning } from '../../../packages/core/src/planning';
import { plan, setupGoal, showGoal } from '../goalActivity';
import { cls, expectEventually, resetWorkspace, waitForFile } from '../helpers';

it('previews the default period and saves an override reusing an existing area', async () => {
  await resetWorkspace();
  await setupGoal([]);
  await browser.executeObsidian(({ app }) => {
    const plugin = app.plugins.plugins['kanban-starlane'] as KanbanPlugin;
    plugin.settings['planning-period'] = 'half-year';
    Object.defineProperty(plugin.planning, 'today', { value: '2028-02-18' });
  });
  await showGoal();
  await browser.$(cls('planning-new')).click();
  const preview = browser.$(cls('planning-form') + ' output');
  await expectEventually(() => preview.getText(), '2028-01-01 — 2028-06-30');
  const period = browser.$('option[value="quarter"]').parentElement();
  await period.selectByAttribute('value', 'custom');
  await expectEventually(() => preview.getText(), '');
  const end = browser.$('input[name="end"]');
  expect(await end.getAttribute('min')).toBe('2028-02-18');
  await browser.execute(() => {
    const input = document.querySelector<HTMLInputElement>('input[name="end"]');
    input.value = '2028-02-17';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  expect(
    await browser.execute(
      () => document.querySelector<HTMLInputElement>('input[name="end"]').validity.rangeUnderflow
    )
  ).toBe(true);
  await expectEventually(() => preview.getText(), '');
  await browser.$(cls('planning-outcome')).setValue('Conversions');
  await period.selectByAttribute('value', 'month');
  await expectEventually(() => preview.getText(), '2028-02-01 — 2028-02-29');
  const save = browser.$(cls('planning-save'));
  await save.scrollIntoView({ block: 'center' });
  await save.waitForStable();
  await save.click();
  const data = readPlanning(await waitForFile(plan, (md) => md.includes('Conversions')), true);
  expect(data.areas).toHaveLength(1);
  expect(data.goals[0].period).toEqual({ start: '2020-01-01' });
  expect(data.goals[1].areaId).toBe('a');
  expect(data.goals[1].period).toEqual({ start: '2028-02-01', end: '2028-02-29' });
  await expectEventually(
    async () => browser.$$(cls('planning-grid') + ' circle[fill="#4285de"]').length,
    2
  );
  await browser.$(cls('planning-new')).click();
  await expectEventually(() => preview.getText(), '2028-01-01 — 2028-06-30');
});
