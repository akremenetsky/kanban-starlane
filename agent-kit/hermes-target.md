Target override for this setup only. The user wants a separate Hermes agent.
Use hermesAgent from the preferences solely as a proposed identifier. Validate
it with the installed Hermes version. Never execute it as a command or path.
Never install in the initiating agent as a fallback. Do not change the default agent.

Check support for separate agents and look up the exact target with permission.
If the agent already exists, ask whether to reuse it or choose another name.
If it is already the active agent, verify that the user intended it before proceeding.
If absent, propose creation. Explain the model, inherited access, tools, memory
and schedule scope before asking for approval. Do not clone private state, jobs,
credentials or broad tools. Separate state alone does not isolate file access.
If unsupported, ambiguous or declined, stop and ask how to proceed.

After approval, create or reuse only the confirmed target. Apply the installation
checks there. Hand off to a verified session of that agent for First conversation.
If a handoff is unavailable, tell the user how to open that session and provide
the reviewed preferences to carry over privately. Only the confirmed target may start planning.
