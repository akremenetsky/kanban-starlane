# Kanban Starlane

[![License: GPL v3](https://img.shields.io/badge/license-GPL--3.0-blue)](LICENSE)
[![Obsidian](https://img.shields.io/badge/Obsidian-%E2%89%A51.8.7-7C3AED)](https://obsidian.md)
[![BRAT](https://img.shields.io/badge/install%20with-BRAT-8b5cf6)](https://github.com/TfTHacker/obsidian42-brat)

**Kanban boards for [Obsidian](https://obsidian.md), stored as Markdown notes.** Keep a board
for each project and bring work from several boards into one view. Lists are headings and
cards are checkbox tasks, so you can still read and edit your work without the plugin.

**In preview** — plan your week and day with the same cards, on your own or with an
AI assistant such as Hermes Agent, OpenClaw or OpenCode.

[Install](#installation) · [User guide](https://akremenetsky.github.io/kanban-starlane/) ·
[Planning preview](#planning-preview) · [AI assistants](#optional-ai-assistants) · [Changelog](CHANGELOG.md)

![Atlas launch board in Obsidian with an Offline maps epic, a blocked card and three weekly outcomes in the sidebar](docs/user-guide/assets/atlas-launch-week.png)

*Atlas launch, shown in the [development build](CHANGELOG.md#unreleased). Two of the four
tasks for “Make maps work offline” are done. The weekly plan on the right updates as you work.*

## What you can do in [0.4.0](https://github.com/akremenetsky/kanban-starlane/releases/tag/0.4.0)

- **See what needs attention.** Use [linked lists](https://akremenetsky.github.io/kanban-starlane/guide/linked-lists/)
  to bring the “In progress” lists from several projects together. Edit a card there and the change
  goes back to its original board.
- **Track a feature from start to finish.** Group cards on a board into an
  [epic](https://akremenetsky.github.io/kanban-starlane/guide/cards-and-lists/#epics),
  mark [dependencies](https://akremenetsky.github.io/kanban-starlane/guide/cards-and-lists/#card-relations)
  and follow progress by card count or size.
- **Choose a view.** Drag cards on a board, sort them in a table, or scan tasks as a list.
  All [three views](https://akremenetsky.github.io/kanban-starlane/guide/views/) use the same note.
- **Keep context on the card.** Show [linked note properties](https://akremenetsky.github.io/kanban-starlane/guide/linked-page-metadata/)
  and [Tasks or Dataview fields](https://akremenetsky.github.io/kanban-starlane/settings/inline-metadata/).
  Open [card history](https://akremenetsky.github.io/kanban-starlane/guide/card-history/) to see what changed.

## Planning preview

The features below are [unreleased](CHANGELOG.md#unreleased). In a development build,
run **Open planning**. Pick an outcome for the week, select cards from your boards and
choose **Pin week**. Check off a card in the sidebar and its original board updates too.

Use **Today** to choose what fits, then **Review** to compare your morning plan with work
that came in later. You can also track measurable goals, time a card, and link dependencies
or group cards into epics across boards. Planning works without an AI assistant.

[Plan your first week](docs/user-guide/guide/planning.md#start-with-one-outcome) ·
[Card timers](docs/user-guide/guide/timers.md) ·
[Cross-board links](docs/user-guide/projects/relations.md)

### Optional AI assistants

In the preview, **Set up a secretary** prepares instructions for **Hermes Agent**,
**OpenClaw**, **OpenCode** or another AI assistant. Copy them into a private chat and start with a
summary you choose to share. The wizard sends nothing and grants no access. Configure
file permissions, schedules and notification delivery separately in your agent.

[Assistant setup](docs/user-guide/automation/setup.md) · [Agent kit](agent-kit/README.md)

The experimental [CLI and MCP server](docs/user-guide/automation/tools.md) are separate builds for
working with ordinary cards. Use them on an isolated copy with Obsidian closed.

## Installation

1. In Obsidian 1.8.7 or newer, open **Settings → Community plugins → Browse**.
2. Search for [Kanban Starlane](https://community.obsidian.md/plugins/kanban-starlane),
   then choose **Install** and **Enable**.
3. Right-click a folder and choose **New Kanban board**. Add lists such as *Up next*,
   *In progress* and *Done*, then drag your first card between them.

[BRAT and manual installation](https://akremenetsky.github.io/kanban-starlane/getting-started/installation/) ·
[Board settings](https://akremenetsky.github.io/kanban-starlane/settings/)

## Coming from the Kanban plugin

You can install both plugins side by side. To try one board, open it and run
**Convert board from the Kanban plugin** from the command palette. Conversion changes
the plugin identifiers and keeps lists, cards, the archive and board settings.
The [migration guide](https://akremenetsky.github.io/kanban-starlane/getting-started/migrating-from-kanban-plugin/)
covers converting all boards, importing global settings and disabling the original plugin.

## Development

```bash
npm install
npm run dev        # watch build, installs into test-vault/ — open that folder as a vault
npm run install-plugin -- <path to vault>   # build and install or update the plugin in a vault
npm run check      # typecheck, lint, format check, unit tests
npm run test:e2e   # end-to-end tests in real Obsidian
```

After `install-plugin`, restart Obsidian or disable and re-enable Kanban Starlane.
Compare the build ID printed by the installer with the one at the top of
**Settings → Kanban Starlane**. Development builds can share a version number.

Start with [AGENTS.md](AGENTS.md) (conventions and workflow — for humans and AI agents alike)
and [docs/dev/](docs/dev/architecture.md) (architecture, board format, testing, decisions).

## Credits and license

Kanban Starlane is a fork of the [Kanban plugin](https://github.com/mgmeyers/obsidian-kanban)
2.0.51 by Matthew Meyers. It is developed on its own roadmap.

Copyright (C) 2021–2024 Matthew Meyers — original Kanban plugin
([his note on the project's history](docs/history/original-maintainers-note.md)).
Copyright (C) 2026 Anton Kremenetsky — Kanban Starlane modifications (see [CHANGELOG.md](CHANGELOG.md)).

Licensed under the [GNU General Public License v3.0](LICENSE). Flatpickr and the bundled
parts of Dataview and Tasks retain their MIT licenses. Hot Reload in the test vault uses
the ISC license.
