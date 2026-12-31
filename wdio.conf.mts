/**
 * End-to-end tests: real Obsidian (downloaded into .obsidian-cache/) driven by WebdriverIO.
 *
 *   npm run test:e2e                 # build + run all specs (headless via xvfb on Linux)
 *   E2E_HEADED=1 npm run test:e2e    # watch it run
 *   E2E_VERSIONS=all npm run test:e2e  # also run against manifest.json minAppVersion
 *   E2E_OBSIDIAN=latest npm run test:e2e  # newest Obsidian instead of the pinned one
 */
import * as path from 'path';

import { desktopVersion } from './scripts/obsidian-version.mjs';

const cacheDir = path.resolve('.obsidian-cache');

// Installer 'latest' = the newest installer not newer than the app; app-only releases have
// no installer of their own.
const versions: Array<[app: string, installer: string]> =
  process.env.E2E_VERSIONS === 'all'
    ? [
        ['earliest', 'earliest'],
        [desktopVersion, 'latest'],
      ]
    : [[desktopVersion, 'latest']];

export const config: WebdriverIO.Config = {
  runner: 'local',
  framework: 'mocha',
  specs: ['./tests/e2e/specs/**/*.e2e.ts'],
  maxInstances: Number(process.env.E2E_MAX_INSTANCES ?? 2),

  capabilities: versions.map(([appVersion, installerVersion]) => ({
    browserName: 'obsidian',
    browserVersion: appVersion,
    'wdio:obsidianOptions': {
      installerVersion,
      // Built by `npm run build` (main.js, manifest.json, styles.css).
      plugins: ['./dist', ...(process.env.E2E_TASKS_DIR ? [process.env.E2E_TASKS_DIR] : [])],
      vault: 'tests/e2e/vaults/basic',
    },
    'goog:chromeOptions': {
      // Parallel workers share one xvfb screen and their windows cover each other. Old
      // Obsidian (Electron of installer 1.5.8) then marks the covered window hidden and stops
      // rendering in it, so its test times out.
      args: ['--disable-backgrounding-occluded-windows'],
    },
  })),

  services: ['obsidian'],
  reporters: ['obsidian'],
  cacheDir,

  mochaOpts: {
    ui: 'bdd',
    timeout: 60000,
  },
  logLevel: 'warn',
  outputDir: 'tests/e2e/.artifacts',

  // Every worker starts in a fresh basic vault. Close the invitation explicitly
  // before any board interaction. First-run and upgrade tests boot their own vaults.
  before: async () => {
    const skip = browser.$('button=Skip tour');
    await skip.waitForDisplayed({ timeout: 15000 });
    await skip.waitForStable();
    await skip.click();
    await skip.waitForExist({ reverse: true });
  },

  afterTest: async function (test, _context, { passed }) {
    if (!passed) {
      const name = `${test.parent} ${test.title}`.replace(/[^a-z0-9]+/gi, '-');
      await browser.saveScreenshot(`tests/e2e/.artifacts/${name}.png`);
    }
  },
};
