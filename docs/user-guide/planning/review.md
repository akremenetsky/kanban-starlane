# Reviews and tracked time

Use **Review** to compare the work you chose in the morning with the work that
arrived later. You can also check how a goal changed over the same dates.

## Review a period

1. Run **Open planning** and choose **Review**.
2. Under **Period**, choose a week, month, quarter, half-year or year. Pick
   any date within it and check the start and end dates shown.
3. Compare **Morning plan**, **Added later** and **Total completed** for each day.
   Check the counts for **Carried over**, **Withdrawn** and **Reopened**.
4. Write the main reason the plan changed under **What changed?** and one thing
   you want to try under **Next adjustment**. Select **Save review**.

The weekly **Added later** chart counts cards added after each morning plan.
A dash means there is no recorded plan for that day. A zero means the plan
was recorded and nothing was added. The summary above counts completed cards
in daily plans, so a card can contribute on more than one day.

For example, the [Atlas launch day](today.md#record-changes-during-the-day)
shows one of three planned cards done and one of two later additions done.
Under **What changed?** you might write “The store team needed an icon
before they could submit the listing.” A concrete next adjustment is “Check the
store requirements before picking Monday's cards.”

Each original card counts once per day. A carried card can appear on several
days. **Days without a snapshot** includes dates when you skipped **Start day**
and future dates in the period. A missing snapshot leaves a gap in the data.

![Weekly review with two completed cards and two Thursday additions](../assets/weekly-review.png)

## Share a Markdown report

Expand **Markdown report**. Select the boards you want to include and set
**Group by** to **Card goal**, **Tags** or **List**. Check the preview, then
select **Copy report** and paste it into a note. Starlane sends nothing.

A card with several tags can appear in several groups. The board filter uses
the original plan. Excluding any board omits your general conclusion, next
adjustment and goal measurements from the report because they may span boards.
Check the remaining goal names before sharing.

## Goal measurements

For [numeric and range goals](goals.md#record-a-measurement), you can compare
readings even without daily plans. For *Improve offline reliability*, a reading
of 88% on December 16 and 94% on December 29 gives a gain of six percentage
points in the week starting December 28, if those are the latest readings
before and during the week. If defects fell from 12 to 4, the change is −8.
A negative change can be good when the target is lower. Checking off a card
does not change a reading.

The comparison uses the last reading before the period when available. A numeric
goal started during the period uses its baseline instead. Otherwise, two different
measurement dates within the period are enough. The review tells you when a
reading is missing. Excluding a board hides this section.

## Lead time and activity

**Median lead time in calendar days** measures the time from creation to
completion. Finishing a card on its creation date contributes zero days.
If you reopen and finish it again, Starlane uses the last transition into a
completed state by the end of the period. Each distinct card from a daily plan
or a later addition counts once, even across several days.

Expand **Last recorded activity** to see the saved titles and dates of open,
unarchived cards with no history event for at least seven calendar days, oldest
first. Edits, moves and status changes count. The cutoff is today for a current
period and the last day for a past period. The exported summary gives counts and
the median and omits these card titles.

Both figures depend on the available [card history](../guide/card-history.md)
and current completion settings. Missing cards, disabled history and missing
creation events appear under **Insufficient history**. A dash means there was
no eligible completion. Work outside Starlane can leave gaps.

## Tracked time

**Tracked time** uses [card timers](../guide/timers.md) on
the selected boards. It includes cards in morning plans or later additions for
the period, even if you planned the same card more than once. Cards outside
those plans are excluded. Only the portion inside the selected calendar dates
counts.

Suppose the *Save routes offline* timer ran from 10 to 12 and the *Cache map
tiles* timer ran from 11 to 13. The overlap counts once, for a total of
**03:00:00**. Hours can exceed 24.

Running timers appear under **Unfinished timers** until stopped. A dash means
there is no finished interval. Disabled history, unavailable cards and missing
intervals leave gaps. Estimates, card sizes and time spent in lists never add
to tracked time.
