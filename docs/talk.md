# Talk

Tap Option twice in any app and say the task. Cadence gives it to the agent already on that work, or starts a new one.

## Give out a task

1. Tap Option twice. A black pill appears near the middle of your screen and shows your words as you speak.
2. Say what you need.
3. Tap Option once, or press `Return`, to send.

The pill names the agent that got it, and you're back in the app you were in.

| To | Do this |
|---|---|
| Send as soon as you let go | Keep holding the second tap while you speak, then let go |
| Type instead | Start typing. The mic stops and what it heard is thrown away |
| Cancel | Press `Esc`. Nothing is sent |
| Use the mouse | Hold **Talk** on the [toolbar](#/toolbar) while you speak, or click it to start and again to send |

The second tap must come within 350 milliseconds of the first. On new installs it's the right Option key. If you picked a different key in setup, tap that one.

To always type, open **Settings → General** and set **Talk opens ready to** to **Type**. Then press `Return` to send. A single tap of Option won't.

## Where your task goes

An AI reads your request and picks one. It's Haiku, a small Claude model, unless you chose another:

| It decides to | When | What happens |
|---|---|---|
| **Send** | An agent is already on that feature, page, file, bug or branch. | That agent gets it. Follow-ups like "also make it blue" go where your last request went. |
| **Start** | It's new work. | A new agent starts in the right folder. It's Claude Code unless you name another, like "start a Codex agent in the api folder". |
| **Ask the Director** | You asked about your agents, like "is anything stuck?" | The [Director](#/director) answers in a panel. |
| **Check with you** | Two agents fit equally well, or the folder isn't clear. | The Director asks you which one. |

It turns your words into a clear instruction and keeps every detail. If you said "this" or "that", it looks at your screen to see what you meant.

> If an agent's tab in the Cadence window is in front when you tap, your words go straight to that agent.

## Pick the agent yourself

Say its name and it gets your exact words: "claude-2, run the tests" or "tell backend to add pagination".

For a [Cadence chat](#/agents-and-clis) agent, these work too:

- "approve", "deny", or "deny backend, use yarn instead"
- "status" or "status backend"
- "stop backend", which ends that agent

A spoken "approve" or "deny" counts at once. With spoken replies on, Cadence says back which request it was for. If several agents are waiting, it asks you which one you mean.

## Use one of your skills

Ask for a Claude Code skill in plain words ("grill me on this plan") or by name ("use the grilling skill"). Cadence runs it on the agent that gets the task.

## What Claude sees

To choose an agent, Claude gets:

- each agent's name, recap, status, folder, last request and latest output, including Claude Code you opened in other terminals and agents on computers you've linked
- your last few requests and where they went
- the app and window in front of you
- a screenshot of the display your pointer is on
- the folders where people usually keep projects, such as `~/Developer`, `~/Projects`, `~/code` and `~/GitHub`, and the folders your agents work in

The agent only gets the screenshot when it needs to see your screen, like for a visual bug. Anything you select with the camera button always goes along.

An agent on your [server](#/computers) gets its own copy of the picture. An agent on another Mac or PC can't get pictures yet, so describe what you see.

This runs on your own Claude Code login, with no API key. If Claude is out of usage and you're signed in to Codex, Codex does it instead.

To have another AI choose, open **Settings → AI** and set **Commands and request routing** to it. If you have neither Claude Code nor Codex, the AI key you connected is used by itself. These AIs get your words and the list, but no picture of your whole screen. See [Privacy](#/privacy).

## Claude Code open in another app

Cadence can see Claude Code you started in Terminal, iTerm or another app, but it can't type into it. If that's the right agent, the pill offers **Move to Cadence and send**.

Press `Return` and the same conversation reopens in Cadence, with the same model and permission settings, and gets your request. The old one closes. Press `Esc` to leave it alone.

## If nothing is sent

- **It's waiting for your answer**: your words could be taken as the answer, like saying yes to a permission request. Answer it in the [Inbox](#/inbox) first, then send again.
- **The agent has a menu, its shell mode, its detailed transcript or a sub-agent open**: your words could pick something in that list. Go back to the conversation in its terminal, then send again.
- **The agent was started for one task**: an agent started with `claude -p` or `opencode run` reads no messages. Start it without the task to talk to it.
- **Didn't catch that**: Cadence heard no words. Tap twice and try again.
- **Couldn't choose an agent**: Cadence couldn't get an answer from an AI. The pill says why. Say the agent's name with your request and it goes straight there.

## Talk or dictation

Tap Option twice and your words go to your agents. Hold it and they're typed where your cursor is, which is [dictation](#/dictation).
