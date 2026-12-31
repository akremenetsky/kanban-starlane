# FAQ

## Do I need an AI account?

You can use boards and planning without an assistant. If you want help choosing
today's work, try a [conversation using a summary](automation/manual.md).
You decide what to send. The wizard itself grants no file access.

## Can I read my boards without Starlane?

Yes. Each board is a [Markdown note](getting-started/creating-a-board.md#what-a-board-looks-like-on-disk).
Lists are headings and tasks are checkboxes. Keep block IDs and plugin comment
blocks intact when editing. Direct Markdown edits do not create [history events](guide/card-history.md).

## Which files should I sync?

Sync the board notes, your [planning folder](planning/data.md) if you use it,
and [`Starlane/Card links.md`](projects/index.md#what-to-sync) for cross-board
relations and epic members. Keep a backup before resolving a sync conflict.

## Why do my weekly plan and epic show different totals?

The week counts the cards you picked for that outcome. An [epic](projects/epics.md)
counts all of its members and also shows size-weighted progress. A [numeric
goal](planning/goals.md) can measure a separate result such as beta sign-ups.

## Does checking a card stop its timer?

No. Stop the [timer](guide/timers.md) in the card footer. Only finished
intervals on eligible cards contribute to [tracked time](planning/review.md#tracked-time).

## Can I show a task on two boards?

[Link its list](guide/linked-lists.md) to display the same task on both boards.
An edit changes the original card. [Move the card](projects/moving-cards.md)
when a different board should own it.

## Why is a field missing from my card?

If a card has multiple links or embeds, Starlane uses the last one for
[linked metadata](guide/linked-page-metadata.md). Check the field name in
[settings](settings/linked-page-metadata.md) and the quoting rules below.

## Frontmatter limitations and gotchas

Links and image embeds in a linked note's **frontmatter** must be wrapped in quotes to be valid
YAML, or [linked page metadata](guide/linked-page-metadata.md) won't pick them up:

```yaml
---
delivery-notes: "![[LinkToImage.png]]"
---
```

The same field in an **inline** Dataview annotation (`delivery-notes:: ![[LinkToImage.png]]`)
does not need quotes.

In general, if a frontmatter field isn't showing up on a card, try wrapping its value in quotes
— this is a quirk of [YAML frontmatter](https://help.obsidian.md/Advanced+topics/YAML+front+matter)
itself, not something Kanban Starlane controls.

For missing cards, broken links or interrupted saves, see [Troubleshooting](help/troubleshooting.md).
