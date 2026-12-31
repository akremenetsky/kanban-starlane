# Cards and lists

Start with [your first board](../getting-started/creating-a-board.md). A list represents
a stage of work and a card is a task. You can add [lists](#adding-and-renaming-lists),
limit [work in progress](#wip-limits) and move cards as you go.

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

To send a card to a different project, [move it between boards](../projects/moving-cards.md).
To route checked cards automatically, set [Move completed cards to](../settings/general.md#move-completed-cards-to).

## Card timers

Choose **Start timer** from a card menu. Click the time in its footer to stop or resume.
[Track sessions and review time](timers.md).

## Card size

Set a card's size from its menu (**Size**), or click the size in the card footer to change it:
**XS**, **S**, **M**, **L** or **XL**. Each list shows the total of its sizes next to the card
count; hover it, or click it, to see how it adds up. The size is a tag in the card text
(`#size/M`); see [Card size](../settings/card-size.md). To set sizes in one click, add **Set
size** to the [quick actions](../settings/quick-actions.md).

## Card relations

Choose **Add relation** to connect two cards. Use **Blocked by** to flag a dependency.
[Link cards on this board or another one](../projects/relations.md).

## Epics

Choose **Epic → Make epic** to group related work under a card.
[Add members and read weighted progress](../projects/epics.md).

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

Press `Ctrl`/`Cmd` + `F` to [find a card by text](search.md#searching-a-board).

## Filtering by tags and boards

Open the funnel in the board header to [narrow cards by tag or board](search.md#filtering-by-tags-and-boards).
Close the filter to show all cards and the **Add a card** button again.
