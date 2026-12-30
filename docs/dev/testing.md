# Testing

| Command | What it runs | Time |
|---|---|---|
| `npm test` | Unit tests (Vitest, jsdom, fake Obsidian API) | ~2 s |
| `npm run test:e2e` | Build + e2e tests in real Obsidian (pinned version) | ~20 s (first run downloads Obsidian) |
| `E2E_VERSIONS=all npm run test:e2e` | e2e on `minAppVersion` and the pinned version | ~40 s |
| `E2E_OBSIDIAN=latest npm run test:e2e` | e2e on the newest Obsidian release | ~20 s |
| `npm run check` | typecheck + lint + format check + unit tests | ~15 s |

Rule of thumb: **every behaviour change comes with a test that fails without it.**
Format and state logic → unit test. Anything that needs Obsidian's UI, workspace, real
markdown rendering or DOM events → e2e test.

## Unit tests (`tests/unit/`)

- `vitest.config.mts` aliases `obsidian` and `obsidian-daily-notes-interface` to fakes in
  `tests/setup/fakes/`. The fakes implement only what the code touches: extend them when a
  test hits a missing function, keep behaviour faithful (moment and YAML use real libraries).
- `tests/setup/globals.ts` polyfills Obsidian's prototype extensions (`Array#first/last/remove`,
  `el.createDiv`, `activeWindow`, ...).
- `tests/setup/harness.ts` → `loadBoard(md, options)` runs the **real** `StateManager` and
  parser against a fake `App`. Options: vault `files` (for links and linked metadata),
  `vaultConfig`, enabled `plugins`, `globalSettings`. Returns `board`, `stateManager`,
  `view` (captures saved data) and `toMarkdown()`.
  `summarize(board)` gives an id-free view for assertions.
- `tests/setup/fixtures.ts` → `board(frontmatter, body, settingsJson)` builds a board file in
  canonical layout; `readFixture()` reads `tests/fixtures/`.
- Timezone is pinned to UTC. Use `vi.useFakeTimers({ toFake: ['Date'] })` for "now".

### Fixtures

`tests/fixtures/boards/*.md` must round-trip byte-for-byte. They are excluded from prettier
and editorconfig whitespace rules — edit them only via `npm run test:update-fixtures` (which
rewrites them from the serializer output) and review the diff.

## End-to-end tests (`tests/e2e/`)

- `wdio.conf.mts` + [wdio-obsidian-service](https://github.com/jesse-r-s-hines/wdio-obsidian-service).
  Obsidian is downloaded to `.obsidian-cache/`. On Linux tests run under `xvfb-run`
  (private X11 display, even on Wayland desktops). `E2E_HEADED=1` shows the window.
- **Parallel windows.** Two workers run at once (`E2E_MAX_INSTANCES`) on one xvfb screen, so
  their Obsidian windows cover each other. Old Obsidian (installer 1.5.8) marks a covered
  window hidden and stops rendering in it, and its test times out ("checking for animations
  on an inactive tab", DOM never updating); `wdio.conf.mts` passes
  `--disable-backgrounding-occluded-windows` to prevent that.
- **Obsidian versions.** Pull requests run on `minAppVersion` and on the version pinned in
  `PINNED_OBSIDIAN` (`scripts/obsidian-version.mjs`), so a new Obsidian release cannot fail unrelated pull
  requests. The scheduled *E2E on latest Obsidian* workflow (`.github/workflows/e2e-latest.yml`,
  daily and on demand) runs the suite on the newest release. When it fails, fix the plugin or
  the tests on a branch, then bump `PINNED_OBSIDIAN` in the same pull request; when it is green
  on a newer release, bump the pin in a small pull request. GitHub disables scheduled workflows
  after 60 days without commits; re-enable it in the Actions tab.
- The vault is `tests/e2e/vaults/basic/`, copied fresh for each run. Call
  `resetWorkspace()` and `obsidianPage.resetVault()` in `beforeEach`.
- Run `E2E_VERSIONS=all npm run test:e2e:fresh` to build the plugin and exercise
  both first-run paths without building or launching the CLI or MCP. The only
  other enabled community plugin is the WebdriverIO test driver. These specs
  also run in the full suite. In each language, start with an empty vault,
  skip or complete the tour, then use commands and visible controls to create
  the notes. The planning path restarts Obsidian with the same vault before
  inspecting the Markdown report. No planning data is seeded through the store.
- First-run scenarios use `tests/e2e/freshVault.ts`. Reload a copy of the empty vault
  with Starlane disabled, check for absent notes and plugin data, then enable the
  built plugin. Wait for Obsidian to persist the enabled-plugin list before refreshing.
  A file reset alone would keep the previous settings and suppress the invitation.
- Helpers in `tests/e2e/helpers.ts`: `openBoard`, `laneTitles`, `cardTitles`, `lane(i)`,
  `readFile`, `waitForFile`, `expectEventually`, `cls('name')` for plugin CSS classes.
- Rendering is asynchronous: never assert on text right after an action; use
  `expectEventually` / `waitForFile` / `waitUntil`.
- Modals animate in; call `waitForStable()` before clicking inside them.
- **Don't depend on today's date.** A date picker opens on the card's date, so "today" is
  only on screen when the card has no date. Pick a fixed day of the shown month and read the
  picked date back (`pickDay()` in `helpers.ts`). Fixed dates in fixtures go
  stale: tests that clicked `.flatpickr-day.today` on a card dated October broke in November.
- **Popovers and suggestions:** `browser.$(selector)` returns the *first* match, which can be a
  hidden leftover, and `isDisplayed`/`waitForDisplayed` sometimes report a visible calendar or
  suggestion as hidden. Wait for a match with a layout box in the page instead
  (`visible()` in `helpers.ts`).
- Failures save a screenshot to `tests/e2e/.artifacts/` — open it, it usually explains
  the failure in seconds.
- Run one file: `npm run test:e2e -- --spec tests/e2e/specs/board.e2e.ts`.

Drag and drop: real pointer drags work in e2e with WebdriverIO pointer actions — see
`dragCard()` in `specs/linkedLanes.e2e.ts` (scroll the card into view and `waitForStable()`
first, then move in steps with pauses: the engine starts a drag after 5 px and throttles
moves per frame). On slow CI runners a drag is sometimes not picked up (seen on the oldest
Obsidian), so tests that check a file afterwards use `dragCardUntil()`, which retries the drag.
Only linked lanes use it so far; tree operations are unit-tested in
`tests/unit/helpers/boardTree.test.ts`.

## Manual testing

`npm run dev` builds in watch mode into `test-vault/` (see `test-vault/README.md`).
Set `OBSIDIAN_PLUGIN_DIR=/path/to/vault/.obsidian/plugins/kanban-starlane` to also install
into another vault.

## Desktop upgrade rehearsal

Build tag `0.4.0` in a separate checkout with `OBSIDIAN_PLUGIN_DIR` unset. Point
`E2E_PREVIOUS_DIST` at its local build. Use only trusted builds, as Obsidian executes them.

```sh
unset OBSIDIAN_PLUGIN_DIR
E2E_VERSIONS=all E2E_PREVIOUS_DIST=/path/to/0.4.0/dist \
  npm run test:e2e -- --spec tests/e2e/integrations/upgrade.e2e.ts
```

In a disposable vault the earlier build saves a global lane width and a card event.
The test replaces only the three plugin artifacts, verifies unchanged board bytes
and settings, then checks the next edit retains the original ID and event.
This covers desktop behavior independently of release signing and mobile testing.

## Optional Tasks integration

Use a clean installation of Obsidian Tasks with default settings in the project
test vault. The integration spec runs separately because the repository does
not distribute Tasks. WDIO loads it in disposable profiles alongside Starlane.
Tested with Tasks 8.4.0.

```sh
unset OBSIDIAN_PLUGIN_DIR
E2E_VERSIONS=all E2E_TASKS_DIR=./test-vault/.obsidian/plugins/obsidian-tasks-plugin \
  npm run test:e2e -- --spec tests/e2e/integrations/tasks.e2e.ts
```

The spec pauses a cross-board move after the destination save and reloads
Obsidian. It checks the completed copy, the next due date and the weekly link.
The regular suite covers the same interruption for ordinary cards and whole lanes.

Run the same command with `tests/e2e/integrations/statuses.e2e.ts` to change
a custom status through the real Tasks plugin in the disposable profile. The
spec checks completed and intermediate states, including the matching goal
event, day changes, epic count, dependency, card styling and quick action.
It compares board bytes before and after. The test writes only the temporary
profile's settings and does not require a configured Tasks data file.

Run `tests/e2e/integrations/statusRouting.e2e.ts` with the same Tasks setup
to complete a daily repeat from a linked list. The owner and overview have
different destinations. Verify both files after reopening, including one successor,
the original ID, prior attribution and one status change. The ordinary suite runs
`tests/e2e/specs/statusRouting.e2e.ts` with a temporary Tasks stub for synchronous
edits and malformed responses.

## Desktop process exit

On Linux run `unset OBSIDIAN_PLUGIN_DIR`, `npm run build:tools` and `npm run build`, then run both probes.
They share the WebdriverIO desktop pin and the `E2E_OBSIDIAN` override.

```sh
xvfb-run -a node tests/e2e/integrations/crash.mjs
xvfb-run -a node tests/e2e/integrations/crash.mjs --both
```

Set `E2E_OBSIDIAN=1.8.7` to exercise the minimum version. The launcher creates
a private profile and a temporary copy of the basic fixture. A helper plugin
prepares a move through the real journal and background managers. The probe
kills only its own child after the destination save or both saves, checks the
guarded CLI refusal and reopens the same profile. It checks explicit recovery,
one planning write and an unchanged destination. The normal drag tests cover
the UI path. This probe does not simulate a machine losing power.

## Offline completion and desktop parity

Run `E2E_VERSIONS=all npm run test:e2e -- --spec tests/e2e/specs/standaloneExit.e2e.ts`.
The harness starts with a different vault. CLI and MCP run as separate processes
on a temporary vault before Obsidian opens it. The test compares the entire file
after a completion, a retry and a refused recurrence. It opens the prepared copy
in Obsidian and completes the same task on an untouched parallel board through
the UI. Check both files, visible event times, actor, relation count and the
resolved block links after reopening.

## Standalone writer interruption

Run `npm run test:core` to build the optional tools and run the Node tests.
`tests/core/recovery.test.mjs` launches real CLI and MCP children against temporary
copies. An isolated preload intercepts file operations in those children only. It
can pause before rename, terminate the child on either side, or inject conflicting
changes. The tests compare the board and remaining files after refusal, inspection,
release and retry. No production fault switches or external agents are involved.
