# Troubleshooting

Start with the symptom you see. Before changing IDs or repairing files, back up
your vault and let other devices finish syncing.

## I cannot find a command

Check **Settings → Community plugins** for the installed version and make sure
Kanban Starlane is enabled. Some commands need an open board. The
[installation guide](../getting-started/installation.md#release-and-preview-features) lists features in development.
For a board from the original plugin, [convert the current note](../getting-started/migrating-from-kanban-plugin.md)
before using Starlane commands.

## A card disappeared

1. Clear [search and filters](../guide/search.md). While a filter is active,
   **Add a card** is hidden and empty lists can collapse.
2. Switch from table to board view to see linked cards. Open the source board.
   A checked task may have moved to a [completion list](../settings/general.md#move-completed-cards-to)
   outside your overview.
3. Check the [archive](../guide/archive.md#viewing-the-archive) in Markdown mode.
   A positive [archive limit](../settings/archive.md#maximum-number-of-archived-cards)
   can permanently remove older entries. Check a backup if the card is gone.

## My edit could not be saved

If another pane edited the same text, copy your draft before pressing `Esc`.
If the Tasks suggestion menu is visible, close it with the first `Esc`. Reopen
the current card to combine the edits. If a card moved while a menu was open,
reopen the menu at the new location.

## Missing links

- **Linked list not found** — open **Show cards from other boards** on the
  destination list and [select the source again](../guide/linked-lists.md#link-a-list).
- **Missing relation or epic member** — check that both boards and
  `Starlane/Card links.md` have synced. Verify the original board path and
  card ID, including duplicates in the archive. A matching title alone
  cannot identify a card. Unresolved cards are omitted from blocker and
  progress calculations. Check [relation](../settings/card-relations.md)
  and [epic](../settings/epics.md) visibility before recreating a link.
- **Unavailable weekly card** — [check the planning note and board path](../planning/data.md#a-card-is-unavailable).
  For a moved card, [repair planning links](../planning/data.md#repair-links-after-moving-a-card)
  after the transfer is complete.

## A transfer stopped

If Starlane reports shared history, [check for duplicate IDs](../guide/card-history.md#moving-cards-between-boards)
on the source board. If the same task is on both boards after an interrupted
save, [recover the transfer](transfers.md) on the original device. Avoid repeating
the move while both copies exist.

## A reminder is missing or duplicated

[Check the job in the external agent](../automation/reminders.md). The setup
wizard only prepares text. Until the recipient and schedule are verified,
use [manual planning](../automation/manual.md).

## Report an issue

[Open a GitHub issue](https://github.com/akremenetsky/kanban-starlane/issues)
with Obsidian and plugin versions, platform, steps, expected result and what
happened. Use a small fictional example. Remove personal paths, credentials,
channel identifiers and private note contents from screenshots and logs.
