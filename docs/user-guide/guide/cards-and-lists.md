# Cards and lists

## Adding and editing cards

Click **Add a card** at the bottom (or top, depending on your
[insertion setting](../settings/general.md#prepend-append-new-cards)) of a list, or click a
card to edit it in place. By default, `Enter` finishes a card and `Shift+Enter` adds a new line
— this can be swapped in [New line trigger](../settings/general.md#new-line-trigger).

If someone changes the same text while you type, saving shows a warning and leaves
your draft open. Copy the text you want to keep before pressing `Esc` to see the
latest version. If the Tasks suggestion menu is open, the first `Esc` closes that
menu. Press `Esc` again to leave the editor. Closing the editor discards the draft.
Reopen the card to combine the changes.

If a card moves while its menu is open, reopen the menu on the card at its new
location. An old menu action cannot replace the card that took its place.
Editing the text preserves changes to the checkbox and running timer.

Turn on a checkbox next to each card's title with
[Display card checkbox](../settings/general.md#display-card-checkbox); `Ctrl`/`Cmd`-clicking it
archives the card.

## Duplicating and splitting cards

Choose **Duplicate card** from the card menu to place a copy above the original.
The copy has its own history. Links to the original still open the original.

For a card with several lines, choose **Split card**. The first line keeps the
card's status, history, relations and epic membership. Each remaining line
becomes an open card immediately below it.

## Narrow cards

When the header or footer is too narrow, select **+N** to see the remaining details and use their actions. Widen the list to show them again.

## Quick actions

Hover a card to show its quick action panel in the top-right corner: by default **Mark as
done**, **Add or change date**, **Move to next list** and `⋮`, which opens the card menu (as
does a right-click). Choose the buttons in [Quick actions](../settings/quick-actions.md).

## Moving between lists

Moving a card into a list that marks cards complete checks it. Moving it back to a regular
list reopens it. The list setting controls this even if the list has a different name.
Reordering within a list leaves the status alone.

Drag to choose the position. The card menu and quick actions put the card at the top.
Changing the list in table view puts it at the bottom.

## Card timers

Choose **Start timer** from the card menu or enable **Timer** in Quick actions.
The footer shows total tracked time as hours, minutes and seconds. Click it to
stop or resume. A running card has an accent outline. Several cards can run at
once, including on different boards.

If another pane restarts a timer while its menu is open, the old menu cannot
stop the new session. Reopen the menu to control the current timer.

Timers use card history. Stop a timer before archiving a card or disabling
history. Closing Obsidian or checking off a card leaves the timer running.
You can inspect the starts and stops in **History**.

## Card size

Set a card's size from its menu (**Size**), or click the size in the card footer to change it:
**XS**, **S**, **M**, **L** or **XL**. Each list shows the total of its sizes next to the card
count; hover it, or click it, to see how it adds up. The size is a tag in the card text
(`#size/M`); see [Card size](../settings/card-size.md). To set sizes in one click, add **Set
size** to the [quick actions](../settings/quick-actions.md).

## Card relations

Right-click a card, select **Add relation** and choose how the cards are related. Pick the
other card from the list. If it lives on a different board, select **Choose another board**,
pick the board, then the card.

For example, if you need a build before you can publish an installer, choose **Blocked by**
on the publishing card and select the build card. Each card shows its side of the relation.

| On this card | On the other card |
|---|---|
| Blocks | Blocked by |
| Relates to | Relates to |
| Duplicates | Duplicated by |
| Causes | Caused by |
| Depends on | Required for |

A card blocked by a card that is not done yet shows a red **Blocked** mark above its text and a
dashed checkbox. Completing the blocker clears the mark. By default, archiving
it also clears the mark. [Keep archived tasks open](archive.md#completion-and-archiving)
keeps an unfinished dependency active. You can still move or check a blocked card.

If someone archives or replaces a card while you are choosing a relation, the board
skips that choice. Reopen the picker to see the current cards.

The footer shows how many relations a card has. Click the number or **Blocked** to see them.
Cards on other boards show their board path. Click a card to jump to it, **×** to remove the
relation or **Add relation** to add another. Archived cards stay in the list, marked *in archive*.
Deleting a card removes its relations. A duplicate starts without relations.

Starlane saves relations made on one board in a hidden block in its file. It saves relations
created across boards in `Starlane/Card links.md`. Sync this note with your boards. Linking a
card that has no block ID adds one to its text.

See [Card relations](../settings/card-relations.md) to switch them off, and add **Add relation**
to the [quick actions](../settings/quick-actions.md) to relate cards in one click.

## Epics

An epic groups cards from one or more boards, for example a feature and its tasks.
Right-click a card → **Epic** → **Make epic**. To add a card to it, right-click that card →
**Epic** → **Add to epic** and pick the epic, or right-click the epic → **Epic** → **Add cards
to epic** and pick the card. To pick a card or epic on a different board, select
**Choose another board** first. See [Cards on other boards](../settings/epics.md#cards-on-other-boards).

If another edit moves the card to a different epic while the picker is open,
the newer assignment stays in place. Reopen the picker to change it.

Each card of an epic shows the epic's name and colour above its text. The epic card has a band
of its colour at the top, **Epic** above its text, and its progress at the bottom: a bar, how
many of its cards are done (`3 / 5`) and, for cards with a [size](../settings/card-size.md), how
much of the total weight is done (`8 / 13`). By default, archived members count toward completion.
[Keep archived tasks open](archive.md#completion-and-archiving) counts only completed
members. Hover the progress for the breakdown by size.

Click the progress or **Epic** to see the epic's cards. Click a card to jump to it, **×** to
take it out of the epic or **Add cards to epic** to add more. Here you can also pick the epic's
colour or choose **Remove epic** to disband the group and keep all its cards.

A card can belong to one epic. Click the epic's name on the card to jump to the epic or
choose **Remove from epic**. On the same board, **Move to another epic** changes the group
directly. When switching across boards, remove the card from its current epic first.

Making a card an epic removes its size. The list's size total excludes epic cards.
Deleting an epic card removes the epic. A duplicate starts outside any epic.

Starlane saves epics and their local members in the board file. Memberships created across
boards share the same `Starlane/Card links.md` note as [card relations](#card-relations).
See [Epics](../settings/epics.md) to switch them off, and add **Epic** to the
[quick actions](../settings/quick-actions.md) to reach these actions in one click.

## Embedding images

Images can be embedded in a card just like in any other Obsidian note:

![Embedding an image in a card](../assets/embed-image-1.png)
![An embedded image on a card](../assets/embed-image-2.png)

A card can also *display* an image pulled from a linked note's metadata — see
[Linked page metadata](linked-page-metadata.md#displaying-images).

## Creating a note from a card

Right-click a card, or open its `⋮` menu (in the [quick action panel](#quick-actions)), and
choose **New note from card**.

![New note from card menu](../assets/new-note-from-card-menu.png)

This creates a note in the [note folder](../settings/general.md#note-folder) using the
[note template](../settings/general.md#note-template), titled after the card's text. The card
then links to the new note.

![Card linking to its new note](../assets/new-note-from-card-result.png)

## Adding and renaming lists

Choose **Add a list** in the board header to add a list at the end. To place
one next to an existing list, open that list's **⋮** menu and choose **Insert
list before** or **Insert list after**. Type the new title in the pane where
you opened the menu.

Double-click a list heading to rename it. If another edit conflicts with your
title or description, a warning appears and the editor stays open. Copy your
draft before pressing **Esc** to see the latest version. You can then reopen
the editor and combine the changes.

## List descriptions

A list can have a short description under its title — what belongs in it, who works on it, a
link to a related note. It is shown in a smaller, muted font so it does not draw attention
away from the cards. Lists without a description look as before.

- To add one, open the list menu (**⋮**) and choose **Add description**, or fill in the
  optional *Description* field when creating a list.
- To change it, double-click the description (or use **Edit description** in the list menu).
  As with cards, **Enter** saves and **Shift+Enter** adds a new line (see
  [New line trigger](../settings/general.md#new-line-trigger)); **Esc** cancels and clicking
  elsewhere saves. Clear the text to remove the description.

The description may span several lines and use markdown: links, `[[wikilinks]]`, bold and
italic. In the board file it is the text right under the list's heading:

```markdown
## In progress (3)

Work for this week. See [[Roadmap]].

- [ ] A card
```

## WIP limits

To cap how many cards a list can hold, put the limit in parentheses after the list's title —
for example, rename **In progress** to `In progress (5)`. The limit shows next to the list's
card count:

![A WIP limit shown in the list header](../assets/wip-limit-counter.png)

Once the list has more cards than the limit, the count is shown in bold:

![A list over its WIP limit](../assets/wip-limit-exceeded.png)

Rename the list again with a new number (or without one) to change or remove the limit.

## Searching a board

Search a board like any other note — the default hotkey is `Ctrl`/`Cmd` + `F`.

![Searching a board](../assets/search-board.png)

Whether clicking a tag searches the board or the whole vault is controlled by
[Tag click action](../settings/tags.md#tag-click-action).

## Filtering by tags and boards

The funnel button in the board header opens a filter row under it:

- **Tags.** Click the field to see every tag on the board with the number of its cards, or
  type to narrow the list. Pick as many as you like: the board shows cards that have *any*
  of the selected tags. Picking `#work` also shows `#work/urgent`; case does not matter.
- **Boards.** On a board with [linked lists](linked-lists.md), a second field picks the
  boards whose cards to show (*This board* is the board you are looking at).

Selected tags and boards appear as chips; click × on a chip to remove it, or press
Backspace in an empty field. Lists without matching cards collapse while the filter is on,
and the filter works together with the text search. As with search, *Add a card* is hidden
while the filter is on — a new card without the selected tags would disappear at once.

Click the funnel again (or × at the end of the row) to close the row and reset the filter.
The filter is never saved to the board file and resets when the tab is closed. On phones,
where the header buttons are hidden, use the command **Filter cards by tag**.

The button can be hidden in [Board header buttons](../settings/board-header-buttons.md).
