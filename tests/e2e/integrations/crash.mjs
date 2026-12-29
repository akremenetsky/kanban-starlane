/* global document, setTimeout */
// Linux desktop probe. Each launch gets a private profile and a copy of the fixture.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import console from 'node:console';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import process from 'node:process';
import { setTimeout as delay } from 'node:timers/promises';
import ObsidianLauncher from 'obsidian-launcher';

import { desktopVersion } from '../../../scripts/obsidian-version.mjs';

// Runs only in the disposable helper plugin.
async function probe(app) {
  const plugin = app.plugins.plugins['kanban-starlane'];
  const { vault } = app;
  const source = 'Boards/Basic.md',
    destination = 'Boards/Work.md';
  const store = plugin.planning;
  if (await vault.adapter.exists('.copied')) {
    const records = plugin.transfers.records();
    if (records.length !== 1) throw Error('Expected one durable record, found ' + records.length);
    let writes = 0;
    const process = vault.process.bind(vault);
    vault.process = (file, ...rest) => {
      if (file.path === 'Transfer/Planning.md') writes++;
      return process(file, ...rest);
    };
    app.commands.executeCommandById('kanban-starlane:recover-transfer');
    document.querySelector('.kanban-starlane__transfer-finish').click();
    for (let i = 0; i < 100 && plugin.transfers.records().length; i++)
      await new Promise((r) => setTimeout(r, 50));
    if (plugin.transfers.records().length) throw Error('Recovery failed');
    app.commands.executeCommandById('kanban-starlane:recover-transfer');
    await vault.adapter.write(
      '.finished',
      JSON.stringify({ writes, cards: store.week.outcomes[0].cards })
    );
    return;
  }
  await store.setup('Transfer', true);
  await store.setWeek([{ result: 'Publish', cards: [{ board: source, blockId: 'inter1' }] }]);
  const a = await plugin.retainBoard(vault.getFileByPath(source));
  const b = await plugin.retainBoard(vault.getFileByPath(destination));
  const item = a.state.children[0].children[0];
  function replace(manager, edit) {
    const [lane, ...rest] = manager.state.children;
    return manager.prepareEdit({
      ...manager.state,
      children: [{ ...lane, children: edit(lane.children) }, ...rest],
    });
  }
  const remaining = replace(a, (cards) => cards.slice(1));
  const inserted = replace(b, (cards) => [item, ...cards]);
  await plugin.transfers.begin(
    a,
    b,
    item,
    remaining,
    inserted,
    new Map([['inter1', 'inter1']]),
    false
  );
  b.setState(inserted, true, true);
  if (!(await b.confirmSaved())) throw Error('Save failed');
  if (await vault.adapter.exists('.both')) {
    a.setState(remaining, true, true);
    if (!(await a.confirmSaved())) throw Error('Source save failed');
  }
  await vault.adapter.write('.copied', 'ready');
}

// The Linux probe runs under xvfb-run, including on a Wayland desktop.
if (process.platform === 'linux') {
  delete process.env.WAYLAND_DISPLAY;
  process.env.XDG_SESSION_TYPE = 'x11';
}

const root = await mkdtemp(join(tmpdir(), 'starlane-crash-'));
const vault = join(root, 'vault'),
  helper = join(root, 'probe');
const read = (path) => readFile(join(vault, path), 'utf8');
const launcher = new ObsidianLauncher({ cacheDir: resolve('.obsidian-cache') });
let child, profile;
async function waitFor(file) {
  for (let i = 0; i < 400; i++) {
    const files = await readdir(vault);
    if (files.includes('.failure')) throw Error(await read('.failure'));
    if (files.includes(file) && (await read(file))) return;
    if (child.exitCode !== null) throw Error('Exited ' + child.exitCode);
    await delay(50);
  }
  throw Error('Timed out waiting for ' + file);
}
async function stop() {
  if (child && child.exitCode === null && child.signalCode === null) {
    const done = once(child, 'exit');
    child.kill('SIGKILL');
    await done;
  }
}
try {
  await cp('tests/e2e/vaults/basic', vault, { recursive: true });
  await mkdir(join(vault, '.starlane-session'));
  await mkdir(helper);
  await writeFile(
    join(helper, 'manifest.json'),
    JSON.stringify({
      id: 'crash-probe',
      name: 'Crash probe',
      version: '1.0.0',
      minAppVersion: '1.8.7',
      author: 'Test',
      description: 'Test',
    })
  );
  await writeFile(
    join(helper, 'main.js'),
    `module.exports=class extends require('obsidian').Plugin {
 onload(){this.app.workspace.onLayoutReady(()=> (${probe})(this.app).catch(e=>this.app.vault.adapter.write('.failure',String(e)+' '+e.stack)))}
 }`
  );
  const board = 'Boards/Basic.md';
  const before = (await read(board)).replace('First card', 'First card ^inter1');
  await writeFile(join(vault, board), before);
  const both = process.argv.includes('--both');
  if (both) await writeFile(join(vault, '.both'), 'yes');
  console.log('Testing recovery on Obsidian', desktopVersion);
  const launch = await launcher.launch({
    vault,
    appVersion: desktopVersion,
    plugins: ['./dist', helper],
    spawnOptions: { stdio: 'ignore' },
  });
  child = launch.proc;
  profile = launch.configDir;
  await waitFor('.copied');
  await stop();
  const copy = await read('Boards/Work.md');
  assert.match(copy, /First card \^inter1/);
  const interrupted = await read(board);
  if (both) assert.doesNotMatch(interrupted, /First card/);
  else assert.equal(interrupted, before);
  assert.equal(
    (await readdir(join(vault, '.starlane-session'))).filter((n) => n.startsWith('host-')).length,
    1
  );
  const config = join(root, 'policy.json');
  await writeFile(
    config,
    JSON.stringify({
      vault,
      boards: ['Boards/Work.md'],
      actor: 'test',
      profile: 'autonomous',
      guarded: true,
    })
  );
  const run = (req) =>
    spawnSync(
      process.execPath,
      ['packages/cli/dist/index.js', config, JSON.stringify({ board: 'Boards/Work.md', ...req })],
      { encoding: 'utf8' }
    );
  const { revision } = JSON.parse(run({ action: 'list' }).stdout);
  const attempt = run({ action: 'complete', revision, blockId: 'inter1', operationId: 'blocked' });
  assert.match(attempt.stderr, /Starlane session/);
  assert.equal(await read(board), interrupted);
  console.log('Stranded session refused the CLI write');
  child = spawn(child.spawnfile, child.spawnargs.slice(1), { stdio: 'ignore' });
  await waitFor('.finished');
  assert.deepEqual(JSON.parse(await read('.finished')), {
    writes: 1,
    cards: [{ board: 'Boards/Work.md', blockId: 'inter1' }],
  });
  assert.equal(await read('Boards/Work.md'), copy);
  assert.doesNotMatch(await read(board), /First card/);
  console.log('Recovered the saved copy and updated planning once');
} finally {
  await stop();
  if (profile) await rm(profile, { force: true, recursive: true, maxRetries: 5 });
  await rm(root, { force: true, recursive: true, maxRetries: 5 });
}
