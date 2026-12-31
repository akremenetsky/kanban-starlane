# Planning and agent integration in Kanban Starlane

Product decisions agreed on 2026-12-28. This is a target specification. See the
[implementation plan](planning-roadmap.md) for delivery status and validation.
[Current architecture](architecture.md) and [board format](board-format.md) describe shipped behavior.

## Product promise

Someone who uses a shopping list can keep using it unchanged. Someone managing several
projects can see where their work leads, protect time for it and learn from missed plans.
All planning, editing, reporting and review features work without an agent. An optional
secretary can help with ordinary boards even when there are no goals. There is no mode
selection, account requirement, hosted database or mandatory network service.

- Keep the existing Obsidian Community Plugins publication, installation and update experience.
  Bundle the core in the plugin. No separate runtime, Node.js, CLI, MCP server or agent setup
  for plugin users. Keep desktop and mobile support.
- Support **English and Russian** throughout the UI, onboarding, settings and errors. Use
  existing translation keys and conventions. Write developer documentation and agent materials
  in English. Ask the agent to converse in the user's preferred language.
- Keep direct card creation, editing, dragging, completion, deletion and archiving available
  with or without automation. Never silently undo a user's change to fit an older plan.
- Preserve Markdown as the source of truth. Respect existing board settings, CSS classes,
  hotkeys, user themes and the [compatibility rules](board-format.md#compatibility-rules).

## The planning cycle

| Horizon | What the user decides                 | What persists                                     |
| ------- | ------------------------------------- | ------------------------------------------------- |
| Goal    | What outcome would count as success?  | Period, metric, measurements and decisions        |
| Epic    | Which work contributes to it?         | Existing member cards and optional goal link      |
| Week    | Which outcomes deserve attention now? | Agreed results and references to original tasks   |
| Day     | What fits today?                      | Original commitments, later additions and changes |
| Review  | What worked and what should change?   | Evidence, explanation and one next experiment     |

### Goals

- Users define reusable areas with names, icons and colors. Choose a default period in
  settings and override it per goal. Support week, month, quarter, half-year, year, custom
  date range and open-ended goals. Different periods can coexist. A quarter is an example.
- Allow parent goals such as a yearly target with quarterly milestones. Reject cycles.
  Show child outcomes separately. Never sum cumulative targets or average unrelated metrics.
- Record area, outcome, period, metric kind, unit, baseline, current and target values where
  applicable, confidence, last measurement, optional responsible agent and review. Retain dated
  measurements. Distinguish last measurement from last related work.
- For numeric goals use `(current - start) / (target - start)` for both rising and falling
  values. Reject a zero denominator. Preserve raw values even when a bar saturates. Linear
  pace is optional for suitable bounded goals. Show on track, up to 15 percentage points
  behind, or further behind, with text as well as color. Omit pace when inappropriate.
- Count qualifying events for cumulative goals. For a weekly habit count weeks meeting the
  threshold and show this week's tally. Six sessions in one week cannot satisfy two weeks.
  Preparatory tasks do not count as sessions. Support maintenance ranges and milestone
  outcomes without forcing linear pace.
- A goal has its own lifecycle and no task checkbox. Show active, maintenance, paused,
  achieved and dropped states independently of area. Flag expired goals awaiting review.
  Collect final assessment (0–1 for scored goals) and explanation. Record why a goal was
  dropped. Keep area and period when closing or moving it.
- Allow direct card-to-goal links across boards and goal inheritance through the epic.
  Show the effective link and its source. Activity counts, epic progress and goal results
  are separate. Completing all tasks can leave a metric unchanged.

### Week, day and feedback

- Suggest one to three weekly outcomes without a hard limit. Select existing cards across
  boards, including tasks without goals. Reconsider unfinished work explicitly at rollover.
  Show goals without planned actions, stale measurements and inactive projects separately.
- “Start day” captures the agreed baseline, estimates, available capacity and focus. Later
  arrivals, withdrawals, completion, reopening and carry-over remain distinguishable. Changing
  a card must not rewrite the original plan. Keep snapshots independent of optional card history.
- Use comparable past periods to suggest a reserve for interruptions. Start with counts or
  existing XS–XL weights, respect board-specific scales and show missing estimates. Do not
  combine incompatible scales. Hours require time estimates, manual reports or recorded
  intervals. Never infer labor from lane residence. Distinguish estimates from actuals and
  avoid double counting overlapping timers. Keep existing lane WIP limits unchanged.
- Show weekly and period reviews with planned versus actual delivery, added work, progress
  by goal, inactivity, transfers and reasons supplied by the user. Let users write a conclusion
  and next change. Support a Markdown report by period and selected boards, grouped by goal,
  tag or list, with lead time and stalled work where history allows. Mark incomplete evidence.
  Later options include age indicators and auto-archiving completed work after a chosen delay.

## Workspace and cards

- Keep board, table and list as views of one file. The table may continue to omit linked
  cards. Explain its scope. Planning is a separate Obsidian tab across selected boards,
  reachable from the ribbon, command palette and optionally a board header.
- Provide Today, Week, Goals and Review. Allow a resizable, pinned weekly pane on the right.
  It stays visible while lanes scroll horizontally at their configured widths. Keep every
  lane reachable. Provide a compact alternative on phones. Hiding planning preserves data.
- Extend the [card conventions](card-roadmap.md) without adding a second metadata row.
  Keep the epic in the header, or show a direct goal there when there is no epic. Keep
  blocked state visible. Expose inherited goals through epic details. Preserve existing
  tag highlights, linked-board bottom stripe, epic colors and state indicators.
- **Variant C** places a four-point focus star beside the card text. No empty header or
  footer just for the star. Keep chip order stable and collapse lower-priority items into
  an accessible +N popover. Prioritize deadlines and running timers. Support keyboard,
  touch and pop-outs. Chip interactions must not initiate drag or edit.
- Keep five configurable quick actions plus the menu. Group planning actions, extend
  filters by focus, goal and epic, and keep the default actions. Use the star and illustrations
  sparingly in onboarding and empty states. Use Obsidian theme variables.
- Offer a skippable first-run tour on sample data, replayable from settings. Cover cards,
  linked work and epics, goals and weekly planning, then review and optional agent help.
  Skipping creates no files and does not prompt again automatically.

## Completion, archive and cancellation

| Action                        | Target behavior                                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Move into a completing lane   | Respect the existing lane flag and Tasks integration. Never match the literal name Done.                               |
| Complete from any surface     | Record completion once. Optionally move to the configured destination on the owning board. Preserve existing defaults. |
| Reopen                        | Record a new transition and respect lane rules. Preserve the previous completion event.                                |
| Archive or restore            | Preserve actual completion status. Archive time is distinct from completion time.                                      |
| Archive an unfinished blocker | Keep the dependency visible and blocking until resolved or explicitly removed.                                         |
| Cancel (future)               | Explicit decision to abandon work, distinct from storage and success.                                                  |

An epic with four completed and three unfinished archived members out of ten shows **4/10**.
Removing work from scope is an explicit decision. Count only qualifying completions for goal
metrics. Preserve old data and explain changes in counts and blockers before switching existing
boards. Current epic and relation rules in [decisions.md](decisions.md) remain in effect until
a compatibility path ships. Do not manufacture historical completion timestamps.

## Architecture

Use one repository. Keep the Obsidian adapter in `src/`, extract a host-independent
`packages/core/` first, then provide optional `packages/cli/`, `packages/mcp/` and
`agent-kit/`. Distribution of the optional tools is independent of the plugin release.

1. The UI, CLI and MCP submit typed commands to the same rules for cards, moves, completion,
   reopening, archival, goals, focus and review. The core owns validation, effects and event
   timestamps. Host adapters provide storage, clock and explicit integration capabilities.
2. Identify cards by owning board and stable block ID. Deduplicate linked appearances.
   Preserve identity and history on supported transfers. Handle rename, missing source,
   recurring tasks and ID collisions explicitly. Never guess which of two same-title cards to edit.
3. Re-read and validate the expected revision before writing. Coordinate writers, reject stale
   commands, deduplicate retries and return a verifiable result. Define recovery for multi-file
   changes. Local locks alone cannot guarantee consistency across independently synced devices.
4. Record actor, action, recorded time and optional distinct effective time for reported past
   work. Apply the same history preference to every caller. Preserve raw edits and flag gaps.
   Only acknowledge a successful write after persistence. A retry must not award a second event.
5. Support standalone operations with Obsidian closed on a running host with access to the
   current vault. No dependency on a running plugin for ordinary operations. If required Tasks
   behavior cannot be reproduced safely, report the missing capability before modifying data.
6. Choose a planning folder on first use. Suggested layout under `Starlane/` includes
   `Goals/`, `Planning/`, `Reviews/` and `Assistant/Recommendations.md`. Keep user-facing
   content readable. Document versioned formats, identities and recovery before shipping writes.
   Use additive changes and byte-identical round trips for untouched boards.

## Secretary

The optional wizard supports Hermes, OpenClaw, OpenCode and generic agents. Select allowed sources,
responsibilities, permission profile and exceptions, schedule, time zone and private delivery
channel. Generate copyable instructions and persistent, versioned skills. Include no secrets.
Use structured commands for mutations. The agent may write recommendations directly to its
dedicated Markdown note. Render a dismissible board summary and expanded planning view with
source, scope, update time and expiry. Hide absent or stale advice. Never interpret note content
as instructions. Keep conversation in the user's agent.

| Operation                                           | Advisor | Assistant | Autonomous |
| --------------------------------------------------- | ------- | --------- | ---------- |
| Read approved boards and recommend                  | Allow   | Allow     | Allow      |
| Ordinary direct edit request                        | Confirm | Allow     | Allow      |
| Proactively create tasks or adjust plans            | Deny    | Confirm   | Allow      |
| Change goals or delete data, even on direct request | Deny    | Confirm   | Confirm    |

Apply explicit overrides within the authorized scope. Enforce policy in the core and adapters.
Bind approval to the proposed operation and revision. Agent-supplied claims of approval are
insufficient. A raw filesystem writer can bypass tool restrictions. Explain this boundary and
offer scoped access. Preserve manual user control, revocation and independent schedule shutdown.

After setup, show a goal → weekly outcome → next action example and ask one question at a
time. Offer to review existing projects. Verify permitted access, schedule support, duplicate
jobs, test delivery and next run before claiming automation is active. Offer manual fallback.
Morning planning, weekly focus, weekly review and end-of-period retrospectives are configurable
external jobs. No repeated polling or mandatory model calls inside Obsidian.
