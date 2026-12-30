# Installation

Kanban Starlane is in Obsidian's community plugin store. You can also install it with BRAT or by
hand.

## Release and preview features

| Version | What you can try |
| --- | --- |
| [0.4.0](https://github.com/akremenetsky/kanban-starlane/releases/tag/0.4.0) | Boards, linked lists and relations and epics within a single board |
| [Development build](https://github.com/akremenetsky/kanban-starlane/blob/main/CHANGELOG.md#unreleased) | Tour, timers, cross-board relations and epic membership, planning and assistant setup |

Check your installed version in **Settings → Community plugins**. Installing a published
release with BRAT or by hand gives you the files for that release. Developers can follow
the [build instructions](https://github.com/akremenetsky/kanban-starlane#development)
to try the source in the repository's test vault.

## Community plugins (recommended)

1. Open **Settings → Community plugins** and turn off *Restricted mode* if it is on.
2. Click **Browse**, search for **Kanban Starlane**, then **Install** and **Enable**.

Obsidian updates the plugin together with your other community plugins. The
[plugin page](https://community.obsidian.md/plugins/kanban-starlane) lists the releases.

## BRAT

Use BRAT to try versions before they reach the store.

1. Install [Obsidian42 - BRAT](https://github.com/TfTHacker/obsidian42-brat) from the community
   plugin store.
2. In BRAT's settings, add this repository as a beta plugin:
   `akremenetsky/kanban-starlane`.
3. Enable **Kanban Starlane** under **Settings → Community plugins**.

BRAT also keeps the plugin updated automatically.

## Manual install

1. Download `main.js`, `manifest.json` and `styles.css` from the
   [latest release](https://github.com/akremenetsky/kanban-starlane/releases/latest).
2. Copy them into `<your vault>/.obsidian/plugins/kanban-starlane/`.
3. Enable **Kanban Starlane** under **Settings → Community plugins**.

![Enabling the plugin in Community plugins](../assets/install-enable-plugin.png)

## Requirements

Kanban Starlane requires Obsidian 1.8.7 or newer.

Already using the original Kanban plugin? See
[Coming from the Kanban plugin](migrating-from-kanban-plugin.md) — both plugins can run side by
side until you convert your boards.
