import { browser, expect } from '@wdio/globals';

import { plan, setupGoal, showGoal } from '../goalActivity';
import { cls, expectEventually, readFile, resetWorkspace, waitForFile } from '../helpers';

it('requires whole positive weekly and cumulative targets but accepts fractional measurements', async () => {
  await resetWorkspace();
  await setupGoal([]);
  await showGoal();
  const original = await readFile(plan);
  await browser.$(cls('planning-new')).click();
  await browser.$(cls('planning-outcome')).setValue('Launches');
  const metric = browser.$('option[value="cumulative"]').parentElement();
  const target = browser.$('input[name="target"]');
  const valid = async () =>
    browser.execute((el) => (el as HTMLInputElement).checkValidity(), await target.getElement());
  await target.setValue('0.5');
  expect(await valid()).toBe(true);
  for (const kind of ['weekly', 'cumulative']) {
    await metric.selectByAttribute('value', kind);
    await target.setValue('0');
    await expectEventually(valid, false);
    await target.setValue('1.5');
    expect(await valid()).toBe(false);
    expect(await readFile(plan)).toBe(original);
  }
  await target.setValue('4');
  expect(await valid()).toBe(true);
  const save = browser.$(cls('planning-save'));
  await save.scrollIntoView({ block: 'center' });
  await save.waitForStable();
  await save.click();
  await waitForFile(plan, (md) => md.includes('Launches'));
  await expectEventually(
    async () => (await browser.$(cls('planning-grid')).getText()).includes('0 / 4 Total events'),
    true
  );
});
