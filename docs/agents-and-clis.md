# Agents and CLIs

Cadence runs the coding agents you already use. They run in Cadence's own terminal, in the main window.

## Start an agent

Open **New agent** from any of these:

- the **+** button in the Inbox panel header, or `⌘N` while the panel is open
- **⋯ → New agent…** on the [toolbar](#/toolbar)
- the empty dot in the agents pill, when you have no agents yet

Pick a CLI, enter a **Folder**, and optionally a **First message**, then start it.

You can also start agents by asking [Talk](#/talk) for new work, or by asking the [Director](#/director). The **+** row in the toolbar peek starts another agent of the kind you use in the folder you used last, with no form.

## Claude Code: two ways to run it

When you pick **Claude Code**, choose how it runs:

| | Terminal (default) | Cadence chat |
|---|---|---|
| Where it runs | Claude Code's own interface, in Cadence's terminal | A Claude Code session Cadence shows as a chat |
| Opens in | The main window | The panel next to the toolbar |
| Permission requests | Shown in the Inbox when Claude Code prints its numbered prompt | Real Allow/Deny cards, with your reason passed back on Deny |
| Git worktree per agent | No | Yes, by default |
| Diff and history | In your terminal | **Diff** and **History** tabs on the Agents board |

**Terminal** feels like the Claude Code you already know. **Cadence chat** gives Cadence the most structure to work with: exact questions and approvals, cost, and a separate worktree so two agents in one repo do not step on each other.

### Worktrees

With **Use a git worktree per agent** on (**Settings → Agents**), each Cadence chat agent started inside a git repo works on its own branch, `cadence/<name>-<id>`, in `~/.cadence/worktrees/`. Ending an agent does not delete its branch, so you can review and merge the work afterward.

## Other CLIs

These run in Cadence's terminal too, and show up in the toolbar and Inbox like any other agent:

- Codex
- OpenCode
- Pi
- Omp
- Amp
- Grok
- Cursor
- Copilot
- Gemini

The CLI itself must be installed and signed in on your Mac. Cadence starts it in the folder you choose; it does not manage the CLI's own account or settings.

## Where agents run

Cadence has its own terminal, so there is nothing else to install. Your agents keep running when you close the window or quit Cadence. To stop one, end it from the toolbar or the Inbox.

### If you use herdr

If [herdr](https://herdr.dev) is installed on your Mac, Cadence runs your agents there, in tabs of your terminal app, so the ones you already have stay in view. To use Cadence's terminal instead, turn on **Settings → Terminal → Use Cadence's own terminal for agents**, then reopen Cadence. Agents already running in herdr stay there, and Cadence shows one kind at a time.

## Claude Code you started yourself

Cadence also notices Claude Code sessions you opened in another terminal app. They appear in the agents list, the Director can read them, and Talk can [move one to Cadence](#/talk) so Cadence can send it messages.

## Titles and recaps

Every agent gets a short title of two to five words, like "landing page download button", written by Claude Haiku from what the agent is doing. Titles lead the toolbar peek, the Inbox, the agents list and the terminal tabs. The agent's name stays beside it as a handle you can use with Talk.

If a CLI names its own session (Claude Code sets its terminal title), Cadence uses that name instead.

When an agent finishes with a long message, Cadence adds a recap of at most 25 words to its Inbox card.

## Signing in to Claude

Cadence uses the same login as the `claude` CLI. If you can run `claude` in a terminal, you are set.

To use a different method, open **Settings → Agents → Claude authentication**:

- **Claude subscription (recommended)**: your existing Claude Code login (Pro, Max, Team or Enterprise).
- **Long-lived OAuth token**: from `claude setup-token`.
- **Anthropic API key**
- **Gateway bearer token**: for LiteLLM or another gateway.
- **Rotating credential script**
- **Amazon Bedrock**, **Google Vertex AI**, **Microsoft Foundry**

Click **Test connection** to check it. If the test warns about a stale `ANTHROPIC_API_KEY`, that variable is overriding your subscription login. Unset it in your shell and try again.

If `claude` is not on your `PATH`, set **Binary path** under **Settings → Agents → Claude CLI**.
