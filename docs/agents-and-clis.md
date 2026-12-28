# Agents and CLIs

Cadence runs the coding agents you already use, like Claude Code and Codex, each in its own tab. Start one in a folder and it keeps going, even after you quit Cadence.

## Start an agent

1. Click **⋯** on the [toolbar](#/toolbar) and choose **New agent…**. Or click **+** in the [Inbox](#/inbox) panel.
2. Pick an agent. Cadence starts with one that is installed on your computer and says when one is missing.
3. Under **Folder**, type part of the folder's name and pick it, or drag the folder onto the field. Leave it empty for your home folder. Add a **First message** if you want.
4. Click **Start**.

There are faster ways:

- Press `⌘N`, or click **New agent** above the sidebar in the Cadence window, for the agent you used last, in the folder you're in. The arrow beside it offers **New agent as a chat**, **New agent in a terminal**, **Group chat** and **New terminal**. In a chat you can start writing before the agent is up.
- To write the first message or choose another folder in the Cadence window, click the arrow beside **New agent**, then **More options…** and **Pick a folder or first message…**. Projects you have open are at the top of the list, and you can drag a folder onto the field.
- Tap Option twice and say what you need. See [Talk](#/talk).
- Rest the pointer on the toolbar's dots and click **New** for another agent of the same kind, in the folder you used last.
- Press `⌘T` in the Cadence window for a new shell, and type `claude` or `codex` as you always do.

### From the Dock, Finder and Shortcuts

On a Mac you can start one without going to Cadence first:

- **Dock**: drop a folder on Cadence, and the agent you used last starts there. For your home folder or a whole disk, Cadence asks first. Drop up to five at once, and each gets an agent. The number on the icon is the same as in the [Inbox](#/inbox): how many questions wait for you. Right-click it to go to one, start a new one or talk to the Director.
- **Finder**: right-click a folder, then **Services** and **New Cadence Agent Here**.
- **Shortcuts, Spotlight and Siri**: these actions are there for you to use or to build into a shortcut of your own:

| Action | What it does |
|---|---|
| **Start an Agent** | Starts an agent in the folder you choose, and gives it your first message if you write one |
| **Ask the Director** | Sends your message to the [Director](#/director) |
| **Show an Agent** | Brings an agent that is running to the front |
| **Get Agents That Need You** | Lists the agents that wait for your answer |

To Siri, say "Start an agent in Cadence", "Ask the Cadence Director", "Which agents need me in Cadence" or "Show an agent in Cadence".

## Agents you can run

Cadence can start all of these. It lists them while they run in its window and shows whether each one is working, done or waiting for you. The rest depends on the agent:

| Agent | As a chat on your Mac and iPhone | Answer its questions from the Inbox or by voice |
|---|---|---|
| Claude Code | Yes | Yes |
| Codex | Yes | Yes |
| OpenCode | Yes | Yes |
| Goose | Yes | Yes |
| Pi | Yes | Yes |
| Gemini | In its terminal | Yes |
| Grok | Yes | Yes |
| Copilot | In its terminal | Yes |
| Cursor | In its terminal | Yes |
| Omp | In its terminal | Yes |
| Aider | Yes | Yes |
| Amp | In its terminal | In its terminal |

If Cursor or Copilot is still working after you press **Stop**, Cadence tells you. Press `Ctrl+C` in its terminal then.

If a terminal was open while Cadence updated, press **Restart the terminal** in **Settings → Terminal** once. Until then, some of what is new for agents doesn't work. Cadence asks before it interrupts an agent.


Each one has to be installed and signed in on your Mac. **Settings → AI** can install Claude Code for you, and Codex if you have npm or Homebrew. Cadence doesn't manage their accounts or settings.

**Local model** runs an open model on your Mac, inside Claude Code's terminal. Cadence sets up Ollama (about 175 MB) and downloads the model. It's free, and less capable than Claude, so give it smaller tasks.

## Find your way around the window

The sidebar lists every agent by project and branch, with the [Director](#/director) first. Agents that run in another app are in the same list, with the app's name beside them. Click one to go to it where it runs. Anyone waiting for you is at the top, under **Needs you**.

While the sidebar is open, it takes the place of the tabs. Hide it, and the tabs are back. `⇧⌘←` and `⇧⌘→` move a tab in their order, with either.

| Key | What it does |
|---|---|
| `⌘J` | Go to the next agent that needs you |
| `⌘T` | Open a new tab |
| `⌘D` / `⇧⌘D` | Split right / down |
| `⇧⌘Return` | Make one terminal fill the tab, or put it back |
| `⌘F` / `⇧⌘F` | Search this terminal / every terminal |
| `⌘W` / `⌥⌘W` | Close a terminal / a tab |
| `⇧⌘T` | Bring back what you closed last |
| `⌘/` | Show or hide the sidebar |
| `⇧⌘P` | Search agents, commands and what's in your terminals |

To change a key, open **Settings → Terminal → Keyboard shortcuts**.

To copy text from a terminal, drag over it and press `⌘C`. If the program uses the mouse itself, like vim, tmux or Claude Code in full screen, hold `⇧` while you drag.

If you drop something on an agent that isn't a file on your Mac yet, such as a picture from a web page, Cadence keeps a copy in `~/.cadence/drops/`. The copy goes to the Trash 30 days after that agent has ended. Files of your own are never touched. What you dropped anywhere else, such as on the Director or on a plain terminal, stays until you delete it.

To open a file whose path stands in a terminal, hold `⌘` and click the path. Nothing is started that way: scripts open as text, and programs are only shown in Finder. This works for files on this computer.

Drop files from Finder on a terminal, a chat, your answer in the Inbox or a new agent's first message. Cadence adds their paths to the text. The agent reads them from there.

Aider gets a picture differently: Cadence adds it to Aider's chat, and Aider sends it along with every message until you take it out. The chat shows the command for that. If Aider's model can't see pictures, its chat says so.

## What stops an agent

| You do this | What happens |
|---|---|
| Close the window, quit Cadence or update it | The agent keeps running |
| Quit Cadence while the Director or a Cadence chat is working | It stops where it is. On a Mac, Cadence asks you first |
| Close its tab or terminal | The agent ends after 60 seconds. Press `⇧⌘T` before then to get it back |
| Close one that goes on by itself later | It won't go on any more. Cadence says so when you close it |
| End it from the toolbar or the Inbox | The agent ends right away |
| Restart your Mac | Claude Code and Codex reopen their conversation when you open Cadence. Pi doesn't. Type `pi --resume` in its terminal and choose it |

Claude Code can go on by itself later, with `/loop` or on a schedule. If that's within about an hour, its tab says when, for example **Waits until 3:20 PM**. If an agent has answered but helpers it started are still at work, its tab says **Helpers working**, and it doesn't look finished. When you close an agent that isn't finished, Cadence says what ends with it. On a server, this works once the server has restarted with this version of Cadence.

To wait longer than 60 seconds, change **Undo close time** in **Settings → Terminal**. The limit is 600.

After that time, `⇧⌘T` opens the agent's conversation again in a new terminal. This works for Claude Code, Codex, OpenCode, Goose, Pi, Gemini and Grok.

An agent's own copy of the project begins at your last commit. What you haven't committed yet isn't in it, nor are files Git leaves out, such as `.env` or `node_modules`, or the contents of submodules. Commit first, or tell the agent where to find what it needs.

**Changes** also shows what an agent did inside a submodule, file by file.

If an agent with its own copy of the project leaves unfinished work, Cadence keeps the copy and tells you where it is.

## Carry on with an agent that has ended

When Claude Code, Codex, OpenCode, Goose, Pi, Gemini or Grok has ended in a terminal, its conversation isn't lost. In its chat, press **Carry on**. If you had it open as a terminal, hover it in the sidebar, click **⋯**, then **Carry on with its agent**. The same conversation opens in a new terminal, and the old terminal stays open. With Grok, this is for conversations held with one of xAI's models.

## See an agent as a chat

An agent in a terminal can show as a chat instead. Hover it in the sidebar, click **⋯**, then **Show as a chat**. **Show as a terminal** switches back. To start a new one this way, click the arrow beside **New agent** and choose **New agent as a chat**.

It's the same agent in the same place. What you write in the chat is typed into its terminal, and its questions show as buttons. Cadence remembers your choice for each agent. What you typed and didn't send is still there after you quit Cadence.

This works for agents on this computer: Claude Code, and on a Mac or Linux computer also Codex, OpenCode, Goose, Pi, Grok and Aider. OpenCode, Goose and Pi can use any model, including one that runs on your own computer. Other agents show as terminals.

In each of these chats you read the whole conversation with the agent's changes, answer its questions with buttons, send pictures and stop the agent. The rest differs:

| Agent | Shows its list of steps | Where a command like `/compact` answers | You can carry on after it has ended |
|---|---|---|---|
| Claude Code | Yes | In the chat | Yes |
| Codex, OpenCode, Goose, Grok | Yes | In its terminal | Yes |
| Pi | It keeps none | In its terminal | Yes |
| Aider | It keeps none | In the chat | No |

The chats on the iPhone do the same, but an agent that has ended is carried on with on your computer.

Aider sees a picture only if its model can. When two Aiders run in the same folder, Cadence can't tell their conversations apart. Use their terminals, or start each in a folder of its own.

If you have begun a line in Goose's or Aider's terminal, a message from the chat isn't sent along with it, and Cadence tells you so. Send or clear the line first.

After `/new` or `/resume` inside Grok, Cadence can't tell which conversation is open and shows no chat. Go on in Grok's terminal, or quit Grok and start it again to get the chat back.

### Messages you send while it works

The chat shows your message as waiting until the agent reads it. If you press **Stop** before that:

| Agent | What happens to your message |
|---|---|
| Aider, Goose | The agent starts on it |
| Grok | The agent starts on it. If Grok had not begun to answer the message before it, that one comes back as not sent |
| OpenCode | The agent reads it together with your next message |
| Pi | It comes back as not sent. Choose **Send again** or **Discard** |

If the terminal is restarted before Claude Code has read your message, it comes back as not sent too.

### Sent too early

`Return` sends, `⇧Return` starts a new line. If a message went out half written:

1. If it still waits above the box and has an **Edit** button, click that. The agent never sees the first version.
2. If the agent has begun on it, press `Esc` in the empty box to stop it.
3. Press `↑` to get your words back, finish them and send again.

If your agents open in another app, like Ghostty, the chat opens in the Cadence window and clicking the agent still opens your app.

## See what happened today

Click **Feed** in the Cadence window. **Today** shows, newest first, which agents finished, which stopped with an error and which asked you something, with the time. A finished agent has its short summary under its name. Click one to open it.

At the top you see who stopped, who may be stuck and what is ready to look at. While the sidebar is hidden, you also see how many agents wait for your answer. You answer in the [Inbox](#/inbox). If Cadence has an idea what could come next, it stands below that. Nothing starts until you press **Start**.

For today and yesterday, the list also shows what Cadence answered for you and the work it started itself: how many commits it made, and what of it you kept.

If an agent finished while Cadence was closed, it is listed without a time.

Cadence keeps this list for 14 days, up to 1,000 entries, on this computer only. To empty it, press **Clear** at the end of the list, then once more. The agents at the top stay.

## Two ways to run Claude Code

When you pick **Claude Code**, choose **Terminal** or **Cadence chat**:

| | Terminal (default) | Cadence chat |
|---|---|---|
| Looks like | Claude Code as you know it, or a chat (above) | A chat |
| Opens in | A tab in the Cadence window | A tab in the Cadence window, or the panel beside the toolbar |
| Permission requests | Claude Code's own options | **Allow** or **Deny**, and your reason goes back with a Deny |
| Talk and the Director can give it work | Yes | No, it only hears from you |
| Can work in its own copy of a repo | No | Yes, if you tick **Give it its own copy of the project** |

A git worktree is a second copy of your repo on its own branch. Two agents can work at once without changing each other's files.

The [Director](#/director) also starts its agents as Cadence chats. Talk can reach those, and each one gets its own copy unless you turn off **Settings → AI → Give agents their own copy of the project**. If you ask for a copy and Git can't make one, the agent doesn't start and Cadence tells you why.

The copies are in `~/.cadence/worktrees/`, on branches named `cadence/<name>-<id>`. Ending an agent commits what it was working on and removes the copy. The branch stays, so you can review and merge it. If the agent left something there that Git ignores and your project doesn't have, such as results in `data/`, the copy stays and a notification says where it is.

An agent Cadence started for one of its ideas under **For you** keeps its copy until its work is merged into the branch it began from and nobody is in the copy any more. Then Cadence removes the copy by itself. The branch stays, and anything the agent hadn't committed is saved on it first. If the copy has something your project and Git don't have, it stays. To keep a copy in any case, type `git worktree lock` and its path in the project. On Windows, and to free the space sooner, type `git worktree remove` and the path. Git doesn't remove a copy with changes you haven't committed.

To see what an agent changed, hover it in the sidebar, click **⋯**, then **Show what it changed**.

## Names

Each agent is named for its work in 2 to 6 words, like "Landing page download button". Haiku, a small Claude model, writes the name and changes it if the work changes. If Claude Code names its own session, Cadence uses that.

Agents also have a short name, like `claude-2`. Say it in [Talk](#/talk) to pick that agent. To rename a tab, double-click it. The toolbar, the Inbox, notifications and your iPhone use that name too.

## Move a chat from another app

On a Mac, chats you have open in other apps are in the sidebar too, each with its app's name. To go on with one in Cadence, point at its row and click **Move**. It closes in the other app and opens in Cadence, with the same conversation, title and project.

A card in the sidebar also says how many of them can come. **Bring them here** moves them all, one after another. **Not now** closes the card. The second time, it stays away.

The chat opens in a new terminal. What you set only in the old window, such as a Python environment, your AWS account or an API key, isn't there. Move works at once and doesn't ask about that. Cadence only says so when you point at **Move**. It asks first only if words you typed there and didn't send could be lost, or if you move a project's chats from several apps, so that you can choose. If you want the question every time, right-click such a row and turn on **Ask before moving**.

To take those settings along, right-click the row and choose **Move with that window's settings…**. Quit Claude in the old window, then paste the line Cadence gives you in that same window. The chat goes on in Cadence with what you set there. Cadence doesn't keep those settings. After a restart of its terminals, the chat doesn't start again by itself. Its terminal shows the line to continue it. If the chat needs those settings, set them there again first. It can't go to the cloud.

You see this choice only where a shell stays open in that window after you quit Claude, and once Cadence's terminals have restarted since the update that brought it.

If Claude runs there through Amazon Bedrock or Google Vertex AI, and that was set only in the old window, the chat stays there, and Cadence tells you why. You can still take it along with that window's settings, as described above.

To move several, point at the project's name and click **Move all**. The button says how many. You can also right-click a row to move all from its app. They move one after another.

You can move the chats of these programs:

- **Claude Code.** Only these chats can take their window's settings along.
- **Codex**, if you started it with `codex --no-daemon`. A Codex started with plain `codex` has no **Move** button yet. If the chat may also be open in the Codex app, quit that app first. If Codex has an update waiting, it asks about that first in the new terminal: press `Esc` to go on with your chat.
- **Gemini**, if it runs in Herdr Desktop. From other terminals it can't move yet. The chat stays if another Gemini in the same folder may have the same conversation open.
- **Grok**, if it runs in Herdr Desktop. From other terminals it can't move yet. The chat stays after `/new`, `/resume` or `/fork`: Cadence can't tell then which conversation is open.
- **Goose**, if it runs in Herdr Desktop and its mode is `auto`. From other terminals it can't move yet. In the other modes Goose asks you before it acts, and might not once it is opened again, so the chat stays. It also stays while the Goose app or another Goose in the same folder is open, or if another Goose chat in the same folder has changed since you started this one.
- **OpenCode**, if it runs in Herdr Desktop. In other terminals Cadence can't tell which conversation is open. Its model and agent, such as Plan, come along. The chat stays if another one has the same title, or while OpenCode also runs outside a terminal, such as its app or a server.
- **Pi**, if it runs in Herdr Desktop. In other terminals Cadence can't tell which conversation is open. The chat also stays while Pi runs outside a terminal, such as in an editor, or if you started Pi with options.

A chat from the **Hermes** app doesn't move. Click **Open** on its row to have it in Cadence as well: it stays open in Hermes, and both show the same conversation. You see such a row only for chats that Hermes's background service runs, and Cadence needs the `hermes` command on your Mac to open them.

A row has no **Move** button when its program can't open the conversation again, or when another program started the chat.

Chats of a second Claude account, in a folder such as `~/.claude-work`, are in the sidebar too, but they can't move yet.

A chat stays where it is while it works or waits for your answer, when it was started with an option that Cadence can't bring along, or when Cadence can't tell which conversation it is. Its **Move** button is dimmed then. Point at it to see why.

Send or clear what you typed in the chat before you move it. If Cadence sees words you haven't sent, it doesn't move the chat and tells you. It can see them for Claude Code in Terminal, iTerm and herdr, for Gemini and Grok in herdr, and for Codex in Herdr Desktop. Everywhere else such words are lost when the chat moves, so it warns you each time, unless you turned off **Ask before moving** before 0.55.0.

The first time you move a chat out of Terminal or iTerm, macOS asks whether Cadence may control that app. Cadence needs this to see whether you typed something you haven't sent. If you chose **Don't Allow**, Cadence can't see such words. You can still move the chat: Cadence then asks first and says that they would be lost. To let it look, turn it on in **System Settings → Privacy & Security → Automation**.

If a chat closes there and doesn't open in Cadence, nothing is lost. Cadence shows you the command that opens it again. It is usually in the new terminal already: press Return to run it.

## Claude Code you started in another app

It shows on the toolbar and in the Inbox, but Cadence can't type into it. To send it work, [move it to Cadence](#/agents-and-clis#move-a-chat-from-another-app).

To skip that step, turn on **Settings → Terminal → Follow agents I start in my own terminal**. Then `claude`, `codex` or `pi` typed in Terminal, iTerm or your editor runs through Cadence, and you can answer it from the Inbox. Closing that tab ends the agent.

The agent keeps the width of its tab while you look at it in Cadence. If you type to it in Cadence, it takes the width of Cadence's window. Type in the tab again and it changes back.

It needs zsh, the Mac's standard shell, and adds one line to `~/.zshrc`. Turning it off takes the line out.

## If you use herdr

New agents start in Cadence's own terminal, also when [herdr](https://herdr.dev) is on your Mac. Agents that already run in herdr go on there and stay in Cadence's list, marked "in herdr". In Cadence and on your iPhone you can see them, and you answer them in herdr. To answer one in Cadence, [move it](#/agents-and-clis#move-a-chat-from-another-app). While they run in herdr this way, they can't [continue in the cloud](#/cloud).

To run all your agents in herdr and answer them from Cadence, turn off **Settings → Terminal → Use Cadence's own terminal for agents** and reopen Cadence. To change back, pick **Cadence terminal** under **Open agents in**: Cadence turns the switch on and reopens.

## Agents in Herdr Desktop

On a Mac, agents you start in the Herdr Desktop app show up in Cadence too, with nothing to turn on. Each one has a dot on the toolbar and a row in the Cadence window's sidebar, in the project it works on, with its title and its state.

Click one and Herdr comes to the front with that agent's pane selected. If Cadence can't tell for certain which pane it is, it says so. You answer the agent in Herdr: Cadence only shows it, until you [move it](#/agents-and-clis#move-a-chat-from-another-app).

If you turned on **Follow agents I start in my own terminal**, `claude`, `codex` and `pi` typed in Herdr Desktop run through Cadence, as in any other terminal, and you can answer them from the Inbox.

## Sign in to Claude

If you can run `claude` in a terminal, you're set. Cadence uses the same sign-in.

To use something else, open **Settings → AI → Advanced → Claude Code sign-in**, pick one, and click **Save and test**:

- **The Claude sign-in on this computer** (recommended): Pro, Max, Team or Enterprise.
- **A long-lived sign-in token**: made with `claude setup-token`.
- **An Anthropic API key**: billed per use.
- **A gateway token**: for a company gateway in front of Claude, such as LiteLLM.
- **A script that prints a key**: for keys that change.
- **Amazon Bedrock**, **Google Vertex AI** or **Microsoft Foundry**.

If it says an old Anthropic key is overriding your sign-in, remove `ANTHROPIC_API_KEY` from your shell and test again.

If Cadence can't find `claude`, type its path in **Claude Code location**, in the same Advanced section.
