# Inspect a secretary setup offline

From the repository root, use Node.js to compare the [fictional snapshot](example-setup.json).

```sh
node agent-kit/check-setup.mjs < agent-kit/example-setup.json
```

The report says `consistent` **as of the recorded timestamp**. The checker reads standard input
and prints a comparison. It has no provider connection, scheduler, file writer or delivery
channel. It cannot establish whether the observations are authentic or still current.
The example creates no jobs. To rehearse a failure, edit a disposable copy and change
`delivery.confirmed` to `false`. Expect `manual` with `verify test receipt`.

## Prepare a snapshot

Use a separate file per provider and workspace. Redact paths, job IDs, recipients and board
names with consistent local aliases. Use single-line aliases without control characters or
leading or trailing whitespace. The checker compares them literally. A malformed workspace
alias makes the inventory unreliable, even during shutdown. Keep secrets, note contents
and raw logs out of the snapshot. Gather observations independently of the planning prompt.
Only perform an actual test delivery or schedule change with explicit permission.

**Expected** describes the agreement. Copy the sample and replace these fields.

| Field | Meaning |
| --- | --- |
| `provider` | `hermes`, `openclaw`, `opencode` or `generic` |
| `workspace`, `recipient` | A workspace alias and the selected private recipient alias |
| `testId` | A fresh, harmless label agreed for this delivery test |
| `timeZone` | The agreed IANA time zone, e.g. `Europe/Paris`. Numeric offsets such as `+01:00` are invalid. |
| `profile`, `readOnly` | `Advisor`, `Assistant` or `Autonomous`, and the boolean Forbid all edits preference |
| `sources` | Unique aliases for the approved boards. Use `[]` for a manual summary without board access. Any selected boards require access evidence even when no jobs are requested. |
| `routines` | One entry per requested job, or `[]` for manual mode. Each `key` is Morning, Weekly focus, Weekly review or Period close. Calculate `nextLocal` independently from the agreed calendar as `YYYY-MM-DDTHH:mm`. |
| `disconnect` | Use `true` with `routines: []` to check both shutdown and grant revocation. Otherwise use `false`. |

**Observed** describes what you independently checked in the selected provider.

- Record `provider` and inspection time `at` in UTC with whole seconds, e.g. `2027-01-05T12:00:00Z`.
  Set `scheduler` to true only for a working scheduler. Check the Hermes cron runtime,
  check the OpenClaw Gateway separately (`gateway: true`), verify OpenCode automation
  support in the intended project and agent, or check the generic host's scheduler. Use false for an unknown capability.
- Set `access` to `verified` only after checking effective permissions in the trusted connector.
  Record `revoked` after confirming access is gone. Use `unknown` for missing evidence.
- For `delivery`, record the actual `recipient` and received `testId`. Verify the channel is
  `private` and set `confirmed` only when the recipient acknowledges that test. A successful
  job exit alone cannot establish receipt. Use `null` when unavailable.
- List all secretary `jobs`, including paused ones and previous recipients. Only set
  `inventoryComplete` to true after checking all pages. Each job needs a unique `id`,
  `workspace`, routine `key` and boolean `enabled`. For active jobs record the observed
  `recipient`, `private`, `timeZone`, `nextRun` in UTC with whole seconds, `profile`,
  `readOnly` and `sources`. Set `verifiedInJob` only after verifying the saved skill,
  effective permissions and source boundaries in the scheduled context. Interactive
  chat access can differ.

## Interpret the comparison

Exit 0 means a matching snapshot or a clean manual configuration. Exit 1 lists mismatches
and recommends manual operation. Exit 2 means invalid input. The checker validates the
agreed calendar dates and time zone even when jobs are missing. Use a private manual summary
when evidence is missing. The check covers the next occurrence at minute precision.
Review recurrence rules, period boundaries and ambiguous daylight-saving hours separately.

Recheck after setup with a fresh inventory. Keep a matching job, leave paused jobs paused
and investigate duplicate or missing jobs before proposing changes. For each requested
routine the checker examines every enabled copy and reports each distinct mismatch once.
Check all copies in the provider to identify the affected jobs. When disconnecting,
stop jobs and revoke permissions independently. Compare again after each change.
A clean disconnect reports `manual` with no issues. A remaining active job or grant
requires follow-up even if the other was removed.
