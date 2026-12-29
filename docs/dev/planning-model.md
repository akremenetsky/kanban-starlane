# Planning model

The TypeScript entry point is `packages/core/src/planning/index.ts`. These pure functions
do not read files, access the DOM, use the host clock or depend on Obsidian.

## Measured time

`reviewCards` selects distinct live identities from the filtered snapshots.
Resolve their current owner and read enabled history. `timerState` pairs
explicit start and stop events independently of the creation event required
for lead time. `reviewTimers` clips the intervals to local midnight through
the next midnight after the cutoff and unions them across all selected cards.
The adapter supplies absolute boundaries, including timezone offset changes.
An explicit zero-length pair counts as evidence. Missing evidence yields no
duration. Unmatched starts and malformed timer histories are flagged separately.

## Weekly decisions

`carryOutcome` keeps the source result and optional goal. It merges by exact
result and goal, deduplicating original cards by board and block ID across the
destination week. The host offers only live unfinished cards from the most recent
earlier plan. No new card links or past plan edits are implied.

`weekGaps` separates action coverage from seven-day measurement gaps.
`inactiveSince` uses the same timeline validation as Review. The Obsidian host
checks boards referenced by goal links, current and preceding weekly plans,
today and earlier open work. It skips unresolved members and disabled histories.

## Dates and goals

- Supply ISO calendar days (YYYY-MM-DD). Use `localDay(timestampMs, timeZone)` to convert
  instants before aggregation. `period(kind, anchor, options)` returns inclusive boundaries
  for the calendar period containing the anchor. Custom periods start at the anchor and
  require an end. Open periods have no end. Week starts use Sunday 0 through Saturday 6,
  defaulting to Monday. Persist the chosen week start when evaluating weekly goals.
- Each goal stores an `areaId` referencing a shared area with an ID, name, icon
  and color. The optional `parentId` references a goal in the same note. Omit
  it for roots. Neither relation changes the metric or period. See
  `test-vault/Goal examples/Planning.md` for a populated version 1 note.
  `goalHierarchy(goals)` indexes direct children in note order. Its
  `parentsFor(id)` excludes the entire subtree before editing.
- `validateGoals(goals, areas)` checks references, cycles, thresholds, measurement values
  and reviews. Resolve direct links before inherited links via `effectiveGoal`.
- `measurementChanges(goals, period, today)` compares numeric and maintenance
  observations within the goal lifetime through the earlier of today and period end.
  Last edit wins per day. Compare the latest observation in the period with the last
  earlier one outside it, a numeric baseline if the goal began in the period, or the
  first distinct observation inside it. Missing readings leave the delta undefined.
  Reports use the current goal definition and dated readings, without a historical
  record of edits to the definition.
- `goalProgress(goal, today, activities)` includes measurements and qualifying work up to
  the earlier of today and period close. For same-day measurements the last supplied
  value wins. Linear pace compares elapsed calendar days including today to raw progress.
  Only the display bar is clamped. Open-ended goals omit linear pace.
- Supply related completion events using owner board and stable block ID, after resolving
  transfers. An archive event is never a completion. Preparatory work sets `qualifies` to
  false. Linked copies and repeated completion of one card earn at most one credit in a
  period, in the first qualifying week. Each genuine recurrence needs its own card ID.
  Weekly goals count intersecting weeks including partial weeks, with an unchanged threshold.
  Open goals count weeks through today.

## Workload

`startDay` copies card references, titles, estimates, focus and capacity into a baseline.
Append ordered `DayChange` entries separately. `reviewDay` counts each owner/card once.
Withdrawal preserves the original commitment. Adding the same card again reverses withdrawal.
Reopening reverses completion without erasing evidence of the earlier action.

`workload` groups estimates by unit and scale. Supply the same scale ID only when point
weights are comparable. An unestimated task contributes to the missing count.
`reserve` takes one interruption total per comparable prior period, rounds the arithmetic
mean up, caps it at capacity and reports the sample count. No samples yields no estimate.
`trackedMinutes` accepts half-open millisecond intervals, clips to the report window and
measures their union. It cannot infer work from list residence.

## Standalone planning note, version 1

This note is separate from board files. The versioned payload is one reserved fenced block,
with the opening marker at the start of its own line. An empty example:

```starlane-planning
{
  "version": 1,
  "areas": [],
  "goals": [],
  "links": [],
  "weeks": [],
  "days": [],
  "reviews": []
}
```

The exported `PlanningData` interface defines the shape. Area and goal IDs are stable.
Each direct link binds one owning board path plus block ID to one goal. Its optional
`qualifies` flag distinguishes qualifying events from preparation. Snapshots retain original
identities even if a source is no longer available. A day contains its baseline and ordered
changes. Reviews store a period, conclusion and next action. The test in
`tests/unit/planning/note.test.ts` gives a populated example.

`readPlanning` returns empty data for a note without this block. `writePlanning` validates both
the current note and replacement, preserves surrounding prose verbatim, and keeps original
formatting for unchanged data. Only reserved block content is managed. Treat all strings
as inert text. Malformed, duplicated and unsupported blocks raise errors. Keep the original
file intact and request manual repair. The codec does no file I/O. The adapter must enforce
authorized storage paths, verify file revisions and avoid overwriting simultaneous edits.

## Reports

A daily card snapshot optionally carries its list title (`lane`) and an array of `tags`.
These are captured on selection and kept stable when the original card changes. Older
snapshots may lack either field. Group them under the missing label, never infer a past
list from a current one. Goal names are resolved from the recorded goal ID.

`periodReport` uses an inclusive range and optional owning board paths. It replays
changes against each day's original baseline. Group totals count daily commitments, so
a carried card can appear on multiple days. Multiple tags can include the same card.
The daily totals always count a given card only once. A missing snapshot represents
unknown coverage, including dates still ahead in the selected period.

## Card locations after a board transfer

A version 1 day may include `locations`, a list of pairs. Each `from` is a card reference
in the morning snapshot or an add event. Each `to` is its current owning board and block ID.
An absent mapping means the original address is still current. The codec rejects unknown
originals, duplicate mappings and two original cards resolving to the same current address.

```json
{"locations":[{"from":{"board":"A.md","blockId":"plan1"},"to":{"board":"B.md","blockId":"new2"}}]}
```

A confirmed UI transfer updates direct goal links and the current and future weeks.
Today and the most recent previous plan used for carry-over can follow the live card.
Multiple moves update the destination of the same mapping. A return to the original
address clears that mapping. Day events continue to refer to the original snapshot,
so a report still attributes the commitment to the original board and list.

The plugin uses the actual destination ID after collision resolution. It skips
ambiguous source IDs. Only confirmed operations in this plugin emit these mappings.
Moving Markdown manually does not produce a transfer event. Board files and the
planning note are separate writes. If the planning note changed concurrently, reload
and inspect both boards and the plan before repairing a link. Never retry a transfer
solely because its planning update failed.

A board rename follows the same file across all weeks, daily snapshots, events
and both ends of location mappings. After a conflict, the plugin queues renames
and transfers together per planning folder. Explicit retry rereads the
note, applies the operations in order and checks its revision again before writing.
Removed references stay removed. A different file occupying a rename path blocks
the retry.

A rename outside a running plugin has no observed source and destination pair.
Keep the stored path unchanged. A rename into a missing referenced path can
restore an already indexed board without another metadata event. Resolve each
block ID uniquely on that board before using its history for goal activity.
A matching title alone provides no evidence of identity.

### Local planning recovery

Before attempting the planning write, store the ordered updates with Obsidian's
vault-specific local storage API under `kanban-starlane:planning-recovery:<folder>`.
Version 1 contains an `updates` array. A transfer records the original and destination
card references, week and day. A rename records the old and new paths. When available,
the destination file path and creation time help detect replacement across restarts.
These are hints, not stable file IDs. No board content or planning prose is copied.

On startup, validate the record and offer explicit retry. Clear it after the plan
write succeeds or a reread shows no outstanding references. If the stored version is
unknown or the record has changed, preserve it and show a warning. A failed checkpoint
still permits an in-memory retry. The queue is local to one device and does not lock
other writers. This covers interruption during the planning write. It cannot guarantee
recovery before the board operations have completed or before local storage is flushed.

### Board transfer checkpoint

Before either write, the shared drag and linked menu path prepares both revisions
and saves a vault-local entry. Desktop waits for a strict IndexedDB transaction
under `kanban-starlane:board-transfers:v1` scoped by a digest of the vault path.
Legacy localStorage entries remain readable. Adapters without a desktop base path
retain the original localStorage behavior. Each entry
contains an operation ID, paths, source position, linked slot and optional lane
collapse information, block ID mapping, optional planning folder and original
day and week. SHA-256 digests identify the original source and both intended
results. For a recurring task whose title changes only at ISO dates, the entry
also stores changed date offsets and values, the checkbox mark and, when present,
the new block ID and creation timestamp. It stores no card title or note body. An unavailable journal stops the transfer.

The recovery command requires closed files and explicit selection. It never
inserts a second copy or calls the Tasks completion command. It checks the
destination and reconstructs the removal or next occurrence
from the exact original source revision. A different result, including a
recurring replacement that cannot be reproduced, requires manual review.
The source revision is checked inside Vault.process. An already saved source
skips removal. Planning then follows the saved IDs in the original period.
Finishing or dismissing clears only that record.

This is not a transaction across two files. Concurrent changes from another
device, loss of local storage, and termination before the checkpoint reaches
durable media can still require manual inspection.
