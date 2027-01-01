# Decision log

Short records of decisions that shape the project. Newest first. Add an entry when a
decision is not obvious from the code (format changes, dependencies, trade-offs).

## 2026-12-31 — Offer a named secretary for any provider

The same optional setup request applies to Hermes, OpenClaw and generic agents.
Keep each choice local to its provider during a wizard session. Only include
`targetAgent` when the user opted in for the selected provider. Ask the provider
to verify support before installation and stop if the requested agent cannot
be confirmed. Do not silently install in the initiating agent.

## 2026-12-31 — Separate Hermes setup from the planning conversation

Use the current Hermes agent by default. A dedicated agent is an optional target
for the copied prompt. The wizard never provisions agents or messaging accounts.
Keep the target, user preferences and installation instructions outside the skill
so recurring jobs cannot start installation again. A fresh interactive conversation
can turn a goal into one outcome for the week and one action for today without
first granting access to a board or enabling reminders.

## 2026-12-31 — Introduce planning once per vault

Development builds share a manifest version. Use a feature-specific flag in plugin
settings so upgrading an existing setup shows the planning announcement once.
A vault without saved settings gets the welcome tour invitation instead. Neither
dialog creates planning notes. Register the four-point star immediately after
the new board action and leave saved ribbon customizations to Obsidian.

## 2026-12-30 — Share cross-board relations and epic memberships in one note

The owner chose a single vault note, [Card links](board-format.md#links-between-boards).
One record serves both directions. Local relations and epic memberships retain their
existing board format and removal rules. On a plugin transfer, rewrite the shared
references only after both board saves, using the destination ID, including when
it had to change. An epic with external members takes its colour and role with it.
Keep its local members out of the destination record. Preserve records across
temporary missing files and manual edits. An ambiguous ID cannot identify a card.

## 2026-12-30 — Keep standalone archive operations reversible

Treat a single archive or restore as a same-board placement change with its own
grant. Require the original revision and a unique card ID. Restore to the first
position in an explicitly approved list, preserving the original checkbox even
under a completion marker. Never substitute a move for a restore.

Reject the edit if reopening would trim another card under the board's archive
cap. Date stamping needs the host's format and clock preferences. Preserve
existing date text when restoring. Use the existing archive events and single-file
journal to recognize retries and recover interrupted writes.

## 2026-12-30 — Stop a transfer when cards share recorded history

A block ID can appear twice after a Markdown edit. If the ID has events, the
plugin cannot determine which card owns them. Copying events to both cards can
duplicate a running timer. The owner chose to block the entire move and show
a warning until the duplicate is resolved. Include archived cards in this check.
Duplicates unrelated to the selection do not block the move.

Without events, apply the same allocation rule as on paste. The first incoming
card can keep a free ID and subsequent copies get fresh IDs. Reserve the whole
batch up front so a replacement cannot take another incoming card's ID.

## 2026-12-30 — Bind a timer action to the displayed session

A card can be running both before and after another pane stops and restarts it.
The two starts can share a timestamp. Compare the latest immutable timer event
by reference, with `null` for a first start. Intervening edits and moves that retain
the event keep the action valid. Reloading a file can replace the event object
and invalidate an open menu. Reopening the menu picks up the current state.
This check is local to the loaded board. A future standalone command needs its
own revision and retry checks.

## 2026-12-30 — Resolve card ownership before recording history

A new occurrence can precede the completed task in the same edit. First match all
surviving instances across the entire board, including its archive. Only then can a
new instance claim an unused prior block ID. Reserve even the IDs that must be
restored to rebuilt cards before assigning IDs to new events. Titles and list
positions cannot establish identity.

Keep the board comparison independent of Obsidian. The host supplies one timestamp
and a generator for unused IDs. Core returns history and the ID changes for the host
to apply together. The same comparison can be repeated with deterministic inputs.

## 2026-12-30 — Preserve existing blocking cycles

A directed `blocks` cycle is valid input on existing boards. Core callers can check
a proposed edge with `wouldCreateBlockingCycle` in either direction before applying
it. Keep the existing editor behavior, including the ability to remove any edge.
Only live endpoints and `blocks` links contribute to the path. Epic membership
keeps its separate rule against nesting.

## 2026-12-30 — Apply list changes to the current board

A menu can outlive the snapshot that supplied its cards. Replacing the entire list
could silently delete new arrivals. Keep the original position, instance ID and
heading for validation, then change only the requested fields. Recompute the sort
on the live cards. Reject stale positions before changing collapse state or
notifying linked boards.

Use the same conflict interaction as card editing. Keep the entered text available
to copy until the editor closes. Preserve the existing Markdown headings and avoid
adding persistent IDs to lists.

## 2026-12-30 — Edit one ordinary title offline

Use the owning board, its revision, the block ID and the exact old and new titles
for approval. Preserve the mark and the position. Parse the result again before
writing so a new title cannot change the identity of another card. Leave multiline
cards, recurrence and custom status handling to the host.

Keep the existing history format. The temporary recovery journal holds both titles.
The latest recorded edit and a matching current title acknowledge a retry without
another write. An earlier edit cannot confirm a later replacement. History alone
cannot verify the previous title, so never reuse an operation ID for a new proposal.

## 2026-12-30 — Validate the original text before editing a live card

A position can hold a different card by the time a picker, menu or editor submits.
Compare both identity and the original text. Reuse an ID assigned since editing
started and keep the current checkbox. Do not overwrite newer text or save an
unchanged board. Leave Markdown parsing and Tasks callbacks to Obsidian.

History combines consecutive edits in a rolling two-minute window. Keep attributed
operations separate whenever merging would lose a receipt or shift an earlier
actor's timestamp. Use the same offset-aware timestamp validation as timers.

## 2026-12-30 — Create one ordinary card with an explicit identity

The caller proposes an unused block ID, a single-line title and an exact destination.
Bind confirmation to all three. A collision requires a new proposal because substituting
another ID could break the caller's references. Insert at the top, below the description,
and leave completing lists and linked ordering to Obsidian.

Use the existing `created` event for retry detection. Check its original lane and the
current card text so the history block needs no copy of the title. A different current
title requires inspection. The local recovery journal holds the proposal until cleanup.

## 2026-12-30 — Bind standalone moves to one destination

A move grant covers moving the original card to the top of a named list on its own board.
Refuse operations that also need to change completion or update linked ordering. Use the
existing moved event's `to` value to distinguish retries from conflicting destinations.
Only the primary event carries the operation ID, so automatic completion routing still
has exactly one receipt. The adapter re-parses the changed body against the expected
card order before saving.

## 2026-12-29 — Retain the original on split

Replacing every line with a fresh item used to discard references to the original.
Treat the first line as an edit so its status, links and history stay together.
Create the remaining lines as independent open cards. Duplicates get fresh instance
IDs and never inherit the original block ID. No syntax or migration is required.

## 2026-12-29 — Preserve localized markers in standalone edits

Keep legacy marker spellings in the independent core. Test them against every
translation loaded by the plugin so a new locale cannot silently diverge.
Use the same Markdown text extraction for marker matching without loading
Obsidian in Node. Patch the source directly and leave the plugin serializer unchanged.

## 2026-12-29 — Card timers use history

An explicit start persists immediately, including across restarts. A stop closes
the most recent unmatched start. Other events never stop a timer. A repeated
start in imported history supersedes the earlier start and flags incomplete
evidence. Invalid timestamps and unmatched stops do not produce elapsed time.
Each card owns its events. Keep timer controls unavailable when recording is
disabled or the history block is unreadable. Existing versions retain unknown
event types. No new board block or background writes are needed.

## 2026-12-28 — Recover planning links separately

After a confirmed transfer, the two boards already contain the intended result. Retrying
the transfer could duplicate the card. Keep failed planning updates in order per folder,
reread the latest note and apply the mappings with a revision check on explicit retry.
The queue lasts until plugin unload. Durable crash recovery remains open.

## 2026-11-21 — Epics in a hidden block

Step 6 of [card-roadmap.md](card-roadmap.md). Same choice as for relations (product owner):
a hidden block `%% kanban-starlane:epics` after the relations block, keyed by the epic card's
block id: `{"color": …, "cards": [member ids]}`. Product decisions:

- **One epic per card.** Adding a card to another epic moves it; an epic cannot be a member.
- **Colour**: from an 8-colour palette of theme colours, the least used one for a new epic,
  changeable in the epic popover. Stored as a name, so themes decide the shade.
- **Archived cards count as done**, and stay listed, marked "in archive".
- **An epic has no size**: making a sized card an epic removes its size tag, the size picker is
  not offered on an epic, and the lane size total leaves epics out (their cards are counted).
- Trade-offs as for relations: invisible without the plugin; versions up to 0.3.0 drop the
  block when they save the board (accepted by the product owner).

## 2026-11-14 — Card relations in a hidden block

Step 5 of [card-roadmap.md](card-roadmap.md). The product owner compared three ways to store a
relation — a Dataview field with a block link in the card line (`[blocks:: [[#^id]]]`), an
inline `%%…%%` comment, and a separate hidden block — and chose the block
(`%% kanban-starlane:relations`), written after the history block.

- **Card text stays clean** in the file, in the editor and in older versions (an inline
  field would show on cards there). It reuses the history block's reading and writing
  (`parsers/helpers/jsonBlock.ts`): unreadable JSON is kept verbatim, one card per line.
- **Stored once, on the active side** (`blocks` on the blocking card; picking *Blocked by*
  stores `blocks` on the other card). The passive side is derived, so the two sides cannot
  disagree. `relates-to` is symmetric and offered once.
- **Trade-offs accepted**: without the plugin relations are not visible or clickable, and
  Dataview does not see them; a card line moved to another file by hand leaves its relations
  behind. Plugin versions up to 0.2.0 do not know the block and drop it when they save the
  board (only matters when downgrading).
- **Cleanup only for changes made in the plugin**: deleting a card (or moving it to another
  board) removes its relations; a card removed by editing the markdown only makes its
  relations dangling, they are skipped when reading and stay in the file.
- **Blocked state** (product owner): a card is blocked while a card that blocks it is open —
  not checked and not archived. It is only a signal: blocked cards can be moved and checked.
  Relations to archived cards stay listed, marked "in archive".

## 2026-11-13 — Card size as a tag

Step 4 of [card-roadmap.md](card-roadmap.md). The product owner chose to store a size as a tag
in the card text, `#size/M`, over a Dataview field (`[size:: M]`) or a hidden entry keyed by
block id.

- **A tag survives everything a card goes through**: copying the line, editing on a phone,
  other tools, older plugin versions (they show an ordinary tag). It also works in the tag
  filter, in Obsidian's search and in tag colours for free. A Dataview field shows as raw
  text without Dataview and would collide with the inline metadata settings; a hidden entry
  is lost when the line is copied and is not searchable.
- **The word is a setting** (`size-tag`, default `size`) for vaults that already use
  `#size/…`. Changing it does not rewrite cards.
- **The tag stays in `metadata.tags`** (filter, search) but is cut from the shown title and
  from the line of tags below the text; the footer chip shows it.
- **Weights** default to XS 1, S 2, M 3, L 5, XL 8 (Fibonacci-like, as in story points) and
  are editable; the list total is their sum. An epic will reuse them (step 6).
- **Sanitized settings**: an odd tag word (`#`, `/`, spaces) or weight (negative, not a number)
  falls back to the default, so a hand-edited file never breaks parsing.

## 2026-11-13 — Quick action panel

Step 3 of [card-roadmap.md](card-roadmap.md); the action set and default were chosen by the
product owner.

- **Inside the card, over the top-right corner.** The mock-up had it sticking out above the
  card, but cards clip overflow (`overflow: hidden`, needed for rounded corners and stripes).
  It covers the end of the first line while hovered, like the edit button of other boards.
- **Transparent, not hidden.** It is always in the DOM and clickable; a pointer must hover the
  card to reach it, which reveals it. Keyboard focus reveals it too. This keeps `⋮` reachable
  for e2e tests and users' snippets (`item-postfix-button` stays on it).
- **Mark as done toggles the checkbox**, through the Tasks plugin when it handles the line —
  the same as clicking the checkbox; it does not move the card to a *Complete* list.
- **Move to next list** puts the card at the top of the next list, like *Move to list*, and is
  disabled in the last list rather than hidden, so buttons never shift.
- **Mobile keeps the old `⋮` button**: `Platform.isMobile` (phones and tablets) has no hover.
- **Linked cards**: the set comes from the viewed board (`viewStateManager` on `KanbanContext`,
  which linked lanes do not override); *Move to next list* is disabled, as the next list of the
  card's own board may not be on screen.
- **Stored values are sanitized** (`sanitizeQuickActions`): unknown ids (from a newer version
  synced to another device), duplicates and anything past five are dropped, so a bad value can
  never break rendering. Its enabled state follows `laneCount` on `KanbanContext`, since cards
  are memoized and would not notice a new list.

## 2026-11-12 — Date position replaces "Move dates to card footer"

Step 2 of [card-roadmap.md](card-roadmap.md). The product owner wanted a choice of three and
dates in the new card footer by default.

- **New key `date-position`** (`body` / `both` / `footer`, default `footer`) instead of
  changing the type of `move-dates`: an old plugin version reading a string from `move-dates`
  would treat any value as "on".
- **`move-dates` is still read, never written.** `storedDatePosition` maps it per settings
  layer (true → footer, false → body), so a board's own legacy value beats a global
  `date-position`. Board files keep the key until the setting is changed in the UI, which
  writes `date-position` and removes `move-dates` — unchanged boards stay byte-identical.
- **Default `footer` changes the look of boards that never set the switch** (it was off by
  default, so their dates were in the text). The product owner accepted this; the CHANGELOG
  says how to get the old look.
- **The old "card footer" (the line below the text) is not a position any more.** With the
  switch on, the date used to sit on that line; it now goes to the footer chip. Tags, task data
  and inline fields still use that line; their settings are relabelled *below the card text*
  (keys unchanged), so "footer" means one thing.
- The relative date goes into the date chip ("· in 3 days"); on the line below the text it is
  shown only when dates stay in the text. It keeps the old `item-metadata-date-relative` class
  for users' CSS snippets.
- *Both* means both in the table view too: the date stays in the card text and gets the Date
  column.

## 2026-10-25 — Date tags as written, hiding dates (issue #16 follow-up)

The author of #16 wants the card to show the date tag as written so their tag CSS applies,
and a way to hide the date on cards.

- **Setting `date-tags-as-written`, off by default** (product owner's choice), tag syntax only.
  Showing the tag always would drop the display formats for people who like them.
- The title keeps the bare tag text inside the date wrapper (`kanban-starlane__date-tag`), so
  Obsidian renders a real `a.tag` with its `href`. Writing our own `<a class="tag">` does not
  work: Obsidian parses the text inside inline HTML again and adds a second tag. The footer
  renders the same structure itself.
- **A click opens the date picker** (product owner's choice), not the tag search: the tag click
  handler in `view/markdownEvents.ts` skips tags inside the date wrapper. There is no separate
  time element; the time is edited from the card menu.
- The tag takes the date colours when one matches, otherwise the theme's tag colours.
- **Hiding dates is a CSS recipe, not a setting** (product owner's choice): the user guide has
  a snippet. Upstream 1.x had hide-date settings and 2.0 dropped them; a setting comes only with
  more demand.

## 2026-10-17 — Highlighting cards by tag

The product owner wants important or urgent cards to stand out. Evaluated against upstream
requests (community-archive/obsidian-kanban #108, #739, #651, #999) and seven mock-ups.

- **Importance is a tag**, not new card syntax: a *Highlight card* switch on a *Tag colors*
  entry (`highlight: true`, written only when on). Tags already work with the filter, tag
  sort and Obsidian search; nothing new is written into card lines.
- **Left stripe + light tint** of the tag's color, made opaque for the stripe. Chosen over a
  full fill (unreadable with some colors, hides link/date colors), a top strip or a border
  (confused with the bottom stripe of linked cards) and an icon (hard to see from afar).
- Several highlighting tags: the first in *Tag colors* wins (simplest; the list cannot be
  reordered yet). Highlighting overdue cards and Tasks priorities is postponed.
- **Works without setup, for everyone.** `#urgent` and `#important` are added to the global
  *Tag colors* with highlight on, on new installs and updates alike (the project is young;
  the product owner accepted that already-tagged cards change colour). An existing entry for
  the tag keeps its colours and gets the highlight on. Done once per `defaults-version`
  (global settings), so deleted tags don't come back and a future ready-made mark reaches
  everyone once. Boards with their own *Tag colors* are not touched (that would rewrite board
  files). The tags are English in every language, as they are written into files.
- **Card menu → *Mark as*** submenu, one checkable item per highlighting tag, appended to the
  card's first line. Named after the meaning, not "Add tag", and a submenu leaves room for more
  kinds of marks later.

## 2026-10-14 — Dates as tags (issue #16)

A user marks notes with date tags (`#26-10-14-13-25-20`, nested `#26/10/14/...`) and finds
`@{…}` noise that only this plugin understands.

- **A second syntax, not a second source.** The `date-syntax` setting (`trigger` default,
  `tag`) picks one syntax per board; the other is plain text. Reading both at once would make
  every date feature handle two sources and two dates per card. Switching does not rewrite
  files (a converter was considered and postponed: mass rewrites are risky and lossy, e.g.
  time without a date, daily-note links).
- **Two-part format**: date `#YY-MM-DD`, optional time `-HH-mm-ss`. A date without a time is a
  shorter tag, so an explicit midnight (`-00-00-00`) stays distinguishable and nothing fake is
  written. Rejected: always writing the time with a trailing `-` meaning "no time" (two tags
  for one date in Obsidian's tag pane, breaks nested-tag counting).
- Strict parsing so tags like `#v1-2-3` never become dates. A custom format is a later step:
  it needs validation, as `.`, `:`, `,` and spaces end an Obsidian tag.
- Pickers and the card menu edit the first tag date in place; daily-note links are off in tag
  mode (a tag cannot be a link).

## 2026-10-05 — Lane descriptions

The product owner wants an optional short description under a list's title (like GitHub
Projects columns).

- **Stored as markdown under the lane heading**, before the cards. It stays readable and
  editable without the plugin and survives renaming the list. Rejected: a map in the
  settings JSON keyed by lane title (invisible in markdown, has to follow renames).
- Additive: such text used to be dropped on save, so boards without it do not change, and
  a board that had text there now shows it instead of losing it.
- Rendered as markdown (links, formatting, several lines), shown in full, never truncated.
- Edited from the lane menu, by double-click, or in the new-list form (product owner's choice).
  Clearing the text removes it from the file.

## 2026-09-26 — Card history

The product owner wants to see what happened to a card (what was done yesterday, how long
a card has been in its list), also for linked cards.

- **Stored in the board file**, in a `%% kanban-starlane:history` comment block before the
  settings (hidden in reading view, syncs with the board, card and history cannot drift
  apart). Rejected: the settings JSON (one line, grows without bound) and plugin data
  (not synced with the vault, lost when the board is copied).
- **Identity = block id.** Cards get a `^id` on their first event; the board UI does not
  show it. A card without events stays untouched, so existing boards do not change.
- **Derived by diffing boards** in `StateManager.setState`, not by instrumenting each action.
- **Only the fact of an edit** is stored, no text (product owner's choice); edits within
  2 minutes merge. Deleted cards drop their history. On by default, setting `card-history`.
- Edits made in the markdown are not recorded (we cannot tell who made them or when).

## 2026-09-26 — User guide on Zensical

`docs/user-guide/` was inherited from obsidian-kanban as loose Obsidian notes (wiki-link
embeds, one file per setting, spaces in file names) and had drifted from the fork's actual
settings (e.g. it still documented `hide-tags-in-card-titles` / `hide-card-display-tags` /
`hide-dates-in-card-titles` / `hide-card-display-dates`, which don't exist — this fork only has
`move-tags` / `move-dates`).

- **Zensical**, not the original mkdocs (the leftover `gh-pages` branch was built with mkdocs
  1.4.2 in 2023, before this fork). Same authors and Markdown dialect as Material for MkDocs,
  actively developed, no reason to pick the predecessor for a fresh setup.
- **Content follows the settings UI**, one page per `renderX` section in
  `src/settings/sections.ts`, so a new setting has one obvious place to document and drift is
  easy to spot in review.
- **Screenshots renamed to kebab-case** describing what they show (`date-trigger-setting.png`)
  instead of macOS screenshot timestamps; unreferenced ones and ones for since-removed settings
  were deleted rather than kept as dead weight.
- **Published via GitHub Actions** (`.github/workflows/docs.yml`) to GitHub Pages on push to
  `main`, building with a local Python venv (`npm run docs:*`) since Zensical is a Python tool
  and the rest of the toolchain stays npm-only.

## 2026-09-26 — Linked lanes

The product owner keeps one board per area (work, personal, study) and wants to see them
together. Rejected: card *types* on one shared board, because areas need different lane sets
and a shared backlog becomes a dump (tags + tag colours + search already cover "types").

- **One-directional.** A lane of D1 shows lanes of D2; the link is stored in D1's settings
  JSON only (`linked-lanes`). D2 is not changed by linking. Two-way links are two links.
- **Free order in the combined lane.** The interleaving is stored in D1 (`order`). D2 is
  written only when its own cards change lane or relative order. Linked cards get Obsidian
  block ids (`^id`) as stable identity; the board UI does not show block ids, and the
  product owner rejected anything visible on cards.
- **A linked card stays in its file.** It can only be dropped into lanes linked to its own
  board's lanes; the drop changes its lane in its own file.
- **Background boards.** Linked boards are loaded without a view (`plugin.retainBoard`),
  save through `vault.modify`, and share the StateManager with a view if one is open.

## 2026-09-26 — Fork setup

**Separate plugin, not a drop-in replacement.** Id `kanban-starlane`, name *Kanban Starlane*.
The original obsidian-kanban (by mgmeyers, archived) and this plugin can be installed side by
side. Community store publication is a goal but not the first priority.

**Own identifiers in the board format.** Frontmatter key `kanban-starlane`, settings marker
`%% kanban-starlane:settings`, view type `kanban-starlane`, CSS prefix `kanban-starlane__`
(`src/constants.ts`). Boards of the original plugin are converted by an explicit command
(`parsers/legacy.ts`, `plugin/migration.ts`) instead of being opened silently — otherwise both
plugins would fight over the same files. The markdown structure itself (headings, task lists,
archive, settings JSON) is unchanged: it is readable without the plugin and syncs well.

**Language-independent markers.** `Archive` / `Complete` are written in English and read in
any bundled language. Previously they followed the UI language.

**License: GPL-3.0-only.** The original is GPL-3.0 (its `package.json` wrongly said MIT). The
fork must stay GPL-3.0 and keep the original copyright; vendored MIT/ISC code (flatpickr,
Dataview/Tasks field parsing, Hot Reload in the test vault) keeps its notices.

**`minAppVersion` 1.8.7.** Raised from 1.6.2 so the plugin can rely on `getLanguage()` (the
moment-locale fallback is gone). Raise it deliberately when using newer APIs; CI tests both ends.

**Tooling.** npm (no yarn), TypeScript 5.9, esbuild, ESLint 9 flat config, Prettier, Vitest
with a fake Obsidian API, WebdriverIO + wdio-obsidian-service for e2e in real Obsidian.
Dataview is reached through `src/integrations/dataview.ts` with its own minimal API type: the
obsidian-dataview npm package's `getAPI()` reads the global `app` and bundles Luxon, and its
typings do not resolve outside its repository (they resolve to `any`).

**Obsidian internals are typed** in `src/integrations/obsidianInternals.ts` (module
augmentation of `obsidian`), never reached through `as any`. Each member is typed as narrowly
as the code needs; values of other plugins are typed per plugin in its integration module.

**Layered `src/`** — see `docs/dev/architecture.md`. Module moves are done with
`scripts/mv.mjs` / `scripts/move-symbol.mjs` so imports stay consistent.

**Agent-first repository.** `AGENTS.md` is the single source of instructions (Codex reads it,
`CLAUDE.md` imports it). Playbooks live in `.claude/skills/*/SKILL.md` and are written to be
usable by any agent.

### 2026-12-28 — Completion and storage

Keep archive membership independent of task state. Boards opt into the new counting
rule after seeing how many archived cards are unfinished. A separate destination option
moves newly completed cards on their owning board. Never guess a destination from a
translated list name or pick between duplicate titles. Reopening leaves the card in place.
