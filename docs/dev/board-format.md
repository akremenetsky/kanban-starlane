# Board file format

A board is a plain markdown note. It must stay readable and editable without the plugin,
and it must survive a round trip (parse → serialize) byte-for-byte when nothing changed.
`tests/fixtures/boards/*.md` are canonical examples; `tests/unit/format/` pins the rules below.

~~~markdown
---

kanban-starlane: board

---

## Todo (3)

Work for this week

- [ ] A card #tag @{2024-03-05} @@{10:30}
- [ ] A multi-line card
    second line
- [x] Done card ^blockid


## Done

**Complete**
- [x] Finished




***

## Archive

- [x] Archived card

%% kanban-starlane:history
```
{
"k3f9a2":[{"at":"2026-09-24T09:00:00+03:00","type":"created","lane":"Todo"}]
}
```
%%

%% kanban-starlane:settings
```
{"kanban-starlane":"board","lane-width":300}
```
%%
~~~

## Elements

| Element | Syntax | Notes |
|---|---|---|
| Board marker | frontmatter `kanban-starlane: board \| list \| table` | Value is the default view. Legacy `basic` = `board`. Other frontmatter keys are preserved. |
| Lane | `## Title` | Everything before the first heading is ignored. |
| WIP limit | `## Title (3)` | Parsed into `maxItems`; `(x)` with non-digits is part of the title. |
| Lane description | Markdown between the heading and the cards | Optional. Written right under the heading, followed by a blank line and then `**Complete**` / the cards. Several lines and paragraphs are kept (paragraphs are re-joined with one blank line). Stops at the cards, the next heading, a thematic break or the history/settings block. When writing, description lines that would start a list, heading, thematic break or setext underline are escaped with a backslash (outside fenced code), so they read back as the same text. Text between a thematic break and the next heading is not part of any lane and is dropped. |
| Multi-line lane title | `<br>` in the heading | |
| Complete lane | `**Complete**` paragraph between the heading (or description) and the cards | Cards moved into it are checked. Its plain text is matched, so a description paragraph that is exactly `Complete` (or a translation) is read as the marker. |
| Card | `- [ ] text` list item under a lane | Any status char in `[ ]` is kept (`[/]`, `[-]`, ...). |
| Card continuation lines | indented 4 spaces or 1 tab | Written with tabs if the vault uses tabs (*Editor → Indent using tabs*). |
| Block id | ` ^id` at the end of the first line | Stored separately and re-appended. |
| Date | `@{date}` or `@[[date]]` | Trigger and format are settings (`date-trigger`, `date-format`). |
| Time | `@@{time}` | `time-trigger`, `time-format`. |
| Card size | `#size/XS` … `#size/XL` | A tag; the word (`size`) is the `size-tag` setting, sizes are matched in any case. The first size tag is the card's size: it is cut from the shown title (kept in `metadata.tags`, so filters and search see it) and shown as a footer chip. Later ones, other words and unknown sizes (`#size/XXL`) are ordinary tags. Setting a size removes every size tag and appends one to the first line (`parsers/cardSize.ts`). Off (`show-card-size: false`): ordinary tags. |
| Tag date | `#YY-MM-DD` or `#YY-MM-DD-HH-mm-ss` | Only with the `date-syntax: "tag"` setting; then `@{…}`/`@@{…}` are plain text. The first tag that parses strictly (`parsers/tagDate.ts`) is the card's date (with a time when it has the time part); later ones stay tags. With the default syntax these are ordinary tags. |
| Archive | `***` then `## Archive` then a list | Must be preceded by a thematic break. |
| Card history | `%% kanban-starlane:history` + fenced JSON + `%%` before the settings block | Only written when some card has history. See *Card history* below. |
| Card relations | `%% kanban-starlane:relations` + fenced JSON + `%%` after the history block | Only written when some card has a relation. See *Card relations* below. |
| Epics | `%% kanban-starlane:epics` + fenced JSON + `%%` after the relations block | Only written when the board has an epic. See *Epics* below. |
| Settings | `%% kanban-starlane:settings` + fenced JSON + `%%` at the end of the file | Board-level overrides. Frontmatter value of the view key wins over the JSON. |

A hidden block starts with a paragraph whose first line is exactly its marker
(`%% kanban-starlane:settings`, `…:history`, `…:relations`, `…:epics`). A paragraph that only
begins like one (`%% kanban-starlane:epics notes`) is ordinary text, e.g. a lane description.

When a card gets a new block id, or is moved in from another board, the id must not be one that
the board's history, relations or epics still name (a card removed by editing the file leaves
its id there): such an id is replaced by a fresh one.

For newly inserted cards the first free occurrence of a supplied ID keeps it. Collisions
get fresh IDs even when history is disabled. Splitting retains the original block ID on the
first part. Reserve all incoming IDs together when moving a list between boards.
If another source card (including an archived one) shares a selected ID with recorded
events, the whole move stops before either write. These rules apply to board actions
and never rewrite IDs while reading a file.

### Planning shortcut

The optional boolean `show-planning` controls the planning button in the board
header and defaults to visible. It is independent of planning controls on cards.
The announcement flag `planning-intro-seen` belongs only in plugin settings.

### Linked lanes

A lane can also show the cards of lanes on other boards. This is stored only in the
settings JSON of the board that shows them (the linked boards know nothing about it):

```json
"linked-lanes": {
  "In progress": {
    "sources": [{ "file": "Boards/Work.md", "lane": "Doing" }],
    "order": ["Boards/Work.md#^k3f9a2", "self", "self"]
  }
}
```

- The key is the title of the own lane (without the WIP limit); `lane` is the title of the
  lane on the linked board.
- `order` is the combined order: `self` is the next own card in file order,
  `<path>#^<blockId>` a card of a linked board. It only decides *where* each board's cards
  sit; their relative order always comes from their own file. Cards not in `order` sit next
  to their neighbours from the same file. Unknown tokens are ignored.
- To remember the position of a linked card, the plugin gives it a block id (`^k3f9a2`) in
  its own file. The board UI never shows block ids.
- `board-color` (any CSS colour) marks a board's cards when other boards show them. Like
  `linked-lanes` it is read from the settings JSON only, never from frontmatter.

### Card history

Events of cards, keyed by the card's block id (`^id` on the card line; a card gets one with
its first event). One card per line, events oldest first:

```json
{
"k3f9a2":[{"at":"2026-09-24T09:00:00+03:00","type":"created","lane":"Todo"},{"at":"2026-09-25T10:00:00+03:00","type":"moved","from":"Todo","to":"Doing"}]
}
```

| `type` | Fields | Meaning |
|---|---|---|
| `created` | `lane` | Card added in the plugin or through a standalone command |
| `timer-start` / `timer-stop` | — | Start or stop this card's timer. Pair by history order, using the offsets in `at`. |
| `edited` | — | Text changed. Consecutive edits by the same actor less than two minutes apart share the last timestamp. |
| `moved` | `from`, `to`, `board`? | Moved between lanes; `board` = path of the board it came from |
| `checked` / `unchecked` | `mark` (checked) | Status character changed |
| `archived` / `restored` | `lane` | Moved to / out of the archive |

- `at` is local time with UTC offset. Lane titles are stored as they were at that moment.
- Merge adjacent `edited` events only when the two actor values match, including two
  missing actors. Keep separate events when either has an operation ID or when the
  timestamps are malformed, lack an offset or move backwards. A timer or status event
  also ends the edit sequence.
- The plugin and standalone commands record changes. Direct Markdown edits produce no events.
- Deleting a card with recording enabled deletes its entry. Moving it to another board
  carries its events when the destination has readable history and recording enabled.
- Unknown `type`s and fields must be kept (read tolerantly). If the JSON cannot be read or
  is not `{ id: [{at, type, ...}] }`, the block is kept verbatim and nothing new is recorded
  on that board. The settings footer is read with the history block removed, so a board
  without settings never takes the history for settings.
- Backticks in lane titles are written as `\u0060` so they cannot end the fence.
- Setting `card-history: false` stops recording; existing history stays.

### Card relations

Relations between cards of the same board, keyed by the block id of the card that stores
them. Each relation is written once, on its active side; the other side is derived:

```json
{
"m7p2q1":[{"type":"blocks","card":"k3f9a2"},{"type":"relates-to","card":"s9p1ke"}]
}
```

| `type` | Stored on | Read from the other card |
|---|---|---|
| `blocks` | the blocking card | blocked by |
| `relates-to` | the card it was added from | relates to (symmetric) |
| `duplicates` | the duplicate | duplicated by |
| `causes` | the cause | caused by |
| `depends-on` | the dependent card | required for |

- `card` is the block id of the other card on the same board. Both cards get a block id
  (`^id`) when the relation is added.
- A card is *blocked* while a card that `blocks` it is neither checked nor archived.
- Relations to cards that are not on the board, unknown `type`s and unknown fields are kept
  but not shown. If the JSON cannot be read or is not `{ id: [{type, card}] }`, the block is
  kept verbatim and relations cannot be edited on that board.
- Deleting a card in the plugin (or moving it to another board) removes its relations on both
  sides; a duplicate gets no relations. Editing the markdown by hand never removes any.
- Backticks are written as `\u0060`, as in the history block. Setting
  `show-card-relations: false` hides relations; the block stays.

### Epics

Epics of the board, keyed by the block id of the epic card. One epic per line:

```json
{
"ep1mpt":{"color":"green","cards":["k3f9a2","m7p2q1"]}
}
```

- `color` is one of `blue`, `green`, `orange`, `purple`, `red`, `cyan`, `yellow`, `pink`,
  shown with the theme's `--color-<name>`. An unknown value is kept and shown as `blue`.
- `cards` are the block ids of the epic's cards, in the order they were added. Both the epic and
  its cards get a block id (`^id`) when needed.
- A card belongs to at most one epic: if it is listed in several, the first epic in the file
  wins. An epic listed among the cards of another epic is not its member. Ids of cards that are
  not on the board are kept but not shown. If the JSON cannot be read or is not
  `{ id: {color?, cards: [id]} }`, the block is kept verbatim and epics cannot be edited.
- Making a card an epic removes its size tag (an epic has no size); nothing else in the card
  text changes.
- Deleting a card in the plugin (or moving it to another board) removes it from its epic, and
  an epic card's entry; a duplicate is in no epic. Editing the markdown by hand never removes any.
- Setting `show-card-epics: false` hides epics; the block stays.

### Links between boards

The optional vault note `Starlane/Card links.md` has one top-level fenced block.
It is created on the first cross-board link or membership. The board grammar and
the two local blocks above are unchanged. Only cards without a block ID need one
assigned on their own board.

```kanban-starlane-card-links
{
  "version": 1,
  "relations": [
    {
      "from": { "board": "Boards/Work.md", "id": "build" },
      "to": { "board": "Boards/Project.md", "id": "publish" },
      "type": "blocks"
    }
  ],
  "memberships": [
    {
      "epic": { "board": "Boards/Project.md", "id": "release" },
      "member": { "board": "Boards/Work.md", "id": "build" }
    }
  ]
}
```

- Identity is the exact vault-relative Markdown path plus the block ID without
  its caret. Reusing an ID in another file is allowed. A missing or ambiguous
  endpoint, including a duplicate in the archive, never resolves by title.
- Each relation appears once in its active direction. Only `relates-to` is
  symmetric. The epic card keeps its own colour and local members in its board.
  A member can have only one parent. An epic cannot be a member.
- Moving a card can bring both endpoints onto the same board. Such records stay
  in the shared note and retain their identity. A board rename handled by
  Starlane updates paths. Removing the last record leaves the empty note.
- Preserve surrounding Markdown, unknown fields and existing line endings.
  Refuse writes to unrelated files, unsupported versions, malformed or multiple
  blocks, conflicting entries and concurrently modified content. Never recreate
  a missing endpoint just because a reference remains in the note.

### Markers and languages

`Archive` and `Complete` are always **written in English**. When reading, their
translations in every bundled locale are also accepted, because obsidian-kanban wrote them
in the UI language (so switching language used to break boards). The standalone reader
also matches the plain heading text immediately after a thematic break and preserves
the original spelling when editing other cards. Both adapters recognize a completion
marker by the entire paragraph text before the first list. Standalone moves keep
any following lane description above the inserted card.

### Normalisation on save

The serializer writes a canonical layout: blank lines around lanes, frontmatter via
Obsidian's YAML stringifier, settings JSON on one line. Setting keys found in frontmatter
(e.g. `lane-width: 300`) are moved into the settings JSON on the first save.

## Compatibility rules

1. Existing boards must keep opening and must not change on save unless the user edited them.
2. Add new data **additively**: a new key in the settings JSON, a new inline syntax that old
   versions treat as text. Never repurpose existing syntax.
3. If a change cannot be additive, add a migration (see `parsers/legacy.ts` for the pattern:
   pure `isX` / `convertX` functions + a command in `plugin/commands.ts`) and record the
   decision in `docs/dev/decisions.md`.
4. Every format change updates this document, a fixture in `tests/fixtures/boards/`
   (`npm run test:update-fixtures`, then review the diff) and the parse tests.

## Legacy boards (obsidian-kanban)

Boards of the original plugin use `kanban-plugin:` in frontmatter, `%% kanban:settings`
and `"kanban-plugin"` in the settings JSON. They are *not* opened as boards (so both plugins
can be installed at once). The commands *Convert board from the Kanban plugin* and
*Convert all boards from the Kanban plugin* rewrite only those identifiers.
The legacy settings marker is still accepted when reading.

### Optional completion rules

The board-local settings footer accepts `completion-destination` (the unique title of a
list marked **Complete**) and `separate-archive` (boolean). Missing, empty or ambiguous
destinations keep the card in place. Renaming the selected list updates its setting.
When separation is enabled, archiving an unfinished member no longer advances its epic
or clears its blocks. Disabling it restores legacy counting. Neither setting rewrites
checkboxes, list flags or prior events. Tasks status definitions remain runtime data.

### Standalone card identity

The standalone adapter requires a unique first-line block ID containing only ASCII letters,
digits or hyphens. A second ID in a continuation or another occurrence in the Markdown
tree makes that ID unavailable for standalone changes. Fenced code is literal.
The plugin still reads existing cards as before. No IDs are assigned or repaired on read.

### Optional standalone event metadata

The [experimental standalone adapter](standalone.md) adds `actor` and `operationId` to
new `created`, `edited`, `checked`, `unchecked`, `archived`, `restored` and explicitly requested `moved` events.
For archive and restore, `lane` identifies the original and destination list respectively.
The checkbox and block ID stay on the original card. Removing the last archive entry
also removes its separator and heading.
Both fields are strings. A text edit preserves the checkbox and block ID. The
`edited` event contains no copies of the original or replacement text.
Creation uses the requested ID and stores the original list in `lane`. The title stays on the card.
For automatic completion routing, the move carries the same timestamp and actor,
and only the status event carries the operation ID. The history dialog shows the recorded actor beside the action.
This is attribution supplied by the local policy and editable in Markdown. It does not
authenticate a user. Old events remain unchanged.
A repeated operation from the same actor on this board must refer to the same card and
transition. Times are assigned at the point of the transition. No event is added when
the board explicitly disables history.
