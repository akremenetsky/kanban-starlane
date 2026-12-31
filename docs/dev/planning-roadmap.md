# Planning implementation roadmap

Track delivery here. The [product and architecture specification](planning.md) defines
the intended behavior. This roadmap starts on 2026-12-28. The interactive mockups illustrate
decisions and do not count as shipped features. Each checkbox is a reviewable slice, which
may take several PRs. Check it only after the stated behavior is verified.

## Session handoff

Last checkpoint 2026-12-31. Read this section first when resuming. Read [the spec](planning.md)
before making product decisions. Work in **obsidian-kanban**, never the sibling simple-kanban.
Use only the project's test vault and disposable fixtures. Never read, write or install into
the owner's personal vault. Run `unset OBSIDIAN_PLUGIN_DIR` before any build or test.
Do not contact real agents, schedule messages, publish packages, tag or release as part
of the roadmap. Use isolated test profiles. Keep ordinary plugin installation unchanged.

1. Check `git status -sb`, `git worktree list`, `git fetch origin`, `gh pr list` and
   `gh pr checks NUMBER`. Worktrees under /tmp may disappear. Recover committed work by
   branch or hash. Never clean unrelated untracked notes, mockups or screenshots.
2. Reconcile the table below with GitHub. Preserve completed work, inspect failed job logs
   and finish pending integrations before duplicating a slice. Changes in parallel branches
   may need localization, changelog and command registration conflict resolution.
3. Continue the first unchecked slice with outstanding work. Keep the evidence and next action
   below current even when a checkbox is only partially implemented. Record commits or PRs,
   checks run and unverified boundaries. Only check off a slice when its exit criteria pass.
   Use ordinary PRs and merge only after green CI under the owner's authorization.

| Delivery | Evidence at checkpoint | Remaining work |
| --- | --- | --- |
| Planning layout | `feature/planning-v3-layout` follows #128. The four tabs use the v3 planning mockups, live outcome counts, linked goals, daily capacity and additions per recorded day. The planning note format is unchanged. | Weekly progress shows completed cards. There is no weekly points budget or inferred time allocation. |
| First conversation | `feature/secretary-first-conversation` follows #127. The wizard offers a localized starter after copy or manual advance. All setup prompts request a consent-based interactive handoff or verified manual steps. | Wizard and prompts tested offline. Live chat switching depends on provider capabilities and remains unverified. |
| OpenCode | `feature/opencode-secretary` adds wizard, prompt composition and offline snapshot verification after #126. OpenCode 2.7.0 listed the generated skill, primary agent and agent-specific skill rule in a disposable project after server initialization. | No model call, live MCP access, automation or delivery tested |
| Separate agents for all providers | `feature/universal-secretary-agent` extends #125 to OpenClaw and generic providers. The wizard keeps each provider’s selection local to this session. | Live support and handoff depend on the provider and remain unverified. |
| Secretary setup and handoff | Local `feature/planning-discovery` adds an optional Hermes target, localized review and secretary kit 1.1.0. Installation instructions stay outside the saved skill. | Offline tests cover prompt and wizard behavior. Actual provider installation, handoff and job reuse remain unverified. |
| Secretary access hints | Local `feature/planning-discovery` updates the access description on profile and read-only changes. Prompt generation and tool permissions are unchanged | Keep descriptions aligned with the permission table |
| Starlane artwork | Local `feature/planning-discovery` uses the original filled SVG star and two landscapes from the approved mockups. The welcome and update gates are unchanged | Check the palette with custom themes |
| Planning discovery | Local `feature/planning-discovery` adds upgrade news, adjacent ribbon and board stars, settings shortcuts and build identification. Settings, secretary and upgrade from 0.4.0 passed on Obsidian 1.8.7 and 1.16.2, including desktop mobile emulation for upgrades | Verify saved ribbon order on customized installations. No release or push authorized for this change |
| Specification and core workspace | Merged #41 and #42, shared card sizes, move policy, JSON codec, Node tests | Continue extracting shared operations |
| Secretary materials | Merged #43, 4bca942, provider prompts and tests | Confirm delivery only on explicitly authorized profiles |
| Card overflow and focus | #44 57a3814 and 3142990, local 18 Obsidian specs passed | Integrated here. Fixed stale display assertions with CSS visibility checks on both versions |
| Planning model | Merged #45, e686157 and da3fc58 | Exercise more real cross-board scenarios |
| Standalone commands | Merged #46, 9b6d8d7, 388 Vitest and seven Node tests | See [limits](standalone.md). No live-writer or multi-file guarantee |
| Completion and archive | 6946063 and b1a19a0. 428 Vitest and seven Node tests, standalone replay with destination and reload | Verified 4 of 10, restore, bulk archive and custom DONE. Expand linked ownership coverage |
| Tour and secretary | 2cdf818, 20 local Obsidian specs | Merged into integration working tree with planning recommendations. Verify both locales and consent boundaries |
| Workspace | dd1acb7, 19 local Obsidian specs | Today, week, goals and review. Day sync and reopened tasks verified together in planning.e2e.ts |
| Integration | Merged #48, 9d15559, feature/planning-integration, includes the work from #44 and #47. 438 Vitest and seven Node tests passed. 42 Obsidian specs passed across both versions during integration. Docs build passed | CI passed. Check UI permissions and mobile coverage |
| Background revisions | 9ac57c1 on top of #48. 441 Vitest, seven Node tests and 21 pinned Obsidian specs passed. Tests cover a restore with and without notification and an older read resolving late | Standalone writers still have no lock shared with live Obsidian |
| Shared status decisions | Merged #49, 95cbbdc, 442 Vitest and eight Node tests. Core statusTransition and statusEvent used by both hosts. UI and standalone fixture agree through reopening | Custom Tasks execution remains host-only. No live CLI writer support |
| Period reviews | Merged #50, 58e03e6, feature/planning-reports. 443 Vitest, eight Node tests, 21 pinned specs, expanded two-board review spec on both versions and docs build passed | Markdown preview and clipboard export with day and group totals. Historical metrics, lead times and stalled work remain open |
| Daily reconciliation | Merged #51, a0ffc80, fix/day-reconciliation. 445 Vitest, eight Node tests, 42 Obsidian specs and docs build passed locally. Reconcile current day at load, suggest previous open work and count carry-over. No invented historical events | Late indexing covered in #53. Verify multi-device edits separately |
| Planning labels and filter focus | Merged #52, cdaa5c1. 445 Vitest, eight Node tests, 42 Obsidian specs and focused filter checks on both versions. Russian sample planning and board smoke checks passed in the isolated vault | CI passed |
| Goal labels and late boards | Merged #53, 0e99adf. 446 Vitest and eight Node tests. Focused planning tests on both versions. Russian sample board verified. A lone goal shows an ellipsis and opens its full text. A late synced board reconciles completion and reopening exactly once | CI passed. Verify changes across devices |
| Offline replay and attribution | Merged #54, 462025a. Actual CLI processes completed and retried a disposable board. Both Obsidian versions opened the result, displayed the recorded actor and preserved the original event through a UI reopen and reload | The copy crosses into the test vault after CLI exit. No live command delivery |
| Cooperative session guard | Merged #54, e27da4c. 449 Vitest, ten Node tests and 44 Obsidian spec runs passed. A held UI save and a concurrent CLI command reproduced the conflict. The optional guard rejects the write, preserves the UI edit after reload and refuses stale locks. See [setup and recovery](standalone.md) | Only for participating hosts using one local directory. Test shutdown and independent sync separately |
| Linked board menu | Merged #55, e15b7b9, 454 Vitest, ten Node tests and 22 pinned specs. The destination must be read back before source removal. Unit cases cover failed writes at either end, a stale revision, reordering and double activation. The Obsidian test holds the destination write while inspecting the source | No rollback across files. Check for duplicates after interruptions. See the shared guard below |
| Cross-board drag | Merged #55, 326ec16. 456 Vitest, ten Node tests and 22 pinned specs. Drag and menu share the destination-first check. Tested with the destination save held in a second pane, on both Obsidian versions. Unit coverage includes whole lanes and an unrelated destination change | CI passed. Recovery after a crash can still require duplicate inspection |
| Planning transfers | Merged #56, 1d385d8. 463 Vitest, ten Node tests, all 22 pinned specs, focused tests on both versions and docs build passed. A linked menu transfer with an occupied destination ID retains goal and weekly focus. After reload, completing the task from Today checks only the moved card. Original day and events keep their original identity. Both Obsidian versions passed the focused case. See [locations](planning-model.md#card-locations-after-a-board-transfer) | CI passed. Planning is a separate third write |
| View subscriptions | Merged #56, 1d385d8. Traced a blank tab to a second loadFile call for the same file with no subsequent setViewData. Keep the portal registered. The three-step reproduction passed on both Obsidian versions. Unit tests also cover missed registration, stale teardown and retained subscriptions | CI passed on both versions |
| Retry planning links | Merged #57, 9ef6d4b. 465 Vitest, ten Node tests, 22 pinned specs, focused recovery checks on both versions and docs build passed. A forced planning failure after the board writes exposes a recovery button in Planning. The test checks that board contents remain unchanged. Store tests cover consecutive transfers, malformed notes and external prose | Initial in-memory implementation. See local planning recovery below |
| Linked epic goal labels | Merged #58, 6af0d61. 465 Vitest, ten Node tests, 23 pinned specs in serial, docs and focused tests on both versions passed. linkedPlanning.e2e.ts covers a member dragged between linked lanes, overriding the inherited goal and dragging the card from its owner into another board. An unrelated card with the same ID keeps its own goal | Existing epic membership remains local to its board |
| Period measurements | Merged #58, 57fbea5. 468 Vitest, ten Node tests, docs and 23 pinned specs passed. The review test on both Obsidian versions compares two dated observations without a daily plan and excludes a later reading. Filtering a board omits global measurements from Markdown | Current goal definitions only. No reconstruction of earlier definitions or inferred task counts |
| Board availability | Merged #58, ee787a4. 468 Vitest, ten Node tests and docs passed. Pinned run passed 22 of 23 specs. The linkedLanes drag timed out in parallel and all 11 cases passed on an isolated retry. Both supported Obsidian versions passed the rename, deletion and restoration scenario in planning.e2e.ts. Deleting a loaded board disables completion. Restoring the same path and ID loads fresh content and leaves Planning.md intact | A different file reusing both path and block ID is indistinguishable from a restore |
| Guarded shutdown | Merged #59, af9d1b9. 470 Vitest, ten Node tests and docs passed. Pinned run passed 19 specs and four more on isolated reruns. Reproduced early host removal on unload. The CLI now refuses a write during final view save and again while a background board is saving after release. Both supported Obsidian versions passed. Session unit tests cover overlapping promises and failed cleanup | Opt-in, local coordinating writers only. An interrupted shutdown can leave a marker requiring inspection |
| Consecutive renames | Merged #59, 583cef8. All 23 pinned specs passed in serial and CI passed. On both versions, planning.e2e.ts holds a planning write while the vault renames a loaded board twice. The final path reaches the day and week, the concurrent area remains and restoration still works | Offline renames remain unverified |
| Rename recovery | Merged #60, 13d7454. 473 Vitest, ten Node tests and docs passed. A conflicting external edit followed by two renames now exposes the retry button. Both Obsidian versions preserve the edited outcome and prose and leave the board untouched. Store tests cover mixed moves, removed references and reused paths | Retry refuses a path occupied by another file |
| Local planning recovery | Merged #61, 7ac4a54. 479 Vitest, ten Node tests and docs passed. planningRecovery.e2e.ts reloads Obsidian after failed transfers and renames on both versions. Store tests cover interruption before the write, interruption after commit, replacement files and unreadable storage. See [format](planning-model.md#local-planning-recovery) | Same device and vault. An interrupted board move can still leave a duplicate |
| Interrupted board transfer | Merged #62, 8b31567. 486 Vitest, ten Node tests and docs passed. Unit coverage includes whole lanes, repeated recovery, changed buffers and mismatched edits. interruptedTransfer.e2e.ts reloads after destination persistence with the source still on disk. Both Obsidian versions refuse open files, then finish the removal, preserve the exact copy and follow the weekly link. See [checkpoint](planning-model.md#board-transfer-checkpoint) | Explicit same-device recovery only. Changed files and unreproducible edits require inspection |
| Recurring tasks and lanes | Merged #63, e46b66c. Both Obsidian versions passed interruptedLane.e2e.ts and the [optional Tasks integration](testing.md#optional-tasks-integration) with Tasks 8.4.0. The destination stays byte-identical and weekly links follow the completed copy. Unit tests cover history on and off and an incorrect replay date. | Only ISO date changes in the title can be reconstructed. Other rewrites require manual review. |
| Desktop process exit | Merged #64, 9629ebf. [Linux crash probe](testing.md#desktop-process-exit) reproduced a missing localStorage entry. A strict IndexedDB transaction precedes desktop board writes. | No power-loss or mobile guarantee. Guard markers require manual review. |
| Review lead time | Merged #65, 1d5839a. Median calendar days from creation to completion, deduplicated by resolved card identity. Tests include reopened cards, alternate DONE marks, a transferred carry-over and missing evidence. | Uses available history and current status definitions. |
| Inactive work | Merged #65, 1d5839a. reviewTiming.e2e.ts on both versions verifies the seven-day list, board selection and aggregate-only export. Unit tests cover restoration and cutoff dates. | Scope is cards in day snapshots, including additions. |
| Linked completion routing | Merged #66, 4c45613. 495 Vitest, ten Node tests. All 27 pinned specs from #65 passed. Four additional linked checkbox cases passed on each Obsidian version. The viewing board stays byte-identical after closing and the owner retains the mark, history and destination on reopen. | Tasks alternate DONE routing uses a simulated Tasks API. |
| Metadata refresh during transfer | Merged #67, 7e7cadc. A regression test reproduced an interrupted move after metadata invalidation. Delay unrelated refreshes until both saves settle. Three consecutive transferHistory.e2e.ts runs passed on both Obsidian versions under Xvfb. | Real edits still interrupt the transfer. |
| Live Tasks completion | Merged #68 e8645ca. Tasks 8.4.0 on both desktop versions. A saved status change on an open board updates the quick action, styling, blockers, epic count, qualifying goal events and day plan. Board bytes remain unchanged. | Uses the installed Tasks settings format. Direct edits outside Tasks are not monitored. |
| Archive impact | Merged #69 dc088e0. 501 Vitest and ten Node tests. Both desktop versions verified the preview, epic totals, blockers and goal and day history. | Keep the previous policy by default. |
| Planning across views | Merged #70 d0a8867. Both desktop versions verified linked cards in board and list, own rows in table, one daily event with controls hidden and focus restored on return. | Mobile layout remains unverified. |
| Weekly pane | Merged #71, 52bd89f, feature/weekly-pane. Obsidian 1.8.7 and 1.14.4 verified pointer resize, unchanged lane width, final lane access, repeated pinning, keyboard return from editing, original card completion and counts. | Checked 240px width with mobile styles on desktop. A physical phone remains unverified. |
| Variant C | #72, 7cc198a, feature/linked-card-focus, based on #71. linkedPlanning.e2e.ts verifies priority and source stripes, blocked status, deadline, relations, epic and inherited goal, goal and epic filters, weekly focus and quick actions. A plain focused card stays compact. Editing and dragging the linked member preserve its identity on both desktop versions. | Existing UI behavior, no board format changes. |
| Chip overflow | #72, feature/linked-card-focus. chipWindows.e2e.ts checks English and Russian labels, both theme classes, Enter, Escape, focus return and WebDriver touch input in an Obsidian pop-out. cardZones.e2e.ts shares the narrow board fixture and verifies expansion to 370px. | Desktop touch emulation only. |
| Goal history | #73, 7243cd7, fix/goal-activity-history on #72. goalHistory.e2e.ts reproduced a disabled board contributing 1/5. Both desktop versions now show 0/5 and no activity, then 1/5 after re-enabling history. | No reconstruction of unrecorded events. |
| Transferred goal events | #74, 3f5312f, feature/goal-transfer-counts on #73. goalTransfer.e2e.ts verifies two same-title qualifying cards sharing an ID on different boards, an unrelated namesake and preparation. Both desktop versions showed 2/5 before and after the linked move, 1/5 after reopening, then 2/5 after completion and archive. | Confirmed UI transfers only. |
| Offline goal links | #75, f4c22d4, fix/offline-goal-activity on #74. goalOffline.e2e.ts unloads the plugin, renames a board and reloads Obsidian. A replacement with the same title and leftover history gives no activity. Renaming the original back restores 1/5 with unchanged board and plan bytes. Twelve focused runs passed across both desktop versions. | A different board with both the same path and ID remains indistinguishable. No automatic search by title. |
| Weekly calendar | #76, e293c5f, fix/weekly-goal-calendar on #75. Editing a Sunday goal under a Monday default previously rewrote weekStart to 1. weeklyGoals.e2e.ts on both versions keeps six sessions in one of two weeks and none in the next. Unit tests cover partial weeks, the year boundary and open periods. | Legacy weekly goals without a stored week start use Monday. |
| Event targets | #77, c7dab76, feature/goal-event-targets on #76. weeklyGoals.e2e.ts distinguishes weeks meeting target from events this week. eventTargets.e2e.ts verifies positive integer targets and fractional numeric values. Six focused runs passed across both versions. | Existing metric schema and core validation. |
| Ranges and milestones | Merged #78, 7eb843f, feature/goal-range-milestones on #77. goalOutcomes.e2e.ts verifies missing data, 5 at the upper limit, 2.5 below the minimum, an omitted unit and a milestone review retaining the original date on both versions. First-run setup opened test-vault/Goal examples/Planning.md unchanged on both versions. 504 Vitest and ten Node tests and the docs build passed. | The stored achievement date and the goal lifecycle remain separate from period credit. |
| Numeric progress | #79, f43dc3b, 80 desktop runs passed. feature/numeric-goal-progress on main. numericProgress.e2e.ts on both versions verifies decreasing targets, 120% and −20% with bounded bars, the inclusive 15-point pace gap, distinct colors and no pace for open periods. | Display percentages round to one decimal place. The core keeps full precision. |
| Dated readings | #80, d9c77ae, feature/goal-readings on #79. Six focused runs passed. goalReadings.e2e.ts checks equal target feedback, same-day corrections, units and unchanged storage order. | Sorting is display-only. |
| Goal review | Merged #81, e3ba3c7, 84 desktop runs passed. fix/goal-review-scores on #80. goalReview.e2e.ts reproduced silently discarded scores and a status change resetting confidence, target and outcome. Both desktop versions preserve a zero score, reason, area and period on a dropped goal and show the saved values on reopen. Fourteen focused runs passed on the final change. | Scores are optional. A score requires a reason. |
| Areas and periods | #82, ef87642, feature/goal-areas on merged #79–81. goalPeriods.e2e.ts checks the half-year default, a leap month override and a shared Product area on both desktop versions. | The note stores inclusive dates, not a preset. |
| Goal hierarchy | Merged #83, 0fb3d91. 88 desktop runs passed. feature/goal-hierarchy on #82. goalHierarchy.e2e.ts exercises three levels, moving a subtree and independent child measurements. Core tests cover note order and cycle rejection. | No metric aggregation. |
| Weekly rollover | #84, a0ba204, feature/weekly-rollover on merged #82–83. weeklyRollover.e2e.ts covers two owners sharing a title and block ID, completion filtering, an unchanged previous plan and optional outcome goals in the pinned pane. | Merge only matching result and goal. Never copy card links. |
| Weekly checks | feature/week-attention on #84. Ten focused runs on both desktop versions cover inherited actions, a stale reading, a quiet epic, pinned editing and unchanged storage. Core cases cover the inclusive seven-day boundary and incomplete histories. | Epics only on planning-referenced boards. |
| Card timers | #86, 480e953, feature/card-timers on merged #84–85. cardTimers.e2e.ts starts two cards and stops and restarts one from its footer on both desktop versions. Timer history survives a unit reload. | Only explicit stops finish intervals. Requires writable history. |
| Measured time | Merged #87, e78f263. feature/timer-reports on #86. timerReport.e2e.ts verifies 3 hours across two overlapping sessions and 2 hours after filtering on both desktop versions. Unit tests cover offsets, period clipping, broken events and zero versus missing. | Daily plan cards and additions only. No extrapolation from estimates or open timers. |
| Clean first run | Merged #88, 4d9d9b2. freshBoard.e2e.ts verifies the automatic invitation, skip, reload, new board, list, card and completion in English and Russian on both desktop versions. | Only the user's board is created. No planning setup. |
| Clean planning cycle | Merged #89, c42c1cd. freshPlanning.e2e.ts uses the full tour, goal, two new boards, timer, goal link, pinned week, daily baseline, completion, reopening, later addition, withdrawal and written review. English and Russian ran on both desktop versions. The report is read after an application restart. | Desktop only. No CLI, secretary or agent. |
| Recommendation lifetime | Merged #90, a374a4c. recommendations.e2e.ts reproduced stale ISO ordinal dates on an open board. Use the parsed instant for scheduling and rendering. Check missing, invalid, deleted and restored notes without touching the original on expiry. | Both desktop versions passed. |
| Offline recommendations | Merged #91, e6e735a. With Chromium offline on both desktop versions, create a goal, generate each provider prompt, replace the local advice at a shared timestamp and dismiss it. Compare the plan byte for byte after each provider. | Local fixtures only. External jobs and permissions are unverified. |
| Archive marker parity | Merged #92, c696406. Compare all bundled archive translations, formatted headings and separator adjacency with the plugin. A CLI test refuses an archived write on a disposable copy. | All bundled locales passed. |
| Completion marker parity | Merged #93, 7bbe975. Move a multiline card under all translated markers. Check nested lists, epics, history order, retry, descriptions and CRLF with the plugin. | No change to the serializer. |
| Shared ID parser | Merged #94, 984b1d9. Multiline conflicts and duplicate IDs previously allowed wrong-target edits. The plugin and standalone reader share a micromark extension. Verify fenced code and refusal of custom Tasks marks. | Only unambiguous canonical IDs are writable. |
| Metadata parity | Merged #95, f7230bd. standaloneMetadata.test.ts compares local completion, raw relations and epics, archive refusal, history failure, linked order and explicit legacy migration. See standalone.test.ts for canonical round trips, moves and reopen. | Characterization only. Linked transfers, custom Tasks execution and archive mutations still require the plugin. |
| Status results | Merged #96, 83fb041. Bind the authorized actor and requested board to a versioned snapshot. Distinguish applied, unchanged and replayed results. Check conflicting IDs, stale retries, history disabled and clock use in commands.test.mjs. | No persistent receipt without a history event. |
| Live status actions | Merged #97, f470891. Share ordinary mark selection and standalone capability checks. Two synchronous quick actions used to replace a neighbor after a move. Check the live ID and mark before Tasks. Verify newer text survives. | UI identity is local to the current board instance. No new IDs in Markdown. |
| Supported command permissions | Merged #98, f2b5e3a. commands.test.mjs and core.test.mjs verify all profiles, malformed overrides, exact approval, revocation, replay and denied linked sources. cardHistory.e2e.ts compares CLI completion, MCP replay and reopen, and UI reopen on both desktop versions. | Applies to list, complete and reopen only. External filesystem access bypasses grants. |
| Obsidian 1.16.2 header | Merged #99, 7b0d5c3. The host shadowed the plugin method in [the scheduled run](https://github.com/akremenetsky/kanban-starlane/actions/runs/52527880178). Renamed the method and pinned 1.16.2. settings.e2e.ts verifies all seven actions when switching between boards on both desktop versions. | Six affected specs and both Tasks integration specs passed on 1.16.2. |
| Shared desktop version | Merged #100, dda70da. WebdriverIO and the Linux crash probe now read scripts/obsidian-version.mjs. Both interruption points passed on 1.8.7 and 1.16.2 with one planning write and a blocked CLI write before recovery. | Process exit only. Power loss and independent synced copies remain outside the probe. |
| Standalone write journal | Merged #101, 71ac829 and 2fddabb. recovery.test.mjs interrupts real CLI children immediately before and after rename. Check temporary bytes and lock ownership. Preserve concurrent edits. | No automatic lock expiry. |
| Operator recovery | Merged #102, 344626e. Use [inspection and release](standalone.md#inspect-an-interrupted-write) after a local writer exits. Guarded and unguarded retries passed before and after rename. Ten conflict cases preserve the board and recovery evidence. | No agent recovery tool. Incomplete journals and unverified files need manual review. |
| Concurrent standalone processes | Merged #103. Hold a real MCP child at rename. Reject a live recovery and CLI writes to both the locked board and a second guarded board. After exit recover and retry once. With history disabled a committed write is recognized by revision and stale retries fail. Six targeted desktop spec runs passed on 1.8.7 and 1.16.2. | Local cooperating processes only. See [limits](standalone.md). |
| Shared card events | Merged #104, ec8bc4e. Both hosts derive placement and status events in core. Test same-title lanes, archive dates and transfers. | Identity matching, edit coalescing and persistence remain host responsibilities. |
| Same-board movement | Merged #105, 8861d62. Apply insertion slots in core and resolve Tasks once on a lane change. Normal and linked drops use the owning manager. cardMovement.e2e.ts reproduced a successor from the second call. | Cross-board transfer and combined linked ordering stay in the plugin. |
| Manual move actions | Merged #106, fca2845. Use the owning board and check current identity before Tasks. Verify the menu, double delivery, table append and reopen, and recurring Tasks on both desktops. | No new standalone commands. |
| Weekly pane regression test | Merged #107, 4ddbb0a. Two runs of #104 lost the node after editing on 1.8.7. Resolve the live summary and measure overflow in one browser call. | Test only. Keep the one-pixel tolerance and 44px touch target. |
| Offline secretary verification | Merged #115, 60b9715. [Compare setup snapshots](../../agent-kit/verification.md) for Hermes, OpenClaw and generic hosts. Test private receipts, scheduled scope, next runs, paused and duplicate jobs, revocation and shutdown. | Fictional evidence only. Section 6 still requires authorized live checks. |
| Archive selection | Merged #108, f7e0fcf. Share selection, placement and ordering for individual cards, lists and completed batches. The adapter supplies Tasks and timestamps. | Keep existing list prepend and card append order. |
| Archive targets | Merged #109, 7801fc0. Guard card and lane actions by rendered ID. archiveTargets.e2e.ts delivered two clicks for one linked card and reproduced two archived cards before the fix. | Only the owner writes the archive. |
| Restore operation | Merged #110, fdd7301. Restore only a uniquely identified card to a specific slot of the owning board. Test replay, collisions, history off, epic totals and relation persistence through a reload. | Core only by owner request. No new interface or command. Keep any archive date in the title. |
| Deletion and cleanup | Merged #114, f1d10b1. Core removes cards and lists and prunes history, relations and epic members for IDs that leave the board. deletion.test.ts verifies external Markdown history and collapse order on reload. | No standalone delete command. Retain archived and previously missing IDs, disabled history and unreadable blocks. |
| Creation and copies | Merged #111, ce865c2. Share insertion order and duplication in core. Check pasted block IDs against live, archived and reserved identities even with history off. | Obsidian parses new content and provides instance IDs. |
| Standalone move | Merged #116, fa4928f. CLI and MCP bind approval, replay and operator recovery to a same-board destination. Test preserved Markdown and epic membership after reload. | Status-changing moves, linked ordering, custom marks and recurrence require the plugin. See [local commands](standalone.md#move-one-card). |
| Desktop upgrade and parity | Merged #118, 5f5414d. Minimum and pinned desktop builds preserved settings, Markdown and history across a local 0.4.0 upgrade. CLI move replayed through MCP retained attribution after a desktop edit. See [upgrade rehearsal](testing.md#desktop-upgrade-rehearsal). | Mobile and published artifact verification remain open. |
| Desktop list test readiness | Local branch `fix/desktop-list-ci` on 7abb580. PR #120 failed 2 of 114 desktop specs. Wait for a stable insertion menu and the new list count before resolving the editor. Keep the forbidden lane visible and verify a real drag starts before testing refusal. Both affected specs passed on 1.8.7 and 1.16.2. | Included in 3cabead. See the separate same-file restore failure below. |
| Fast time entry | Merged #119, d8fea16. All three CI checks passed. Reproduced trailing digits from #114 and #117 CI locally on both desktop versions. Wait for editor focus and the active query in tagDates.e2e.ts before simulating pending input. | Keep the pending input cases when changing editor suggestions. |
| Creation actions | Merged #112, 4ce2d7a. Check the live ID before duplicating or inserting next to a rendered card. cardCreation.e2e.ts reproduced three cards from a repeated action. | Copy placement stays before the original. |
| Split identity | Merged #113, c7c59eb. The first line edits the live card. Additional lines create open cards. Verify custom marks, history, relations and epic membership after a reload, with and without history. | No new standalone command. |
| Live deletion | Merged #117, bcf1409. A stale menu after a move deleted a neighboring card on the old code. Check the rendered ID before any save or collapse change. | Existing history for externally removed IDs survives unrelated edits. |
| Standalone creation | PR #120, 1957328 on merged #119. Shared ID reservations and metadata checks, CLI and MCP approval, retry and interrupted-write recovery. 68 Node and 594 Vitest tests passed. Seven focused Obsidian specs passed on both 1.8.7 and 1.16.2, including a CLI creation replayed via MCP, completed in the UI and reopened with one attributed creation. See [example](standalone.md#create-one-card). | Single-line, ordinary open cards only. Changed titles and reserved IDs require inspection. |
| Live text editing | PR #120, 52041e0 on 1957328. Shared text guards and edit coalescing. 76 Node and 605 Vitest tests and docs passed. All 56 pinned desktop specs passed. On both desktop versions `cardEditing.e2e.ts` verifies a stale date menu after a move, an external Markdown update during typing and two edits with a timer, relations and epic membership after reload. Both Tasks 8.4.0 integration specs passed on both versions. | A stale editor submission preserves the newer file. |
| Inline draft conflicts | PR #120, 343f20d on 52041e0. An external Markdown update reproduced the missing warning on 1.16.2. All four cases in `cardEditing.e2e.ts` passed on 1.8.7 and 1.16.2, including edits from two panes, repeated submission, focus, Escape and a fresh edit. 76 Node tests, 607 Vitest tests, docs and all 56 pinned desktop specs passed. Repeated the four cases with Tasks 8.4.0 on both versions. The separate upgrade from 0.4.0 passed on both versions. In a parallel run 1.8.7 timed out opening the old board before upgrading. Repeat the upgrade test in isolation without Tasks, which adds a completion date to the fixture. | The owner chose a warning and an open editor. Drafts live only in the mounted editor. No disk storage or merge dialog. Mobile submit uses the same handler and has not been tested on a phone. |
| Standalone text edits | PR #120, 95c553a on 343f20d. [Edit one card](standalone.md#edit-one-card) via CLI and MCP. Verified title and revision checks, revoked approval after staging, interrupted writes on both sides of rename and refusal after a later edit. 86 Node tests, 612 Vitest tests, docs and all 56 pinned desktop specs passed. History and writer guard passed on Obsidian 1.8.7 and 1.16.2. Also verified the CLI edit, MCP retry and desktop edit with Tasks 8.4.0 on both versions. | Ordinary single-line cards only. History omits earlier text. Only the most recent recorded edit with matching current text can acknowledge a retry. |
| List operations | PR #120, 4e5e89e on 95c553a. Core validates list updates, insertion anchors and permutations of live cards. 91 Node tests, 617 Vitest tests, docs and all 57 pinned desktop specs passed. `listEditing.e2e.ts`, `laneDescription.e2e.ts` and `linkedLanes.e2e.ts` passed on 1.8.7 and 1.16.2. Reproduced a dropped card during sorting, conflicting title and description saves, missed completion flag and missing focus on insertion. | No new file syntax or standalone command. An external replacement with the same heading at the same position may be indistinguishable. Drafts live only in the open editor. |
| Card relations and epics | PR #120, f6a6ad7 on 4e5e89e. Core resolves both sides, checks for blocking cycles, edits epic membership and counts progress. On 1.16.2 both stale pickers linked to replacement cards before the fix. 107 Node tests, 631 Vitest tests, docs and all 57 pinned desktop specs passed. On 1.8.7 and 1.16.2, `cardRelations.e2e.ts` and `cardEpics.e2e.ts` passed with changed IDs, archive moves and concurrent membership. Tasks 8.4.0 status changes updated blockers and epic progress on both versions. | Keep blocking cycles editable and existing file syntax. New standalone commands remain out of scope. |
| History matching and recording | PR #120, 92d2a1c on f6a6ad7. Core matches instances before block IDs across active and archived cards. `historyIdentity.test.ts` reproduced a rebuilt card losing its ID to a new occurrence and a failed first edit for `^constructor`. 117 Node tests, 636 Vitest tests, docs and all 57 pinned desktop specs passed. Obsidian 1.8.7 and 1.16.2 passed history, creation and cross-board history tests plus three Tasks 8.4.0 integration specs each. | Keep time and ID generation injectable. Existing ambiguous IDs retain the previous tie breaks. No new commands or Markdown syntax. |
| Timer actions | PR #120, 7abb580 on 92d2a1c. Reproduced an old menu stopping a restarted session on 1.16.2. Core now checks the selected event, card identity and timestamp before writing. 124 Node tests, 642 Vitest tests, docs and all 57 pinned desktop specs passed. Obsidian 1.8.7 and 1.16.2 passed `cardTimers.e2e.ts`, `timerReport.e2e.ts` and `cardEditing.e2e.ts`, including linked ownership and independent timers after reload. | The event reference is local to the loaded board. Reopen the menu after a reload. No standalone command or format change. |
| Cross-board history | Local branch `refactor/core-transfer-history`, 2d8a9ae on [PR #120](https://github.com/akremenetsky/kanban-starlane/pull/120), 7abb580. Reproduced duplicate IDs on a list drag with history off and a transfer sharing events with an archived card. Core reserves incoming IDs together and carries history for card and list moves. 132 Node tests, 649 Vitest tests, docs and all 58 pinned desktop specs passed. On Obsidian 1.8.7 and 1.16.2, verified an unchanged pair of files after a warning, timer continuity, linked menus, drag, interrupted transfers and both Tasks 8.4.0 integration specs. | The owner chose to block a move when a selected source ID shares events with another card, including the archive. Disabled or unreadable destination history still cannot receive events. No standalone transfer. |
| Linked list ordering | Local branch `refactor/core-linked-order`, 3cabead on 2d8a9ae includes the desktop test fixes. Core merges slots and references, follows renames, plans drops against loaded boards and checks the resulting order. On 1.8.7 and 1.16.2 deleting a card during a drag previously moved its neighbor. Verify the card and links before applying a gesture once. 145 Node tests, 655 Vitest tests, docs and all 58 pinned desktop specs passed. After extracting slot removal and order updates, reran eight relevant specs on both versions plus linked lists and two integration specs with Tasks 8.4.0 on both. | Keep loaded board access, Tasks, persistence and recovery in the host. A refresh that replaces the selection requires another drag. |
| Status routing and recurrence | Local branch `refactor/core-status-routing`, f2a2faa on 3cabead. Core validates the selection, preserves identity across Tasks rebuilds and routes the completed occurrence. On both desktop versions the old handler overwrote a neighbor after a move inside Tasks. Reproduced inherited block IDs with recording off. 153 Node tests, 669 Vitest tests, docs and all 59 pinned desktop specs passed. On Obsidian 1.8.7 and 1.16.2, five focused specs and four Tasks 8.4.0 integrations passed per version. Verified owner routing, one daily successor, alternate DONE, interrupted transfers, malformed results and standalone timestamp parity. | Tasks still resolves custom cycles and recurrence in the host. No new standalone capability or syntax. Try `Boards/Status routing.md` on a disposable copy. |
| Final board audit | Local branch `refactor/core-board-audit`, f75f341 on f2a2faa. Centralized live menu selection, list reordering, transfer insertion and removal, external drops and the archive limit. Reproduced wrong-card moves, a missing linked send action, a stale list drag, null collapse flags, a reused external block ID and source removal during a reload. 162 Node tests, 684 Vitest tests, docs and all 63 pinned desktop specs passed. Seven focused specs and four Tasks 8.4.0 integrations passed on each of Obsidian 1.8.7 and 1.16.2. | The plugin owns the clock, Tasks, view state, settings, storage and journal recovery. No new file syntax or standalone capability. |
| Section 1 exit | `standaloneExit.e2e.ts` runs CLI completion, an MCP replay and a refused recurrence before Obsidian opens a disposable vault. The desktop test repeats the operation through the UI on a second board. Verified exact bytes, matching event times, actor, operation ID, dependency and both resolved links. | The test runner initially has a separate profile open. The target vault has no live writer. |
| Standalone archive and restore | Local branch `feature/standalone-archive`, b2d6254 on f75f341. [Archive and restore](standalone.md#archive-and-restore-one-card) share placement and event rules with the plugin. Verified archive limits, attribution, stale and recorded retries, changed grants after staging and interruption before and after rename. 186 Node tests, 687 Vitest tests, all 64 pinned desktop specs and the docs build passed. Five focused specs passed per version on Obsidian 1.8.7 and 1.16.2, including an unfinished blocker restored to a completing list. | The two actions preserve the checkbox. No deletion, standalone transfer or recurrence. Only board-local preferences are visible. See `Boards/Standalone archive.md`. |
| Secretary access and shutdown | Local branch `test/planning-delivery`, 429ccd0 on b2d6254. Reproduced ambiguous job aliases, unchecked access in manual mode, hidden recipient and permission errors on duplicate jobs, and invalid dates and zones with missing jobs. All 27 agent kit tests passed. | [Offline snapshots](../../agent-kit/verification.md) use fictional receipts. The owner skipped live provider checks. |
| Desktop installation and release files | Local branch `test/planning-delivery` on 429ccd0. 188 Node tests, 693 Vitest tests, all 64 pinned desktop specs and docs passed. Rechecked first run, planning and upgrade from the published 0.4.0 files on 1.8.7 and 1.16.2. Tested touch in desktop mobile emulation. Verified the [release run](https://github.com/akremenetsky/kanban-starlane/actions/runs/44898500973) with Sigstore, including workflow identity, issuer, tag, commit 769e517 and the digests of all three assets. Rebuilding the tag reproduced the published bytes. | No native mobile run. The current plugin builds without optional tools. The workflow is unchanged. Only the published tag has verified provenance. |

**Integration checkpoint:** [PR #120](https://github.com/akremenetsky/kanban-starlane/pull/120)
includes the branches through 8c06627. The earlier desktop test fixes are already
in 3cabead. Do not reapply a83bf19. On December 31 the resumed CI runs for
#120–123 all failed on list insertion. [The #120 run](https://github.com/akremenetsky/kanban-starlane/actions/runs/52819714291)
passed 127 of 128 specs. A file-only restore of the same leaf reproduced the
missing collapse flags on 1.8.7 and 1.16.2. After restoring the missing settings,
both versions passed the insertion test. The linked planning test now explicitly
chooses Edit card because [#122](https://github.com/akremenetsky/kanban-starlane/actions/runs/52838191659)
opened tag search. Both focused specs passed together on both versions.
Local checks passed with 188 Node and 693 Vitest tests.

[PR #120](https://github.com/akremenetsky/kanban-starlane/pull/120) merged as
943f938 and [#121](https://github.com/akremenetsky/kanban-starlane/pull/121) as
311b966 after all three checks passed. The combined branch passed 134 desktop
specs locally. Both CI runs of #122 at f5f0974 lost a tag suggestion on 1.8.7,
once in table and once on the board. Blurring the field reproduced the failure
on both versions. Explicitly selecting the field and checking its focus before
choosing a tag passed all six filter cases per version even with a forced blur.

The owner authorized updating and merging #122 and #123 in order after each
head passes CI. Check GitHub before resuming. Retarget #123 to `main` once
#122 merges. Use the merged `main` for subsequent work.

All six sections are complete within the desktop scope agreed on 2026-12-30.
The owner skipped live delivery and scheduling. Do not send, schedule or connect
a real provider. Resume the [mobile rehearsal](testing.md#mobile-install-and-upgrade-rehearsal)
only when the owner requests device testing. Keep multi-file standalone writes
and publication out of scope.
The previous handoff recorded owner authorization for pushing, ordinary PRs and merging after green CI.
#48 already contains #44 and #47.
Do not replay the separate UI worktrees. The combined code is in Git.

The [card roadmap](card-roadmap.md#integration-handoff) follows #120 with
cross-board relations (#121, 869e134) and cross-board epics (#122, a676d42).
The guide and README follow in #123. The owner separately authorized all
three integrations on 2026-12-31, subject to the CI gate above.

### Where to resume in the code

- The desktop UI writes open boards through `src/view/KanbanView.tsx` and
  `src/state/StateManager.ts`. A debounced save may still be pending when the disk revision
  matches. Background boards use `Vault.process` with an expected revision. The CLI and
  MCP use `packages/cli/src/commands.ts` and share an optional guarded session with the plugin.
  See `writerGuard.e2e.ts`, `session.test.ts` and `tests/core/commands.test.mjs`.
  Keep using disposable copies. A disabled plugin or external editor does not participate.
- The session guard tracks the final view handoff and in-flight background writes
  through `src/plugin/session.ts`. See the crash probe for Linux process termination.
- Renames now use the transfer queue. Renderer reload tests cover lanes and daily Tasks repeats. A changed
  planning note is protected by revision checks and `tests/unit/planning/store.test.ts`
  verifies mapping-only recovery after reload. The UI offers explicit retry after reload.
  The crash probe covers the gap before the planning checkpoint. No automatic retry should repeat the board transfer. Check
  `src/state/linkedMove.ts`, `src/planning/store.ts`, `packages/core/src/planning/transfers.ts`
  and `linkedPersistence.test.ts`. Keep standalone transfers disabled until safe retries are verified.
- Planning lives in `src/planning/` and `packages/core/src/planning/`. The UI stores
  snapshots in one note. It reconciles today's final observed status on load. It cannot
  recover unseen intermediate transitions. Offline renames preserve the original path. Reused path and ID pairs remain ambiguous. Review timing uses recorded history in the selected snapshots.
- The installation kit, wizard and recommendations are local. Real delivery, scheduling,
  physical mobile behavior and multi-device sync remain unverified. Keep the ordinary
  installation unchanged and use test profiles only.

## 1. Independent core first

- [x] Establish workspace packages and a host-independent TypeScript core. Keep the plugin
      entry, manifest ID, release workflow and plugin build outputs stable. Extend CI checks
      to cover new packages. Prove that importing the core requires neither Obsidian nor a DOM.
- [x] Characterize current parse, save, move, check, archive, relation, epic and history behavior.
      Compare the same fixtures through the plugin and standalone adapters. Include malformed
      blocks, legacy inputs, linked lanes and Tasks statuses. Preserve unchanged bytes.
- [x] Define typed command results, board and card identity, actor, clock, operation ID,
      revision and capability checks. Extract an end-to-end complete/reopen command before
      migrating the rest. Compare outcomes for UI, standalone and simulated agent calls.
- [x] Reject cooperating CLI and MCP writes during an opted-in local Starlane session.
      Cover pending edits, reload, stale locks, refused writes and recovery after cleanup.
- [x] Hold the optional host marker during final view saves and background board writes
      across plugin unload (writerGuard.e2e.ts and session.test.ts).
- [x] Verify the destination before removing the original through the linked board menu and cross-board drag.
- [x] Follow direct goal links and current week and day references across a confirmed
      linked menu move with an occupied destination block ID, preserving snapshot identity.
- [x] Retry a failed planning write from the workspace in the same session. Reload the
      note, preserve external edits and never repeat the move (see planningRecovery.e2e.ts).
- [x] Retry conflicting board renames and transfers in order against the latest plan.
      Preserve external edits and refuse automatic relinking across reused paths.
- [x] Checkpoint pending link changes before writing the plan. Restore explicit retry
      after restart, isolate planning folders and preserve externally changed notes.
- [x] Recover the source removal after an interruption between board saves.
      Verify both revisions and refuse changed files, including an unsaved destination.
- [x] Verify whole-lane and daily Tasks transfers after a renderer reload.
      Restore date-only repeats without invoking Tasks a second time.
- [x] Verify a forced desktop exit after destination persistence and after both board
      writes, including a stranded session guard and a single planning update on retry.
- [x] Add durable storage coordination. Test repeated commands, simultaneous edits, stale
      files, unsaved views, partial failure during transfers and safe recovery. Prevent
      overwriting newer work. Document limitations of separate synced vault copies.
- [x] Validate ordinary card text edits and coalesce adjacent history events in the core.
      Verify the live identity and revision before applying host-parsed text.
- [x] Share list creation, insertion, field updates and sorting. Check the original position
      and heading, retain live cards and protect linked rename notifications and collapse order.
- [x] Share same-board relations, active blockers, blocking cycle detection, epic changes
      and weighted progress. Preserve Tasks classification and discard stale choices,
      including tentative ID allocation and size removal.
- [x] Match card history and determine block ID ownership in core before deriving events.
      Cover copied and split cards, Tasks rebuilds, archives, transfers and unreadable history.
- [x] Share timer start and stop validation and event generation. Keep the display clock
      in the plugin and protect restarted sessions against stale menu actions.
- [x] Share block ID reservations and cross-board history for card and list transfers.
      Stop before either write when a selected source ID has multiple owners and events.
- [x] Share linked list merging, slot updates and drop planning. Preserve unavailable
      sources, reserve IDs per file and reject stale selections and repeated gestures.
- [x] Share status replacement and automatic routing, including custom DONE marks,
      both recurrence orders, stale actions, linked ownership and standalone event times.
- [x] Move remaining board mutations and history generation behind shared operations.
      Use existing plugin integration adapters for host-specific capabilities.
      See `menuMoves.e2e.ts`, `laneMovement.e2e.ts`, `externalDrop.e2e.ts`,
      `archiveTargets.e2e.ts` and [the exit test](testing.md#offline-completion-and-desktop-parity).

**Exit check.** With Obsidian closed, complete an ordinary task on a disposable vault copy,
retry the request and reopen the vault. Verify one completion, matching timestamps and actor,
stable links and no unrelated edits. Repeat through the UI. Verify unsupported recurrence
fails explicitly without a partial write.

## 2. Completion semantics and optional agent access

- [x] Offer an opt-in board destination for checkbox and standalone status actions.
      Verify ordinary UI and standalone parity through reopening (standalone.test.ts).
- [x] Verify linked ownership with zero, one and several completing lanes and routing
      off. Cover a conflicting destination on the viewing board (linkedCompletion.e2e.ts).
- [x] Verify intermediate and alternate Tasks DONE routing (completionRules.test.ts).
- [x] Refresh custom Tasks completion definitions while boards are open.
      See statuses.e2e.ts, tasks.e2e.ts, liveTasks.test.ts and completionRules.test.ts.
- [x] Separate archive state from completion in epic totals, blockers, reports and goal counts.
      Preview impact on existing boards and provide an explicit transition. Verify 4/10
      completed with three unfinished archived, restore, archived blocker and bulk archive.
- [x] Deliver list, complete and reopen via CLI and MCP using the same command adapter.
      Test offline writes, retries and refusal with a guarded open board (commands.test.mjs,
      cardHistory.e2e.ts and writerGuard.e2e.ts).
- [x] Support a same-board ordinary move and a single open card creation through CLI and MCP.
      Check approval, destination, retries, interruption recovery and desktop history.
- [x] Edit ordinary single-line card text through CLI and MCP. Verify both titles,
      the owning board, block ID and revision, history preference and replay after a later edit.
- [x] Extend command coverage to other supported mutations and verify each host capability.
      Archive and restore one ordinary card by ID on its owning board. Compare desktop
      placement and history with both adapters. Verify all seven exposed write commands
      against the local session guard and check the read-only listing on both adapters.
      See `standaloneArchive.e2e.ts`, `archiveAccess.test.mjs` and `hostCapabilities.test.mjs`.
- [x] Enforce permission profiles, source allowlists, overrides and confirmation across adapters.
      Test denied operations, revoked grants, missing approvals, replay, stale approval and
      unauthorized linked sources. Do not depend on prompt compliance.

## 3. Card design and workspace

- [x] Implement priority-aware +N overflow and check 205, 272 and 370 px (overflow.test.ts).
- [x] Complete the overflow matrix for both themes, EN/RU, keyboard, touch and secondary windows.
- [x] Introduce the Planning tab, ribbon and command palette access (register.tsx and planning.e2e.ts).
- [x] Verify board, table and list navigation, table scope and visibility independent of collection.
- [x] Add a resizable weekly pane with independent horizontal board scrolling. Check that the
      final lane stays reachable, widths remain unchanged and mobile has a compact alternative.
- [x] Integrate variant C, goal context, filters and quick actions as their data becomes available.
      Verify real linked cards with priority tint, epic, blocked state, deadline and relations.
      Keep empty cards compact and preserve existing drag and inline editing behavior.

## 4. Goals and periods

- [x] Agree and document the additive Markdown schema and sample files. Implement folder
      selection, reusable areas, period defaults and overrides, parent links and cycle checks.
- [x] Deliver numeric goals, dated measurements, confidence, progress, applicable pace and
      manual review. Test negative direction, zero denominator, overshoot, custom boundaries,
      open-ended periods and goals spanning different horizons.
- [x] Prefer direct links over epic inheritance and count qualifying activity once per owning
      board and block ID in the core (planning.test.ts).
- [x] Verify inherited and direct labels on linked epic members, movement within the
      owner and a cross-board drag with another card sharing the same ID.
- [x] Follow a loaded board through a rename and disable missing tasks until a matching
      source returns. Verify the original daily plan is intact after restoration.
- [x] Serialize consecutive renames behind a pending planning write. Check that the
      pending change survives and the final owner path is used.
- [x] Verify cross-board goal activity totals after transfers and with unrelated tasks
      sharing a title. Cover offline renames separately.
- [x] Add recurring and cumulative goals, maintenance ranges and milestones. Verify that
      a preparation task, repeated completion and archival cannot inflate event counts.
      Test six sessions in one week followed by none.

## 5. Week, Today and review

- [x] Select weekly outcomes and original tasks across boards, with or without goals. Keep
      the pane and full view consistent. Support manual rollover and flag inactive work.
- [x] Capture the morning plan. Track work added later, removals, reopening and carry-over.
      Verify eight planned, six added, four planned and five added tasks completed. Report
      4/8 planned and 9 completed overall. Preserve the baseline after edits.
- [x] Show counts, comparable weights, missing estimates and interruption reserves
      (Workspace.tsx and planning.test.ts).
- [x] Complete the measured time integration.
      Leave WIP unchanged. Reuse the [timer roadmap](card-roadmap.md) before reporting
      measured hours. Test overlapping intervals, missing history and incompatible scales.
- [x] Capture explanations and next actions, export Markdown for custom board selections
      and surface missing days (planning.e2e.ts and report.test.ts).
- [x] Show median lead time for distinct cards completed in the period and count missing evidence.
- [x] Surface open unarchived cards with seven days of inactivity at the review cutoff.
- [x] Compare numeric and maintenance readings and show missing data explicitly.
- [x] Confirm all primary flows work on a fresh desktop vault without an agent or CLI.
      Run `E2E_VERSIONS=all npm run test:e2e:fresh` for both languages and first-run paths.

## 6. Secretary, onboarding and delivery

- [x] Build the shared methodology and versioned Hermes, OpenClaw and generic instructions.
      Include the first conversation, goal discovery, project review, independent daily
      planning, weekly focus and review, period close and capacity coaching.
      [Kit 1.0.0](../../agent-kit/README.md) · prompt assembly checks in `tests/unit/agentKit.test.ts`.
- [x] Generate a scoped provider prompt in the optional wizard without enabling jobs
      (secretary.e2e.ts).
- [x] Check redacted snapshots offline for access, receipt, next run, duplicates,
      manual fallback and shutdown, including every active copy of a requested job.
- **Skipped by the owner on 2026-12-30.** Live provider checks for a private test
  notification, next run, manual fallback, setup rerun without duplicates,
  permission revocation and stopping jobs. No platform has a verified live receipt.
- [x] Read scoped Markdown recommendations as plain text and allow dismissal (recommendations.e2e.ts).
- [x] Verify expiry, offline use,
      malformed content, no note and switching providers without losing planning data.
- [x] Implement the four-step tour and test replay and dismissal without demo files
      (secretary.e2e.ts).
- [x] Verify automatic first-run behavior, skip persistence and ordinary board use in both languages.
- [x] Validate a clean desktop install and upgrade using just the three plugin files.
      Test optional tools separately. Exercise touch in desktop mobile emulation.
- [x] Verify the [release workflow](../../.github/workflows/release.yml) and the
      [0.4.0 attestation](testing.md#release-files-and-provenance) for `main.js`,
      `manifest.json` and `styles.css`. Publishing requires explicit owner approval.
- [ ] **Deferred by the owner on 2026-12-30.** Validate a clean install and upgrade
      in native mobile Obsidian on a test device.

## Decisions to make during implementation

These details do not block work on the core. Resolve each before its affected slice ships.

| Before                    | Decide                                                                                      |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| Concurrent writes         | Revision and retry storage, writer coordination, recovery and supported sync configurations |
| Legacy archive transition | Preview and opt-in mechanism, treatment of ambiguous historical entries                     |
| Goal links                | Direct-link precedence over epic inheritance, portable IDs and rename behavior              |
| Period snapshots          | Week start, time-zone boundaries, partial weeks, retention and deletion policy              |
| Agent setup               | Approval channel, provider capability matrix and optional tool distribution                 |
| Later enhancements        | Explicit cancellation and scope totals, age hints, saved filters and opt-in auto-archive    |

## Per-PR checks

Follow repository instructions. Keep PRs small and link each to a checkbox. Add regression
tests before behavior changes, update fixtures and [board format](board-format.md) for new
syntax, and document changed decisions in [decisions.md](decisions.md). Update user guidance,
EN/RU strings, sample vault and changelog for visible changes. Run `npm run check` and the
required real-Obsidian e2e suite for UI changes. Record evidence before marking work done.
