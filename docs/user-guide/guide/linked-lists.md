# Linked lists

Keep one board per area of your life (work, personal, study…) and still see them together: a
list can also show the cards of lists on other boards. These are called *linked lists*.

## Link a list

1. Open the list menu (the `⋮` button in the list header) and choose **Show cards from other
   boards**.

   ![The list menu with "Show cards from other boards"](../assets/linked-lists-menu.png)

2. Pick a board and one of its lists, then click **Add list**. Add as many as you like, from
   one or several boards.

   ![Picking a board and list to link](../assets/linked-lists-modal.png)

Cards of the linked lists now appear in this list. Links go one way: the other board does not
change and does not show your cards. To see each other's cards, link the lists on both boards.

A board with empty lists that only link other boards works as an **overview** of everything.

## Telling cards apart

Cards from other boards have a colored stripe at the bottom: the color of their board. Set it
in that board's settings, under [Board color](../settings/board-color.md). The card menu (`⋮`
on the card) starts with **From board: …** — click it to open that board. To show the cards
of some boards only, use the [filter](cards-and-lists.md#filtering-by-tags-and-boards).

![A list mixing its own cards with linked ones from another board](../assets/linked-lists-result.png)

## Working with linked cards

A linked card still belongs to its own board. Everything you do with it — check it, edit it,
archive it, drag it — changes that board's file, even when that board is not open.

- **Completing a card.** The owning board chooses the destination. If it has
  several completing lists, only the configured one receives the card. With
  routing off or no valid destination, the checkbox changes in place. The card
  may disappear from your overview if its new list is not linked here.
- **Dragging.** A linked card can go to any list that shows the same board, and it moves to
  the matching list there. Lists that do not show its board don't accept it.
  If a refresh replaces the card or changes the links while you drag, the move
  stops. Check the updated lists and drag the card again if needed.
- **Order.** Put cards of all boards in any order. The other board only changes when its own
  cards change order among themselves or move to another list.
- **Sending your own card away.** In a list that shows another board, the menu of your own
  card has **Move to board: …**. It moves the card into the linked list of that board (one
  entry per linked list, in a submenu when there are several; the list name is added only when
  it is not obvious: it is named differently from yours, or the board has several). The card then appears in your
  list as a linked card, with its board's stripe, after the other linked cards. Its
  [history](card-history.md) goes with it. Cards of other boards don't have this item.
  If the card or destination changes while the menu is open, reopen the menu on the updated card.
- **New cards** added to a list always belong to the board you are looking at.
  Dragging text onto a collapsed list uses your new-card insertion setting.
  If a block ID in the dropped text is already in use, the new card gets a fresh ID.

## Recover an interrupted transfer

A move between board files saves the destination first. If Obsidian closes before
the source is saved, you may see two copies. Do not drag the card again.

1. On the same device, inspect both files and close their board and Markdown tabs.
2. Run **Kanban Starlane → Recover interrupted transfer**. Check the two paths.
3. Choose **Finish transfer**. Starlane verifies both files before removing the
   original. It leaves the saved destination and its history untouched. If the
   source change already reached disk, only the remaining links need attention.

For a repeating Tasks card, recovery can restore the next occurrence on the
source board when only dates in the title changed. It uses the dates calculated
during the move, even if you recover on a later day. The weekly link follows the
completed card. Starlane does not ask Tasks to complete it again.

If a file changed, the copy is missing or the original edit cannot be reproduced,
finish manually after backing up both files. Check the active planning folder
and any [planning links](planning.md). **Dismiss** forgets the local recovery entry
without editing either file. Use it only once you have checked the result.

On desktop, keep the vault at its original path until you finish recovery.
The recovery log stays on this device. It stores file paths, positions, version
checks and IDs. For repeats it can also store changed dates, checkbox status
and the creation time of the next occurrence. Clearing local app data removes it. Other devices may have
different revisions. Avoid editing synced copies during recovery.

## Good to know

- Board and list views include linked cards. The table shows only cards stored in its own file.
- Renaming or moving a board, or renaming a list through the plugin, keeps links working. If a
  linked board or list can't be found (for example, renamed in markdown), the list shows
  *Linked list not found*; link it again from the list menu.
- To remember where a linked card sits, the plugin may add a block id (like `^k3f9a2`) to it
  in its own file. Boards never show it.
