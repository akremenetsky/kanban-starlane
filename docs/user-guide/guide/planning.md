# Planning

You can keep using ordinary boards alone, add goals and weekly focus, or also set up
a [secretary](secretary.md). All three workflows use the same cards. Creating, editing,
dragging and archiving cards still work without a plan.

## Start with one outcome

1. Choose **Open planning** from the command palette. Choose a folder and confirm setup.
   Starlane stores your plan in `Planning.md` there. Opening the tab alone creates no note.
2. In **Goals**, describe an outcome you can check. For example, “Three teams tried
   the prototype” is measurable. Choose a period and enter a baseline and target.
   Record a new measurement when a team tries it. Completing the invitation task
   alone cannot measure adoption.
3. Under **Week**, add an outcome and choose original cards from your boards. Alternatively,
   use **Add to weekly focus** from a card menu. **Pin week** keeps the week in a sidebar.
   Removing a card from the week keeps it on its board.
4. In **Today**, adjust the suggestions and available capacity. Choose **Start day** to
   freeze the morning plan. Add incoming work separately. Check the original card from
   either view. Review shows how much of the morning plan survived and what arrived later.
5. In **Review**, select a week, write down the main reason for a change and one adjustment
   for next week. A missing snapshot is a gap in the data. Card counts and estimates do
   not measure hours worked.

## Reuse an area and choose dates

Choose **New area** to give a group of goals a name, icon and color. Select that
area again for related outcomes. Each goal keeps its own status and dates.

Set **Default goal period** in plugin settings. New goals start with that choice
(quarter by default). Change the reference date or period to preview the exact
dates before saving. **Custom dates** includes both endpoints. **Open ended**
has no end date. Saved goals keep their dates when the default changes.

## Link goals across periods

Choose **Parent goal** when creating or editing a goal. For example, link a
quarterly milestone to an annual outcome. The parent lists its immediate children
with their individual statuses. Open each goal's card for its own measurements.
Progress stays independent, even when two targets use the same unit.

Choose **None** to detach a goal. Moving it keeps its children attached.
The parent picker excludes the goal and all its descendants to prevent loops.

## Reconsider previous work

Start with one to three outcomes in **Week**. You can add more. Set an optional
**Outcome goal** for context without changing any card links. Choose cards from
different boards for the same result.

Expand **Reconsider last week** and check the start date of the most recent
earlier plan. Choose one card or **Carry unfinished cards** for that outcome.
Completed, archived, unavailable and already planned cards are skipped.
Matching outcome names and goals share a group. The earlier plan stays intact.

## Check this week

Expand **Check this week** in Week or the sidebar's week editor. It appears
when at least one list has entries.

- **Goals without weekly cards** covers current active and maintenance goals.
  An available, unarchived card counts for its outcome goal and its own direct
  or inherited goal. An empty outcome does not count.
- **No measurement for 7 days or more** covers numeric and range goals.
  The clock starts at the beginning of the goal period until the first reading.
- **Epics without recorded activity for 7 days or more** shows open epics on
  boards referenced by planning. The date is the latest recorded event across
  the epic and its members. Missing or inconsistent histories are skipped.

## Keep the week beside a board

Choose **Pin week** from the command palette or from Planning. The star tab in
the right sidebar shows the week start and the completed card count for each
outcome. The count measures tasks, separate from goal measurements. Checking
a task here changes its original card. Its board path appears below the title.

Drag the inner edge of the sidebar to resize it. Scroll the board horizontally
to reach later lists. The week stays in place. On a phone, open the right drawer
to check the week and close it to return to the full board.

Choose **Edit week** to change outcomes and select cards. **Show summary** returns
to the compact checklist. Closing the tab leaves the plan intact.

## Controls and data

- Global settings choose the week start and default goal period. Each goal can use its own
  dates. Hiding planning on cards leaves the Planning tab and its data available.
- **Choose a goal** links a card to an outcome. A direct link takes precedence over
  an epic. Open the epic label on a member to see whether the goal comes from
  the epic or the card itself. This also works on linked boards.
  Choose the event option only if completing that card counts toward the metric.
  Each distinct occurrence needs its own card. History must be enabled to count events.
  Turning off **Card history** on a board excludes its saved events from goal totals
  and last activity. Turning it back on includes those records again. Changes made
  while recording was off have no event timestamps.
- References use the original board path and a Markdown block ID. Linking may add an ID.
  A missing or ambiguous card cannot be checked from Planning. Use the board to resolve it.
  Use board view to manage links. Table view has no planning controls.
- In board settings, **Move completed cards to** offers uniquely named lists marked
  complete. Reopening keeps the card in place. **Keep archived tasks open** counts
  unfinished archived members as unfinished and keeps their dependencies active.
  Both options are off by default. Neither changes old timestamps or WIP limits.
- For a repeating task, the completed card keeps its links and moves to the
  configured list on its own board. The next occurrence stays in the original
  list. If another action changes the board while Tasks is processing the
  checkbox, check the updated card before trying again.
- When you save custom statuses in Tasks, Starlane updates open boards and
  today's plan. A mark newly classified as DONE can unblock other cards and
  make an existing qualifying event count. Switching it back can reopen today's
  work. The board file and recorded event times stay unchanged.
- Keep the structured block inside the planning note intact. Back it up with your vault.
  If a concurrent change prevents saving, reopen the current note and check it before retrying.
  Avoid simultaneous edits from another device or a standalone tool.

## Numeric progress and pace

A goal to cut defects from 12 to 2 is 80% complete at 4 defects. At zero defects
it shows 120%. At 14 defects it shows −20%. The bar stops at either end while
the number keeps showing the actual result.

Select **Show linear pace** for a goal with an end date if you expect steady
progress. Starlane compares progress with the share of calendar days elapsed,
including today. Halfway through, 50% or more is **On track**, 35% to just
under 50% is **Slightly behind**, and anything lower is **Behind**.
Open-ended goals have no pace comparison.

### Dated readings

The baseline and target must differ. A decreasing target works just like an
increasing one. Choose **Edit goal** to add a value and its measurement date.
Open **Measurements** to see readings by date, newest first. If you enter
a correction for the same day, both entries remain visible. The last entry
for that day takes precedence. Readings after today or outside the goal period
stay in the history and do not affect the current result.

### Review a goal

When **Review overdue** appears, open **Edit goal**. Write what happened
and choose a status. **Achieved** and **Dropped** require an explanation.
If you add a score from 0 to 1, explain the score even if the goal stays
active. A score of zero is a recorded assessment. Leave the field blank
to skip scoring. The review keeps the area and period unless you change them.

**Confidence** describes your outlook. Choose **None** to leave it unset.
It does not change the measured result or final score.

## How completed cards count

Two interviews with the same title can both count if you link each card as an event.
A preparation task linked without **Count as an event** adds no credit. Moving a
card with its history to another board in Starlane keeps its link even if the
destination needs to assign it a new block ID.

Reopening an interview removes its credit while it is open. Completing it again
restores one credit. Archiving a completed interview keeps its credit. For weekly
goals the first qualifying completion in the goal period determines the week.
For **Events per week**, set the number of events required in each week.
**Weeks meeting target** counts weeks, while **This week** shows events.
With a target of three, six practice sessions in week one and none in week two
give you 1/2 weeks and 0/3 events this week. Use **Total events** to count all
six sessions across the period. Both targets must be positive whole numbers.

A weekly goal keeps the first day of the week it had when you created it.
Changing the planning default applies to new goals. A partial week at either
end of a period has the same target as a full week.

## Ranges and milestones

Choose **Maintain a range** when a value needs to stay between two limits.
For a feedback score from 3 to 5, both 3 and 5 are in range. You can leave
the unit blank. The goal shows the latest reading within its dates through
today. Without a reading it shows **No measurement in this period**.

Choose **Milestone** for a single outcome such as publishing an edition.
Set its status to **Achieved** and write a review. The goal shows the date
you marked it achieved. Editing the review later keeps that date. A milestone
earns credit only when its achievement date falls within the goal period.

## Repair links after moving a card

If a card moved or a board was renamed but the plan could not update, open **Planning** on the same
device, even after restarting Obsidian. Check the source and destination shown in the notice.
Choose **Retry planning links** to reread the plan and update the links. This action
only changes the planning note. Renames and moves are applied in order, keeping edits
to your text and weekly outcomes. If another file now occupies a rename path, check
both files and repair ambiguous links manually. If the note is damaged, restore its
planning block first.

The retry list is local to this vault, device and planning folder. Restarting restores
the list without moving any cards. Check both boards first. If a card appears twice,
use [Recover interrupted transfer](linked-lists.md#recover-an-interrupted-transfer) before repairing links. A missing or replaced board can prevent
recovery. If you already repaired the note manually, retry to clear completed entries.

If Obsidian reports that recovery storage is unavailable, retry before closing the
plugin. Clearing local app data can erase the list. If the app stopped during the
board move itself, there may be no entry yet. Check both files and the plan manually.

If you rename a loaded board in Obsidian, Planning updates its references.
When the board disappears, the linked task becomes unavailable and its checkbox
is disabled. Restoring the board at the same path with the same card block ID
reconnects it. Avoid reusing both identifiers for unrelated tasks.

If the board was renamed while Starlane was off, the plan keeps the old path.
Starlane cannot identify a moved card by title alone. Check that the old path
is free before restoring the original name. After Planning reconnects, you can
rename the loaded board again in Obsidian with Starlane running. History left
behind without a unique matching card contributes no goal activity.

## Share a period review

In **Review**, select a week, month, quarter, half-year or year by choosing a date in it.
Save your conclusion and next adjustment. Expand **Markdown report** to preview the text,
choose boards and group by goal, tag or list. Use **Copy report** to paste it into a note.
Starlane sends nothing. The report leaves out your general conclusion and next adjustment
when you exclude a board. Review goal names before sharing.

**Median lead time** shows calendar days from creation to completion. A card
created and finished today contributes zero days. If you reopen and finish it
again, the review uses the last transition into a completed state by the end
of the period. Each distinct card from a daily plan or later addition counts
once, even across several days. The board filter uses the original plan.

**Last recorded activity** lists open, unarchived cards with no history event
for at least seven calendar days, oldest first. The cutoff is today for the
current period and the last day for a past period. Edits, moves and status
changes count. Expand the list to see snapshot titles and dates. The exported
summary includes counts and the median, leaving the titles out.

Both figures depend on the available board history and current completion
settings. Missing cards, disabled history and missing creation events appear
under **Insufficient history**. A dash means no eligible completion. Work
outside Starlane can leave gaps. These figures do not measure hours worked.

**Goal measurements** works even without daily plans. If you recorded 12 defects
last Friday and 4 this Wednesday, this week's review shows both dates and a change
of −8. A negative change can be good when the target is lower. Closing a card does
not change a measurement.

For numeric goals and maintenance ranges, the comparison starts with the last reading
before the period. A numeric goal started during the period uses its baseline instead.
Otherwise, two different dates within the period are enough. With insufficient data
you see which measurement is missing. Excluding any board hides this section because
a goal can span several boards.

Daily totals count each original card once per day. A carried card can appear on several
days and a tagged card in several groups. Days without a snapshot include future dates.
The report counts planned and added cards. It does not estimate hours.

### Tracked time

**Tracked time** uses [card timers](cards-and-lists.md#card-timers) from the
selected boards. It includes cards in daily plans and later additions for the
period, even if a card was planned more than once. Cards outside those plans
are excluded. Only the portion inside the selected calendar dates counts.

If two cards ran from 10 to 12 and from 11 to 13, the total is **03:00:00**.
Hours can exceed 24. Running timers are listed separately until stopped.
A dash means no finished interval was found. Disabled history, unavailable
cards and missing intervals leave gaps. Estimates, card sizes and time spent
in lists never contribute to the total.

## Start the next day

Before starting a day, expand **Reconsider unfinished work** to select tasks from the
last recorded plan. Completed, archived, unavailable and withdrawn cards are excluded.
Weekly focus can already include a previous task. Review the suggestions and remove any
you do not intend to take on. Starting the day marks repeated commitments as carried over.
You can withdraw a planned or later addition without removing it from its original board.

On loading the plan, Starlane checks today's recorded card states against the available
boards. It can catch a completion or reopening made offline. It leaves earlier days intact.
Only the final observable status can be recovered. Missing transitions and the time spent
on a task cannot be reconstructed from this check.
