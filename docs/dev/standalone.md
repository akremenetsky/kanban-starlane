# Local commands (experimental)

Run `npm run build:tools` from the repository. The ordinary Obsidian plugin needs none of
these tools. The adapter lists top-level cards and lists. It can create, edit, complete,
reopen, move, archive and restore an ordinary card with a unique block ID. Use an isolated copy of the
board with Obsidian closed. A board using custom Tasks behavior requires the host. Do not enable the
adapter on such boards. For ordinary tasks it honors a board's optional completion destination.
It can move the card to the top of a uniquely named completing list on the same board.
Reopening leaves it there. Linked transfers, arbitrary reordering and global Obsidian
preferences remain unsupported.

## What the adapter can change

- Migrate original obsidian-kanban identifiers in the plugin first. Translated archive
  and completion markers are recognized after migration. Only `restore` can change the placement
  of an archived card. Restore it before editing or changing its status.
- Use a unique first-line block ID. The adapter omits ambiguous IDs from its listing.
  Resolve conflicts in the board before trying again.
- A linked lane exposes only the local cards stored in this file. A remote ID in its
  ordering metadata does not grant access to the source board.
- A normal status edit preserves relations, epics and linked ordering, including unreadable
  relation or epic payloads. Unreadable history blocks the edit because the adapter
  cannot verify retries. Custom task marks and recurrence require the host.

## Configure access

Create a policy outside the agent's writable files and launch the adapter with a fixed
configuration path. Grant only the listed boards. In a trusted terminal, for example:

~~~json
{"vault":"/absolute/path/to/test-vault","boards":["Example.md"],"actor":"secretary","profile":"assistant"}
~~~

~~~sh
node packages/cli/dist/index.js policy.json '{"action":"list","board":"Example.md"}'
node packages/mcp/dist/index.js policy.json
~~~

The MCP process accepts one JSON-RPC message per line on stdio. Tool names are `list`,
`complete`, `reopen`, `move`, `create`, `edit`, `archive` and `restore`. Only the CLI needs the action in the JSON object. A write needs
the returned revision, a unique operation ID, owning board and block ID. For a confirmed
operation the user must put the exact request under `approval` in the protected policy:

~~~json
{"action":"complete","board":"Example.md","revision":"<from list>","blockId":"k3f9a2","operationId":"demo-1"}
~~~

The adapter treats every write as proactive because a model cannot attest to direct user
intent. Advisor denies creation and requires confirmation for every other supported write.
Assistant requires confirmation for all writes. Autonomous permits all seven supported writes.
The seven write actions and `list` each accept an independent entry in `overrides`. Each value must be
`allow`, `deny` or `confirm`. Only `allow` permits listing. A malformed override or unknown
action key invalidates the policy. A grant on a linked view never grants access to
a source board. Remove a board to revoke
access. A policy file is not a sandbox. Do not give the agent unrestricted shell access,
raw write access or control over the process arguments. Use a dedicated OS boundary.

## Create one card

Copy `test-vault/Boards/Welcome.md` to `Example.md` in a disposable vault. Use the
policy above with the path to that vault. List the board and replace the placeholder
in the following proposal with its revision. As the operator, add the exact proposal
to the policy under `approval` for the Assistant profile. Send the same JSON as the
second CLI argument after the policy path.

~~~json
{"action":"create","board":"Example.md","revision":"<from list>","blockId":"review-1","operationId":"create-1","destination":"Ideas","title":"Review the budget"}
~~~

The card appears first under the description in **Ideas**, with an open checkbox.
Use the exact list title without its WIP limit. Choose a fresh block ID of up to 128
ASCII letters, digits or hyphens without the caret. Existing cards, archive entries,
history, relations and epics can reserve IDs. A collision requires a new proposal.
The tool never assigns a replacement ID on its own.

Supply a single trimmed line. Leave recurrence, comments, embedded block IDs,
HTML line breaks and Markdown links to Obsidian. The tool refuses completing lists,
ambiguous destinations, linked ordering and unverifiable metadata. The board's
`card-history` setting in YAML takes precedence over the JSON footer for all writes.

Retry with the same request. With history enabled, expect `replayed` and one
**Created in list** event. After a title change, inspect the current card before
proposing anything else. For a ready-made result, open
`test-vault/Boards/Standalone creation.md` in the project's test vault.

## Edit one card

Continue the creation example or copy `test-vault/Boards/Standalone creation.md`
to `Example.md` in a disposable vault. Run `list` again. Look for the card with
`id` equal to `review-1`. Its `text` is `- [ ] Review the budget ^review-1`.
Copy the exact text between the checkbox and block ID into `expectedTitle`.
Include any tags or dates you want to keep in the replacement `title`.

~~~json
{"action":"edit","board":"Example.md","revision":"<from list>","blockId":"review-1","operationId":"edit-1","expectedTitle":"Review the budget","title":"Review the travel budget"}
~~~

Use the revision from the latest listing. For the Assistant profile, approve
that entire request in the protected policy. Pass it to the CLI or call the
MCP tool `edit` with the same fields except `action`. A new proposal needs
a new operation ID and its own approval.

Use ordinary lists and a single trimmed line for both titles. Leave multiline
cards, comments, HTML line breaks, embedded IDs, inline Markdown links,
recurring tasks and custom checkbox marks to Obsidian. The card stays in
place with the same checkbox and block ID. An exact match between the current,
expected and proposed titles leaves the file and history untouched.

Retry the same request with its original revision. The result is `replayed` if
this is the card's latest recorded text edit and the replacement is still current.
A later checkbox change is fine. A later text edit requires a fresh listing and review,
even if the title has since changed back.
History records the actor and operation ID but cannot verify the previous text.
With history disabled a successful edit makes the original revision stale.
See `test-vault/Boards/Standalone editing.md` for the result of a CLI edit
followed by an MCP retry.

## Move one card

`list` includes a `lanes` array with titles and completion flags, including empty lists.
Use the exact title without the WIP limit. For example, copy
`tests/fixtures/boards/card-history.md` to `Example.md` in a disposable vault, list the
board, substitute its revision below and approve the complete request including `destination`.

~~~json
{"action":"move","board":"Example.md","revision":"<from list>","blockId":"k3f9a2","operationId":"move-1","destination":"Doing"}
~~~

The card goes first in the destination list, below its description. A card already in that
list stays in place. Use ordinary boards with unique source and destination titles, standard
`##` headings and a single card list per lane. Linked-lane settings, ambiguous layouts,
archived cards, custom marks and repeating tasks require Obsidian. A move cannot change a
checkbox. If entering or leaving a completing list would change the mark, use Obsidian.
Each write permission is independent. A grant to complete a task cannot authorize a move.

## Archive and restore one card

Start with a disposable copy of `test-vault/Boards/Standalone editing.md` named
`Example.md`. Keep Obsidian closed on this vault. Run `list` and use its revision
in the request. With the Assistant profile, approve each request separately.

~~~json
{"action":"archive","board":"Example.md","blockId":"review-1","revision":"<from list>","operationId":"archive-1"}
~~~

The card moves to the end of the archive. Run `list` again and find the same
`id` with `archived: true`. Restore it using the **new** revision and a new
operation ID. Use the exact destination title without its WIP limit.

~~~json
{"action":"restore","board":"Example.md","blockId":"review-1","revision":"<after archive>","operationId":"restore-1","destination":"In progress"}
~~~

The card appears first in **In progress**. Compare with
`test-vault/Boards/Standalone archive.md`. The original checkbox, text, date
prefix if present, block ID, relations and epic membership stay intact. Even
a completing destination leaves an unfinished task open. The board's
`separate-archive` setting still controls counts and blocking.

Use an ordinary board saved by Starlane. Archive creation and removal of the
last entry require unambiguous section boundaries. Linked ordering, repeating
tasks, custom marks and ambiguous IDs or lists require Obsidian. Archiving
also refuses automatic date stamping. A result that would exceed the board's
archive limit is refused before any write. The adapter cannot see global
Obsidian preferences. Use the plugin if these settings come from global defaults.

Restoring an already active card to its current list or archiving an archived
card leaves the file unchanged. A different active list requires a deliberate
`move`. Repeating an earlier recorded request after the reverse operation reports
`replayed` and preserves the newer placement.

## Write command results

CLI and MCP write replies include `changed`, the current board `revision` and an `outcome`.

- `applied` means the adapter persisted a transition. Only this result has `changed: true`.
- `unchanged` means the requested status, placement or text already held at the supplied revision.
  There is no write or new history record.
- `replayed` means the trusted actor's operation was already recorded for this card and
  action, including the original destination of a move, creation or restoration. For creation and text edits the
  current card title must also match. History does not store earlier titles.
  A later edit may have changed the card again.
  Read the current board before proposing another operation. Conflicting or repeated history identities fail closed.

Commands lock the file among cooperating CLI and MCP writers, validate the source revision,
sync a temporary file, recheck the grant and source and replace the original by rename.
Before staging a write, the adapter syncs a versioned journal in the existing
`.starlane-lock` file next to the board. It records the local host and process, actor,
request, before and after revisions and a random token. The token identifies the
temporary file and any session writer reservation. The journal contains the proposed
title and destination for a creation and both titles for an edit. Protect the journal
like the board itself.
The adapter verifies lock ownership and staged contents before replacement and checks
ownership before cleanup. A changed temporary file is left for manual inspection.
Parent directories are synced on supported Unix filesystems. This does not guarantee
power-loss recovery or coordinate independent copies.

Existing history records support retry recognition. With history disabled the revision
still protects stale writes but an operation cannot be recognized across revisions.
A revision represents file contents. If an intervening edit restores identical
bytes, the same revision returns. With recording off, inspect the board before retrying.
Without the optional guard, live Obsidian buffers do not participate. External editors
and independent sync copies never participate. A competing write between the final
check and rename cannot be excluded. Multi-file commands are not supported.

## Inspect an interrupted write

Use this local operator tool only on the original machine, in the same process namespace,
with a trusted policy and a backup. Stop external writers and close Obsidian first.
Do not expose this utility as an agent tool. The first command reads the journal without
changing files. It requires list access and authorization for the original request.

~~~sh
node packages/cli/dist/recover.js policy.json Example.md
~~~

Compare the board, action, block ID, operation ID and revision with your records.
Check the destination for moves, creations and restorations, and the proposed title for creations.
For edits, verify both `expectedTitle` and `title` against the approved proposal.
A `pending` result means the board still has the original bytes. A `committed` result
means it has the intended new bytes. If these match your expectations, replace
`TOKEN_FROM_INSPECTION` with the returned token to release this operation.

~~~sh
node packages/cli/dist/recover.js policy.json Example.md TOKEN_FROM_INSPECTION
~~~

The command checks the state again under an exclusive recovery lock. It removes
only a matching staged copy, matching session writer and board journal. It never writes
the board. After `released: true`, list the board again. For a pending change, resubmit
the original command only if it is still wanted and the revision matches. For a committed
change, keep the saved result. Do not issue a new operation to repeat it.

A live or reused PID, foreign host, changed grant, host marker, competing recovery,
unexpected file type, mismatched writer or changed bytes can block cleanup. Incomplete
journals (including older empty locks), partial staged data and stranded `.recover`
files require manual inspection. Never delete a lock based on age. A hostname and PID
are local safeguards, not proof of ownership across machines.

## Optional local session guard

Use a disposable local vault. With Obsidian closed, create an empty directory named
`.starlane-session` at its root. Use a real directory on the same filesystem, exclude it
from sync and keep it outside the agent's control. Add `"guarded": true` to the trusted
policy. This makes a missing directory an error on writes. The updated CLI and MCP also
honor an existing directory if the policy omits the key. Never add or remove this
directory during a session. Restart Obsidian after setup.

On startup this version of the plugin publishes a unique empty `host-…` file before
registering views. A CLI or MCP write first acquires `writer.lock` exclusively in the
same directory and checks for hosts. An open host refuses external writes, even to
closed boards. Listing still reads the last saved revision. If the writer arrived
first, the plugin waits for its release before registering views. After five seconds
it fails startup to avoid reading through an unresolved write. Ordinary vaults without
the directory create no session files.

On a clean unload each participant removes only its own marker. The plugin waits
for the handoff to Markdown, final view saves and pending background board writes.
If a tracked operation rejects during shutdown, the marker stays in place.
A crash or incomplete
shutdown may leave markers behind. Close all hosts, stop external commands, compare the
original and any temporary files with a backup, then remove only confirmed stale markers
and board locks. Restart and list again before retrying. Never expire a lock by age.

This protocol covers cooperating versions on one filesystem with the plugin loaded.
A disabled or older plugin, a Markdown editor, independent sync copies and unguarded
vaults have no such protection. Keep using a closed copy for standalone writes.
