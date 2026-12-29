import { browser, expect } from '@wdio/globals';
import type KanbanPlugin from 'src/plugin/KanbanPlugin';

import { readPlanning } from '../../../packages/core/src/planning';
import { plan, setupGoal, showGoal } from '../goalActivity';
import { cls, expectEventually, resetWorkspace, waitForFile } from '../helpers';

it('lists direct children separately and excludes the entire subtree when reparenting', async () => {
  await resetWorkspace();
  await setupGoal([]);
  await browser.executeObsidian(async ({ app }) => {
    const store = (app.plugins.plugins['kanban-starlane'] as KanbanPlugin).planning;
    const root = store.data.goals[0];
    await store.save({
      ...store.data,
      goals: [
        root,
        {
          ...root,
          id: 'q',
          outcome: 'Quarterly adoption',
          parentId: 'g',
          metric: { kind: 'numeric', start: 0, target: 10, unit: 'teams' },
          measurements: [{ day: '2020-01-02', value: 7 }],
        },
        { ...root, id: 'm', outcome: 'Monthly survey', parentId: 'q' },
        { ...root, id: 'new', outcome: 'Research' },
      ],
    });
  });
  await showGoal();
  await browser.$(cls('planning-new')).click();
  await expectEventually(() => browser.$(cls('planning-outcome')).getValue(), '');
  expect(await browser.$$('select[name="parent"] option').length).toBe(5);
  await browser.$(cls('planning-form') + ' button[type="button"]').click();
  const article = cls('planning-grid') + ' article';
  const root = browser.$(article);
  const children = root.$('ul');
  await expectEventually(() => children.getText(), 'Quarterly adoption · Active');
  expect(await root.$('b').getText()).toBe('0 / 5 Total events');
  expect(await browser.$(article + ':nth-child(2) b').getText()).toContain('7 teams');
  await root.$('button').click();
  const select = browser.$('select[name="parent"]');
  expect(await select.$$('option').map((o) => o.getAttribute('value'))).toEqual(['', 'new']);
  await select.selectByAttribute('value', 'new');
  const save = browser.$(cls('planning-save'));
  await save.scrollIntoView({ block: 'center' });
  await save.waitForStable();
  await save.click();
  const data = readPlanning(
    await waitForFile(plan, (md) => readPlanning(md, true).goals[0].parentId === 'new'),
    true
  );
  expect(data.goals[1].measurements).toEqual([{ day: '2020-01-02', value: 7 }]);
  await expectEventually(
    async () => (await root.getText()).includes('Parent goal · Research'),
    true
  );
  await expectEventually(
    () => browser.$(article + ':nth-child(4) ul').getText(),
    'Interviews · Active'
  );
});
