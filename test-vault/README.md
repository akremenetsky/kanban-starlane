# Kanban Starlane — test vault

A sandbox for trying the plugin by hand. It is part of the repository: change it freely,
and use `git checkout test-vault` to get the original notes back.

## Open it

1. In the repository run `npm run dev` (rebuilds on every change and installs the plugin
   into `test-vault/.obsidian/plugins/kanban-starlane`).
2. In Obsidian: *Open another vault → Open folder as vault →* choose this `test-vault` folder.
3. On first open, Obsidian asks whether to trust the vault's plugins — choose **Trust**.

**Hot Reload** is pre-installed: after each rebuild the plugin reloads by itself.

Open `Boards/Welcome.md` and select the four-point star in the board header.
Compare the filled star with the one in the ribbon. In a fresh test vault,
check the dotted trail in the welcome dialog and setup screen in both themes.
After setup, check the smaller landscape in **Review**.
Check that **Set up a secretary** opens the wizard even before planning is set up.
Close it and try the same action from **Settings → Kanban Starlane → Planning**.

In **Set up a secretary**, select Hermes and request a separate agent.
Keep `starlane-bot`, disable all reminders, and check the summary and instructions.
Go back and switch to OpenClaw. Check that the separate agent switch starts off.
Turn it on and enter `weekly-coach`. Verify the summary and instructions show
only that name. Switching back to Hermes restores `starlane-bot`. Try the same
with Other agent. Close the wizard without sending the instructions.

## What's inside

| Note | What to try |
|---|---|
| `Boards/Welcome.md` | On a copy, collapse **In progress**, drag its grip before **Ideas**, then reopen the board. Only **In progress** should be collapsed. Use the card menu to move **Drag me to another list** to the bottom of **Ideas**. |
| `Boards/Timers.md` in two panes | On a copy, start **Review** while **Draft** shows 25 minutes. Resume **Draft** from its footer, then stop **Review** in the second pane. Reopen the board and check that only **Draft** is running. Stop it when finished. |
| `Boards/Status routing.md` | On a copy, check **Review the release notes**. It moves to **Delivered**. Uncheck it there and reopen the board. Its history should show one move, one completion and one reopen. With Tasks enabled, check **Standup**. Only the January 15 occurrence moves to **Delivered**. January 16 stays in **Open**, above **Keep this card in place**. |
| `Boards/Timers.md` and `Areas/Personal.md` | Open copies side by side. In the Timers copy, append ` ^write1` to **Review** in Markdown. Drag the **Work** list to Personal. Expect a warning and both files unchanged. Remove the duplicate ID from **Review**, retry and reopen Personal. **Draft** should keep its timer events and show one move. |
| `Boards/Timers.md` | On a copy of the board, duplicate **Draft**. The original should keep both timer events. The copy should have a single creation event. Check the copy, reopen the board and verify that only its history gained a completion. |
| `Boards/Cross project.md` and `Boards/Cross work.md` | On **Publish the installer**, choose **Add relation → Blocked by → Choose another board**. Pick **Cross work** and **Build the installer**. Check the build card and verify the blocking badge disappears. |
| `Boards/Card relations.md` | Check **JSON parser** and verify that **Import from Trello** loses its **Blocked** badge. Open the relation count on the import card and remove the link. Reopen the board and check both cards. |
| `Boards/Cross work.md` | On **Build the installer**, choose **Epic → Add to epic → Choose another board**. Pick **Cross project** and **Release the desktop app**. Toggle completion and follow the epic chip to verify progress. |
| `Boards/Epics.md` | Move **Map columns to fields** from **CSV import** to **Release notes** using **Epic → Add to epic**. Check both progress totals, change the new epic's colour and reopen the board. |
| `Boards/Standalone archive.md` | Open **History** on **Review the travel budget** at the top of **In progress**. The CLI archived this open card from **Ideas**. MCP restored it. Check that there is one event per action by **Test secretary** and the checkbox is still open. |
| `Boards/Standalone editing.md` | In Ideas, open **History** on **Review the travel budget**. A CLI edit and an MCP retry left one **Edited** entry by **Test secretary**. Edit it in Obsidian and reopen the board. Both edits should appear above the original creation. |
| `Boards/Standalone creation.md` | Open **History** on **Review the budget** in Ideas. A CLI creation and retry left one entry by **Test secretary**. Start a timer, edit the title twice within two minutes and reopen the board. Check for one **Edited** entry above the timer start and creation. Stop the timer when finished. |
| `Boards/Standalone creation.md` in two panes | Start editing **Review the budget** in the first pane. Save a different title in the second. Press Enter in the first pane. Check that a warning appears and you can still copy your draft. Press Esc to see the second title, then edit it again. |
| `Boards/Welcome.md` in two panes | Start renaming **Ideas** in the first pane. Save another title in the second. Press Enter in the first pane, copy the draft and press Esc to see the saved title. Choose **Insert list before** in the list menu. Only that pane should focus the new title. |
| `Boards/Welcome.md` | Basic board: drag cards, add/edit cards, WIP limit, the "Complete" lane, archive. **List descriptions**: double-click one to edit, lane menu (⋮) → *Add description* on *Done*, or add a list with a description |
| `Boards/Project.md` | Dates and times, tags, links to notes, metadata of linked notes |
| `Boards/Tag dates.md` | **Dates as tags** (*Date syntax* = Tag in board settings): dates like `#26-10-14` show as card dates. Type `@` in a card to pick a date, `@@` to add a time; click a date to change it; card menu (⋮) → *Remove time*. Then switch *Date syntax* back to `@{date}` in board settings: the tags become ordinary tags again |
| `Boards/Highlighted cards.md` | **Card highlight**: cards with `#urgent` and `#important` get a stripe and a tint of the tag's color. Card menu (⋮) → *Mark as* → `#urgent`: picking a checked tag again removes it. Board settings → *Tag colors*: switch *Highlight card* off and on, change a color, add a highlight for `#docs` |
| `Boards/Legacy board.md` | A board from the original Kanban plugin: run **Convert board from the Kanban plugin** |
| `Projects/*.md` | Notes the project board links to (their `status`/`owner` show on cards) |
| `Areas/Overview.md` | On a disposable copy of the project vault, drag the Personal card between the two Work cards in **In progress**. Reopen the overview and check that the order persists. In the two source boards, check that each card still belongs to its original file. |
| `Areas/Personal.md` | **Linked lanes**: *In progress* and *Done* also show the cards of `Areas/Work.md` (blue stripe). Drag them between those lanes, reorder them among personal cards, check them — then open `Work.md`. **Move to board**: right-click (or `⋮`) a personal card in *In progress* → *Move to board: Work* — the card leaves `Personal.md`, appears in `Work.md` and stays in the lane with a blue stripe after the other Work cards. **Filter**: funnel button in the header → pick `#urgent` (a personal card and a Work card), add `#books`, remove a tag with ×; then pick *Work* in the board field; click the funnel again to reset |
| `Areas/Work.md` | **Card history**: card menu (⋮) → *History* on "Fix the login bug" or "Ship release 2.3" (sample history). Move, edit, check a card, then open its history again; `Work.md` in markdown mode shows the history block (a hidden comment) at the end |
| `Areas/Overview.md` | A board with no cards of its own: both lanes show Work (blue) and Personal (green). Lane menu → *Show cards from other boards* to change the links |
