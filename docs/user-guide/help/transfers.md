# Recover an interrupted transfer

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
and any [planning links](../planning/data.md). **Dismiss** forgets the local recovery entry
without editing either file. Use it only once you have checked the result.

On desktop, keep the vault at its original path until you finish recovery.
The recovery log stays on this device. It stores file paths, positions, version
checks and IDs. For repeats it can also store changed dates, checkbox status
and the creation time of the next occurrence. Clearing local app data removes it. Other devices may have
different revisions. Avoid editing synced copies during recovery.
