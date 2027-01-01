# Goals and progress

A goal describes the result you want to see. On *Atlas launch*, the card
*Invite the first 50 hikers* tracks the invitations you send. The goal *Open
the beta* measures how many testers actually joined.

## Create a goal

1. Run **Open planning**, then choose **Goals** → **New goal**.
2. In **Outcome**, enter *Open the beta*. Choose an **Area**
   or use **New area** to give related goals a shared name, icon and color.
   Each goal keeps its own dates and status.
3. For a beta running through December and January, choose **Custom dates**
   under **Period**. Enter December 1 as the **Reference date** and January 31
   of the following year as the **End date**. Check the dates in the preview.
4. For **Metric**, choose **Number**. Set **Baseline** to 0, **Target** to 50
   and **Unit** to *testers*. Select **Save**.
5. If nine testers have joined by December 18, [record a measurement](#record-a-measurement)
   of 9 on that date. On December 29, enter the new total of 18. The goal
   shows 36% progress.

![Goals for offline reliability, beta testers and store assets with their targets and linked weekly outcomes](../assets/goal-measurements.png)

A goal card shows the linked outcomes for the current week under **Weekly focus**.
Completing the cards in an outcome does not change a numeric measurement.

### Choose a metric

| Metric | Example | How progress changes |
| --- | --- | --- |
| **Number** | Fifty testers joined the beta | Record the latest value against a baseline and target. |
| **Maintain a range** | Keep feedback scores between 3 and 5 | Record a reading and check whether it falls within the limits. |
| **Total events** | Complete six interviews | Link one card per interview and count its completion. |
| **Events per week** | Complete three interviews each week | Count how many weeks reach the target. |
| **Milestone** | Publish the beta | Mark the goal achieved and write a review. |

### Choose dates and a parent

New goals use the **Default goal period** in [Planning settings](../settings/planning.md),
initially a quarter. You can choose a week, month, quarter, half-year or year.
**Custom dates** includes both endpoints. **Open ended** has no end date.
Changing the default leaves saved dates alone.

Use **Parent goal** when creating or editing a goal to connect a quarterly
milestone to an annual outcome. The parent lists immediate children and their
statuses. Each goal has its own measurements, even when two goals use the same
unit. Select **None** to detach a goal. Its children stay attached to it.
The picker excludes the goal and its descendants to prevent loops.

## Link cards and epics

In board view, right-click a card and select **Choose a goal**. Select the goal
name to give the card context, or the entry with **Count as an event** if doing
the task itself earns credit toward an event target. Table view has no planning
controls.

Link the *Offline maps* [epic](../projects/epics.md) to *Improve offline reliability*
to give its members a common goal. Open the epic label on a member to see where
its goal comes from. A direct link takes precedence over an inherited one,
including across boards. Select **Remove direct link** to fall back to the epic's
goal. An [outcome goal in Week](week.md#choose-the-work) groups work without
changing these links.

## Record a measurement

For **Number** or **Maintain a range**, choose **Edit goal**. Enter the value
in **Add measurement**, set **Measurement date** and select **Save**.
Open **Measurements** to see the newest dates first.

If you correct a reading for the same day, both entries remain visible.
The last entry for that date takes precedence. Readings after today or outside
the goal period remain in the history and do not affect the current result.

### Numeric progress and pace

For *Improve offline reliability*, suppose the share of successful downloads
rose from 80% to 94% on the way to 99%. You gained 14 of the 19 percentage
points needed. The goal shows a reading of **94%** and progress of **73.7%**.

The baseline and target must differ. A lower target works too. If you want
to cut defects from 12 to 2, a reading of 4 means 80% progress. At zero defects
the figure is 120%. At 14 it is −20%. The bar stops at either end while the
number shows the actual result.

Select **Show linear pace** for a dated goal if you expect steady progress.
Starlane compares progress with the fraction of calendar days elapsed, including
today. Halfway through, 50% or more is **On track**, 35% to just under 50% is
**Slightly behind**, and anything lower is **Behind**. Open-ended goals have
no pace comparison.

### Ranges and milestones

For **Maintain a range**, enter **Minimum** and **Maximum**. Both limits count
as in range. You can leave **Unit** blank. Starlane shows the latest reading
within the goal's dates through today, or **No measurement in this period**.

For **Milestone**, choose **Achieved** and write a review when you reach the
outcome. The goal keeps the date you marked it achieved, even if you later edit
the review. The milestone earns credit only within its goal period.

## How completed cards count

Use a separate card for each occurrence. Two interview cards with the same
title can both count when you link each with **Count as an event**. A preparation
card with a plain goal link adds no credit.

- Reopening an interview removes its credit while it is open. Completing it again
  restores one credit. Archiving a completed interview keeps the credit.
- Moving a card with its history to another board in Starlane keeps its goal link,
  even when the destination needs to assign a new block ID.
- Keep [Card history](../guide/card-history.md) enabled. Turning it off excludes
  saved events from goal totals and last activity. Turning it back on includes
  the saved records again. Changes made while it was off have no event timestamps.

Both event targets require a positive whole number. For **Events per week**, the
first qualifying completion in the goal period determines the week. **Weeks meeting
target** counts weeks and **This week** shows events. With a weekly target of three,
six interviews in week one and none in week two give you **1 / 2** weeks and
**0 / 3** events this week for a two-week period. **Total events** counts all six.

Weekly goals retain the first day of the week used at creation. Changing that
default applies to new goals. A partial week at either end of a period has the
same target as a full week.

## Review a goal

When **Review overdue** appears, choose **Edit goal**. Select **Status**, describe
what happened in **Review or reason for stopping** and choose **Save**.
**Achieved** and **Dropped** require an explanation.

If you enter a score from 0 to 1, explain it even if the goal stays active.
Zero is a recorded score. Leave the field blank to skip scoring.
**Confidence** describes your outlook and leaves the measured result and score
unchanged. Choose **None** to clear it. The review keeps the area and period
unless you change them.

Use [Review](review.md#goal-measurements) to compare readings over a period,
including weeks when you recorded no daily plans.
