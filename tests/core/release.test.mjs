import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { parse } from 'yaml';

const artifacts = ['main.js', 'manifest.json', 'styles.css'];
const json = async (file) => JSON.parse(await readFile(file, 'utf8'));

test('the tag workflow checks, builds, attests and publishes the same three plugin files', async () => {
  const workflow = parse(await readFile('.github/workflows/release.yml', 'utf8'));
  assert.deepEqual(workflow.on, { push: { tags: ['*'] } });
  const { permissions, steps } = workflow.jobs.release;
  for (const permission of ['contents', 'id-token', 'attestations']) {
    assert.equal(permissions[permission], 'write');
  }

  const build = steps.findIndex((step) => step.run === 'npm run build');
  const check = steps.findIndex((step) => step.run === 'npm run check');
  const attest = steps.findIndex((step) =>
    step.uses?.startsWith('actions/attest-build-provenance@')
  );
  const publish = steps.findIndex((step) => step.run?.includes('gh release create'));
  assert.ok(check >= 0 && check < build && build < attest && attest < publish);
  for (const index of [check, build, attest, publish]) {
    assert.equal(steps[index].if, undefined);
    assert.ok(!steps[index]['continue-on-error']);
  }

  const files = artifacts.map((file) => 'dist/' + file);
  const subjects = steps[attest].with['subject-path'].trim().split(/\s+/);
  assert.deepEqual(subjects.sort(), files);
  // Inspect the arguments without executing the release command or contacting GitHub.
  const command = steps[publish].run.replace(/\\\r?\n/g, ' ');
  const args = command.match(/^\s*gh release create "\$tag" (.+)$/m);
  assert.ok(args);
  const assets = args[1]
    .trim()
    .split(/\s+/)
    .filter((arg) => !arg.startsWith('--'));
  assert.deepEqual(assets.sort(), files);
});

test('a clean plugin build installs the three files without the CLI or MCP workspaces', async (t) => {
  const pkg = await json('package.json');
  const manifest = await json('manifest.json');
  const versions = await json('versions.json');
  assert.equal(manifest.id, 'kanban-starlane');
  assert.equal(manifest.version, pkg.version);
  assert.match(manifest.minAppVersion, /^\d+\.\d+\.\d+$/);
  assert.equal(versions[manifest.version], manifest.minAppVersion);
  assert.equal(manifest.isDesktopOnly, false);
  assert.equal(pkg.scripts.build, 'node esbuild.config.mjs production');

  const dir = await mkdtemp(join(tmpdir(), 'starlane-release-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  // The secretary setup text is bundled from Markdown. No generated workspace code is copied.
  for (const input of [
    'src',
    'packages/core/src',
    'agent-kit/providers',
    'agent-kit/setup.md',
    'agent-kit/separate-agent.md',
    'agent-kit/starlane-secretary/SKILL.md',
    'tsconfig.json',
    'manifest.json',
    'esbuild.config.mjs',
    'scripts/esbuild-plugins.mjs',
    'scripts/buffer-es6.mjs',
  ]) {
    await cp(input, join(dir, input), { recursive: true });
  }
  // npm links its workspaces inside node_modules, so linking that entire directory would
  // accidentally make prebuilt optional tools available during this test.
  for (const name of [
    ...Object.keys(pkg.dependencies),
    'esbuild',
    'esbuild-plugin-less',
    'magic-string',
  ]) {
    assert.ok(!name.startsWith('@starlane/'));
    const link = join(dir, 'node_modules', name);
    await mkdir(dirname(link), { recursive: true });
    await symlink(resolve('node_modules', name), link, 'junction');
  }
  const env = { ...process.env };
  delete env.OBSIDIAN_PLUGIN_DIR;
  delete env.NODE_PATH;
  execFileSync(process.execPath, ['esbuild.config.mjs', 'production'], {
    cwd: dir,
    env,
    stdio: 'pipe',
  });

  const dist = join(dir, 'dist');
  const installed = join(dir, 'test-vault', '.obsidian', 'plugins', manifest.id);
  assert.deepEqual((await readdir(dist)).sort(), artifacts);
  assert.deepEqual(
    (await readdir(installed)).filter((name) => name !== '.hotreload').sort(),
    artifacts
  );
  const main = await readFile(join(dist, 'main.js'), 'utf8');
  assert.match(main, /require\(["']obsidian["']\)/);
  assert.doesNotMatch(main, /require\(["']@starlane\//);
  assert.match(await readFile(join(dist, 'styles.css'), 'utf8'), /\.kanban-starlane__/);
  assert.deepEqual(await readFile(join(dist, 'manifest.json')), await readFile('manifest.json'));
  for (const file of artifacts) {
    const built = await readFile(join(dist, file));
    assert.ok(built.length > 0, file);
    assert.deepEqual(await readFile(join(installed, file)), built);
  }
});
