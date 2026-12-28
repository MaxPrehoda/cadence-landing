# Director

Ask the Director what your agents are doing, or have it manage them. The Director is a Claude session that sees all of your agents, on your own Claude Code sign-in.

## Ask it something

- **Out loud**: tap Option twice and ask "what is everyone working on?" [Talk](#/talk) sends questions about your agents to the Director, and the answer opens in a panel.
- **By typing**: click **Director** in the sidebar of the Cadence window, or in the [Inbox](#/inbox)'s list of agents.

The Director starts the first time you need it and remembers the conversation. What you decided, who has which work and what the Director promised you are kept as notes, also across days.

To see the notes, press the line above the Director's conversation, then **What the Director remembers** at the end of the list. The newest note comes first. You can delete any of them there, or say "forget that". A deleted note is gone for good. What was said in the chat stays there.

Try these:

- "Is anything stuck?"
- "What did we ship today?"
- "What did the UI agent decide about the sidebar?"
- "Who changed the billing page?"
- "What did I ask for this morning that isn't done?"
- "Start three agents on the checkout, one per browser, and tell me when they are done."
- "Tell the backend agent to add pagination."

## The Director's chat

The chat in the Cadence window opens with your agents: first the ones that need you, then the ones that are working, finished or quiet. Once you talk, one line above the conversation keeps the count. Click the line to see everyone.

- **Answer an agent** with the buttons under its question.
- **Stop an agent** that is working, or click its name to open it.
- **Type @** to pick an agent by name.

Each agent the Director wrote to or started gets a card under the reply, with what the agent is doing now. A team shows its progress in one row.

If a computer, another app or Cadence's own terminals don't answer, the chat says so. Their agents are listed under **Not answering**. In a team's row, an agent that Cadence hasn't heard from for a minute is marked **not heard from**.

### Put it where you want it

The buttons at the top right of the chat move it:

- **Beside the terminals** or **Below the terminals.** Drag the edge between them to change the size.
- **Float over the terminals.** Move it by its header, and drag its lower right corner to change the size. **Dock** puts it back. `⌥⌘F` does both while you type in the chat.
- **Full width** gives the chat all the room beside the sidebar.

Cadence remembers where you put it.

### Begin a new conversation

Press **New conversation** at the top of the Director's chat, then **Begin**. The Director keeps its notes and its teams. If it's still working or has asked you something, finish that first.

Your earlier conversations are kept on this Mac, and the Director can still look things up in them. To read one yourself, press `⇧⌘P` and type a word from it. **Back to now** takes you back to the chat.

To delete one, open it and press **Delete**. It's then gone from Cadence for good. The Director's notes stay. If Claude Code has a copy, it stays until Claude Code clears it.

## What it can do

| It can | Asks you first |
|---|---|
| List every agent, what it's on and since when | No |
| Read an agent's conversation on this Mac | No |
| Search chats, terminals, the Feed and Cadence Drive | No |
| Say how a project stands: branch, uncommitted work, open pull requests | No |
| Send an agent a message | Only if the agent is working and you didn't ask for the message, or if it tells the agent to push, delete, deploy or publish and you didn't say so |
| Start an agent, or a team of up to six | Only if a brief says to push, delete, deploy or publish and you didn't say so |
| Tell you when an agent or a team is through, stuck or asking | No |
| Pass your answer on to an agent that asks something | No. It never answers yes on its own |
| Stop what an agent is doing | No, but only when you say so. The agent stays |
| End agents | Yes, one card names all of them |
| Bring back an agent that ended, with its conversation | No |

The Director can also read files and run commands that only look, like `ls`, `git status` and `git log`. Any other command asks you in the Inbox.

The Director asks whatever you set the button at the top of the [Inbox](#/inbox) to. **Edits** and **Full access** are for your other agents.

Open pull requests are listed when GitHub's `gh` program is installed and signed in.

## Which agents it can reach

| Agent | What the Director can do |
|---|---|
| In Cadence on this Mac | Read it, message it, stop it, end it |
| Your own chat | The same, but it changes nothing there unless you name the chat |
| In another app on this Mac | See its state and last words. Its conversation too, if you let Cadence read chats of other apps |
| On another computer you've linked | See its state, last words and screen, and message it, unless you set that computer to read only |

## When Cadence isn't sure who you mean

If two agents fit your request equally well, Cadence doesn't guess. The Director asks you, with one numbered option per agent. Pick one and it passes your request on. It doesn't do the work itself.
