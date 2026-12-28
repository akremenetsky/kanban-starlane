# Local commands (experimental)

Run `npm run build:tools` from the repository. The ordinary Obsidian plugin needs none of
these tools. The standalone adapter currently supports listing top-level cards and completing
or reopening an ordinary card with a unique block ID. Use an isolated copy of the board with
Obsidian closed. A board using custom Tasks behavior requires the host. Do not enable the
adapter on such boards. For ordinary tasks it honors a board's optional completion destination.
It can move the card to the top of a uniquely named completing list on the same board.
Reopening leaves it there. Arbitrary moves, linked transfers and global Obsidian
preferences remain unsupported.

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
`complete` and `reopen`. Only the CLI needs the action in the JSON object. A write needs
the returned revision, a unique operation ID, owning board and block ID. For a confirmed
operation the user must put the exact request under `approval` in the protected policy:

~~~json
{"action":"complete","board":"Example.md","revision":"<from list>","blockId":"k3f9a2","operationId":"demo-1"}
~~~

The adapter treats every write as proactive because a model cannot attest to direct user
intent. Advisor and Assistant require confirmation. Autonomous permits ordinary status
changes. Optional per-action overrides are allow, deny or confirm. Remove a board to revoke
access. A policy file is not a sandbox. Do not give the agent unrestricted shell access,
raw write access or control over the process arguments. Use a dedicated OS boundary.

Commands lock the file among cooperating CLI and MCP writers, validate the source revision,
sync a temporary file, recheck the grant and source and replace the original by rename.
Existing history records support retry recognition. With history disabled the revision
still protects stale writes but an operation cannot be recognized across revisions.
After a crash, check for live writers and inspect the original and pending files before
manually resolving a leftover .starlane-lock. External editors, live Obsidian buffers and
separate synchronized copies do not participate in this lock. A competing write between
the final check and rename cannot be excluded. Multi-file commands are not supported.
