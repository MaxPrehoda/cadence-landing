# Inbox

Your agents' questions all show up in one list. Answer one with a single key and the agent carries on.

Click **Inbox** at the top of the [toolbar](#/toolbar) to open it. In the Cadence window, agents waiting for you are also listed under **Needs you** in the sidebar. Press `⌘J` to go to the next one. An Inbox icon with a number beside an agent or project is finished work waiting for you. Click it to open the Inbox there.

## What shows up

| Card | What you see | How you answer |
|---|---|---|
| **Question** | The agent's question and its numbered options. One may be marked **(Recommended)**. | Pick an option, or type your own answer. |
| **Plan** | The first lines of a plan. Press `P` to read all of it. | **Approve the plan** or **Keep planning**. |
| **Permission** | What the agent wants to run, such as a shell command. | **Allow** or **Deny**. |
| **Finished** | The agent's last message, with a one-line recap if it's long. | Reply, or clear it. |
| **Stopped** | Why the agent couldn't go on, such as a usage limit or an ended sign-in. | Fix the cause and reply, or clear it. |
| **Drive conflict** | Two versions of a [Drive](#/drive) file that changed the same lines. | Keep the combined version, either one, or both. |

Agents in a terminal word their own options, so a permission card can say something like **Yes, proceed** instead of **Allow**.

## Keys

| Key | What it does |
|---|---|
| `1` to `9` | Pick that option or suggested reply |
| `Return` | Take the answer Cadence picked, or send what you typed |
| `J` / `K` | Next / previous card |
| `E` | Skip a question, or clear a finished card |
| `Space` | Type a reply |
| `V` | Speak a reply. Press again to stop |
| `S` | Select part of the screen to send with your reply |
| `P` | Show or hide the whole plan |
| `N` | On a finished card, start the next step Cadence suggests |
| `B` | On a finished card from another terminal, move that agent into Cadence |
| `↑` | Open the agent |
| `Esc` | Take back an answer in its first two seconds. Otherwise close the panel |
| `⌘N` | Start a new agent |

## Take an answer back

After you answer, the card says **esc to undo** for two seconds. Press `Esc` and nothing is sent.

If you close the panel or move to another card before then, the answer goes right away.

## Let Cadence guess

Cadence learns how you answer. Once it's right often enough about a kind of question, it marks its pick on the card. If you agree, press `Return`.

On [Plus or Pro](/pricing) you can let it answer those for you. At first it counts down before it does, and `Esc` stops it.

A question you've begun to answer is yours. Once you type or pick something, here, in the Cadence window or on your iPhone, Cadence gives no answer of its own. Empty the field, and it may answer again.

## Type your own answer

- **On a question**, your words are the answer.
- **When an agent asks several things at once**, its questions come one after another. Where it allows more than one answer, tick all that fit.
- **On a plan**, start with "yes", "approve" or "go" to approve it. Anything else keeps the agent planning, with your words as feedback.
- **On a permission request**, start with "yes", "allow", "approve" or "ok" to allow it. Anything else says no and gives the agent your words, like "no, use yarn instead". A plain "ja", "oui" or "sí" is a yes too, and so is the one word for it in Portuguese, Italian, Russian, Japanese, Chinese and Korean.

## Answer from a notification

On a Mac, point at Cadence's notification to answer without opening Cadence:

- **Approve** and **Deny** answer a request, such as a short command. You see them only when the notification shows everything you would allow. For an edit, look at the change in Cadence first.
- **Reply** answers a question in your own words. On an agent that has finished, it sends the next message.
- **Show** goes to the agent.

If your Mac is locked, it asks for your password first. If the agent has moved on in the meantime, nothing is answered and Cadence tells you. A reply you typed is then kept in Cadence, under **History**.

If a notification has none of these buttons, macOS may still have to allow them. Open **Settings → General**. If there is a note below **Notifications**, click **Allow** or **Open System Settings** there.

## Finished work

The recap is 25 words or fewer, written by Haiku, a small Claude model. Suggested replies appear when the agent asked you something or reported a failure.

A finished card goes away once you move past it or close the panel.

Work that Cadence started for you stays under **Finished work** in **Your judgment**, the button at the top of the Inbox. **Open review** shows what changed, and **Discuss with an agent** starts an agent that has read it. If the task **Ended without a commit**, the review lists the changed files that are still in its folder.

## Claude Code in another app

The Inbox also shows Claude Code you opened yourself in Terminal or another app. Press `Return` to go there and answer. When it's finished, **Move to Cadence** reopens the same conversation in Cadence. From then on you can answer it from the Inbox.

## The agents list

Every agent is listed below the cards. Click one to open it.

- The mic opens it and starts listening.
- **×** ends it. Click twice.
- A blue **queued** label counts messages you sent while it was busy. They go when its turn ends, even if Cadence restarts first.

## The buttons at the top

- **Moon**: step away, and Cadence works through a list of tasks while you're out. Needs Plus or Pro.
- **Scales**: see and edit what Cadence has learned about how you decide. **One question at a time** is here too.
- **Ask / Edits / Full access**: sets how much your Cadence chat agents do without asking. Click to change it.
  - **Ask**: they ask before they change anything or run a command.
  - **Edits**: they edit, move and delete files in the project, and ask before other commands.
  - **Full access**: they never ask. Use with care.
- **Speaker**: turns spoken updates on or off.
- **Phone**: pairs your [iPhone](#/iphone).
- **+**: starts a new agent.

Reading and searching (Read, Glob, Grep, WebFetch, WebSearch) never asks by default. To change that, turn off **Allow reading and searching without asking** in **Settings → AI**.
