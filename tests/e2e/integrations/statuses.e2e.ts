import { browser, expect } from '@wdio/globals';

import { card, expectEventually, openBoard, readFile, resetWorkspace } from '../helpers';

const path = 'Boards/Basic.md';
async function configure(type: string) {
  await browser.executeObsidian(async ({ app }, type) => {
    const tasks = (app as any).plugins.plugins['obsidian-tasks-plugin'];
    const settings = await tasks.loadData();
    settings.statusSettings.customStatuses = [
      { name: 'Delivered', symbol: 'D', nextStatusSymbol: ' ', type, availableAsCommand: false },
    ];
    await tasks.saveData(settings);
    await tasks.loadSettings();
  }, type);
}

it('reclassifies a live Tasks status across planning, blockers and epic progress', async () => {
  await resetWorkspace();
  await browser.executeObsidian(async ({ app, obsidian }, board) => {
    const plugins = (app as any).plugins.plugins;
    const tasks = plugins['obsidian-tasks-plugin'];
    if (!tasks?.apiV1) throw Error('Run with E2E_TASKS_DIR');
    await tasks.saveSettings();
    const store = plugins['kanban-starlane'].planning;
    const at = obsidian.moment().format('YYYY-MM-DDTHH:mm:ssZ');
    const fence = String.fromCharCode(96).repeat(3);
    const block = (name: string, value: unknown) =>
      '%% kanban-starlane:' +
      name +
      '\n' +
      fence +
      '\n' +
      JSON.stringify(value) +
      '\n' +
      fence +
      '\n%%\n\n';
    const sections =
      block('relations', { aaaaaa: [{ type: 'blocks', card: 'bbbbbb' }] }) +
      block('epics', { eeeeee: { color: 'green', cards: ['aaaaaa'] } }) +
      block('history', {
        aaaaaa: [
          { type: 'created', at, lane: 'Todo' },
          { type: 'checked', at, mark: 'D' },
        ],
      });
    await app.vault.process(app.vault.getFileByPath(board), (md) =>
      md
        .replace('[ ] First card', '[D] Design ^aaaaaa')
        .replace('Second card #tag', 'Build ^bbbbbb\n- [ ] Project ^eeeeee')
        .replace('%% kanban-starlane:settings', sections + '%% kanban-starlane:settings')
    );
    await store.setup('Status', true);
    const card = { board, blockId: 'aaaaaa' };
    await store.save({
      ...store.data,
      areas: [{ id: 'a', name: 'Product', color: '#4285de', icon: '✦' }],
      goals: [
        {
          id: 'g',
          areaId: 'a',
          outcome: 'Publish',
          period: { start: store.today },
          status: 'active',
          metric: { kind: 'numeric', start: 0, target: 5, unit: 'teams' },
          measurements: [],
        },
      ],
      links: [{ goalId: 'g', card, qualifies: true }],
      days: [{ day: store.today, cards: [{ card, title: 'Design', focus: true }], changes: [] }],
    });
    await store.setup('Status', false);
  }, path);
  await openBoard(path);
  const original = await readFile(path);
  async function verify(done: boolean, changes: string[]) {
    await expectEventually(
      () =>
        browser.executeObsidian(({ app }) => {
          const store = (app as any).plugins.plugins['kanban-starlane'].planning;
          return [
            store.activities().filter((a: any) => a.qualifies).length,
            store.data.days[0].changes.map((c: any) => c.type),
          ];
        }),
      [done ? 1 : 0, changes]
    );
    await expectEventually(
      async () => (await card(0, 'Build')).$('[data-chip="blocked"]').isExisting(),
      !done
    );
    await expectEventually(
      async () =>
        (await (await card(0, 'Project')).$('[data-chip="epic-progress"]').getText()).split(
          ' · '
        )[0],
      done ? '1 / 1' : '0 / 1'
    );
    const design = await card(0, 'Design');
    expect((await design.getAttribute('class')).split(' ').includes('is-complete')).toBe(done);
    expect(await design.$('[data-action="done"]').getAttribute('aria-pressed')).toBe(String(done));
    expect(await readFile(path)).toBe(original);
  }
  await verify(false, []);
  await configure('DONE');
  await verify(true, ['complete']);
  await configure('IN_PROGRESS');
  await verify(false, ['complete', 'reopen']);
  await configure('IN_PROGRESS');
  await verify(false, ['complete', 'reopen']);
});
