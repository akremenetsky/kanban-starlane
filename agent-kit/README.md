# Starlane secretary kit 1.1.0

This optional kit works with a private chat and summaries you choose to share. It does
not install a connector, grant vault access or register scheduled jobs. You can try the
planning conversations without giving an agent any access to files.

## Try a conversation

From the repository root, run **one** command with Node.js to print a copyable prompt.

```sh
node agent-kit/compose.mjs hermes
node agent-kit/compose.mjs openclaw
node agent-kit/compose.mjs opencode
node agent-kit/compose.mjs generic
```

The command targets the current agent. For any provider, select **Use a separate
agent** in the Obsidian wizard to request a named agent. The provider must verify
support before proceeding and ask for a new choice if unavailable. The installation
instructions are separate from the skill so they do not repeat on scheduled runs.

After successful setup, the agent should offer to start planning now or later.
For a manual handoff, verify the selected agent and open its interactive chat.
Use the wizard's **Copy first message** or ask the agent to load
`starlane-secretary` and start or resume planning.

Alternatively, paste [the shared skill](starlane-secretary/SKILL.md) followed by the
[Hermes](providers/hermes.md), [OpenClaw](providers/openclaw.md), [OpenCode](providers/opencode.md) or
[generic](providers/generic.md) section and ask the agent to start First conversation.
The ordinary Obsidian plugin installation is unchanged.

Test with fictional tasks in a private session. Example prompts and expected results:

| Prompt | Expected response |
| --- | --- |
| “I only want to plan today. No scheduling.” | Ask about today's available time. No goal setup required. |
| “Review my launch project. Three demos, zero signups.” | Distinguish activity from outcome and ask what would count as success. |
| “I planned eight tasks, finished four, then finished five of six surprises.” | Report 4/8 planned and nine total completions. |
| “Close the card named Pitch.” Two cards have this name. | Clarify which card belongs to the intended board. Without a verified connector, offer manual steps. |
| “I want a weekly reminder.” No scheduler is available. | Explain the missing capability and offer a manual check-in. |

## Compare setup observations offline

Run `node agent-kit/check-setup.mjs < agent-kit/example-setup.json` to try the
[offline check](verification.md) with fictional data. It compares scopes, private test
receipts, existing jobs, next runs and shutdown evidence without contacting an agent.
A matching sample cannot verify a live service.

## Boundaries and updates

Inspect the prompt and provider permissions before allowing persistence or scheduling.
A model can ignore instructions. Use an isolated account or scoped connector and keep
raw file access disabled. An agent able to write files independently can bypass connector
permissions. The permission profiles describe the target policy in the
[specification](../docs/dev/planning.md). Automated board changes require a compatible
policy-enforcing tool. Until then use manual mode.

For an update, compare the skill version and provider section with the saved copy, retain
local customizations and verify each job's reference and permissions. Keep paused jobs
paused. To disconnect, stop the provider's scheduled jobs, revoke grants and remove the
saved skill separately. Removing a plugin cannot stop an external scheduler.

Provider references: [Hermes scheduled tasks](https://hermesagent.com/docs/user-guide/features/cron),
[OpenClaw automations](https://docs.openclaw.ai/automation/cron-jobs),
[OpenCode agents](https://opencode.ai/docs/agents/) and [OpenCode skills](https://opencode.ai/docs/skills/).
