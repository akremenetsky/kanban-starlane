# Choose permissions

Start with a [manual summary](manual.md) if you only need advice. Leaving
**Board aliases** blank asks the assistant to use your summary. A board nickname
in the wizard does not grant access to the file.

## Choose how much initiative to allow

The **Access profile** in the [wizard](setup.md) tells the assistant how you want
it to behave. These are instructions for the conversation. The actual permissions
come from the tools you configure separately.

| Profile | Ordinary task edits you request | Tasks or plan changes the assistant initiates | Goal edits or deletion |
| --- | --- | --- | --- |
| **Advisor** | Ask first | Deny | Deny |
| **Assistant** | Allow | Ask first | Ask first |
| **Autonomous** | Allow | Allow | Ask first |

**Forbid all edits** asks for read-only behavior with any profile. For example,
an Advisor may suggest moving *Invite three testers* into today's plan. With
edits forbidden, you make the change yourself.

## Give access to one board

1. Pick a disposable board with fictional cards. Agree on which board your alias
   identifies. A card shown through a linked list still belongs to its source
   board. Grant access to that source separately only if you intend to share it.
2. In a trusted tool, allow reading just the selected board. For read-only use,
   disable all writes there too. Keep the tool configuration and raw vault files
   outside the agent's control. A prompt cannot limit unrestricted file or shell access.
3. Ask the assistant to name one test card on the allowed board. Check the tool's
   grants yourself. If the agent cannot read the board, return to a manual summary.
4. If you decide to allow edits, enable only the operations you need. Before
   approving one, compare the owning board, card ID, current revision and exact
   change. Resolve duplicate titles before proceeding.

A tool may be stricter than the profile. For example, Starlane's
[experimental CLI and MCP](tools.md) require approval for **every** Assistant
write by default. They cannot change goals or delete cards. Leave unsupported
actions as suggestions.

Writing a [local recommendation](../guide/secretary.md#local-recommendations)
needs its own permission for that one file. To end access, [revoke the grants
and stop reminders](reminders.md#disconnect-or-switch-providers).
