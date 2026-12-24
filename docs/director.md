# Director

Ask the Director what your agents are doing, or have it hand out work. It's a Claude session that can see them all, on your own Claude Code sign-in.

## Ask it something

- **Out loud**: tap Option twice and ask "what is everyone working on?" [Talk](#/talk) sends questions about your agents to the Director, and the answer opens in a panel.
- **By typing**: click **Director** in the sidebar of the Cadence window, or in the [Inbox](#/inbox)'s list of agents.

It starts the first time you need it and remembers the conversation. Asked about the day, it also counts agents that have ended, and says so when its list doesn't go back to the morning.

Try these:

- "Is anything stuck?"
- "What did everyone do today?"
- "Which agent touched the billing page today?"
- "Start an agent for this repo and have it fix the failing tests."
- "Tell the backend agent to add pagination, then check on it."
- "Which terminal printed that migration error?"

## What it can do

| It can | Asks you first | Tool |
|---|---|---|
| List every agent and what it's on | No | `list_agents` |
| Read what one agent is doing | No | `agent_status` |
| Search what your terminals printed | No | `search_terminals` |
| Send an agent a message | No | `message_agent` |
| Start a new agent | No | `spawn_agent` |
| Stop an agent | Yes | `kill_agent` |

It can also read files and run commands that only look, like `ls`, `git status` and `git log`. Any other command asks you in the Inbox.

The Director asks whatever you set the button at the top of the [Inbox](#/inbox) to. **Edits** and **Full access** are for your other agents.

## Which agents it can reach

| Agent | What the Director can do |
|---|---|
| Running in a terminal in Cadence | Read it, message it, stop it |
| A Cadence chat the Director started | Read it, message it, stop it |
| A Cadence chat you started from **New agent** | Nothing. Talk to that one yourself |
| Claude Code you opened in another app | Read it. Use [Talk](#/talk) to move it into Cadence |
| On another computer you've linked | Read it and message it, unless you set that computer to read only |

## When Cadence isn't sure who you mean

If two agents fit your request equally well, Cadence doesn't guess. The Director asks you, with one numbered option per agent. Pick one and it passes your request on. It doesn't do the work itself.
