# Continue in the cloud

Close your laptop and Claude Code can keep going. Tap once on your phone, and the agent carries on in the cloud until your Mac is back.

You need a Mac, [Cadence Pro](/pricing), a [paired iPhone](#/iphone) and a Claude Pro or Max plan. Cadence for Windows can't send agents there yet. The cloud uses your own Claude plan.

## Turn it on

1. On your Mac, open **Settings → iPhone & computers** and turn on **Continue in the cloud**. It shows up once you have Pro and a paired phone, and it's off until you turn it on.
2. Press **Sign in**. Approve Claude Code on claude.com and paste the code it gives you.

If Claude stops accepting that sign-in, the agent's chat says so. Press **Sign out** in the same place and sign in again. Then bring the agent back to your Mac. From there it can go to the cloud again.

An agent that is in the cloud when you sign out keeps using that sign-in until it comes home. If you don't want that, bring it back first.

## Use it

1. When your Mac goes to sleep or loses its connection, your phone says so.
2. Open the agent on your phone, tap the place it runs, above the message box, and choose **Continue in the cloud**. The page says first what goes along and what stays on your Mac.
3. The agent picks up the same conversation, with your files as they were. It now says **Cloud**. Message it and answer it as usual.
4. When your Mac wakes, the agent comes home with its changed files, its commits and the rest of the conversation. Anything you send on the way waits and runs on your Mac.

If the agent made more than 100 MB of new files, the largest stay in the cloud and are deleted there. Folders such as `node_modules` are left out first. The chat names what stayed. Whatever the agent committed always comes home.

If the agent made other branches, they come home too. What it put aside with `git stash` comes as a branch called `stash`.

You can also send an agent there while your Mac is awake, with **Send to the cloud**. Then it stays until you bring it back, or for 7 quiet days. Messages it hasn't read yet go with it.

## Let an agent go by itself

You can choose agents that go to the cloud without a tap when your Mac falls asleep:

1. Right-click the agent in the sidebar of the Cadence window.
2. Turn on **Finish in the cloud if this Mac sleeps**.

If the agent is working when your Mac falls asleep, or when you close the lid, it stops for a moment and finishes in the cloud. It comes home with its work once you use your Mac again, or once your Mac has been awake for 30 seconds. An agent that isn't working, or that waits for your answer, stays where it is. An agent doesn't go a second time within an hour unless you used your Mac in between.

If it asks you something there, your iPhone gets a notification. Tap it to open the agent's chat and answer. After an hour without an answer, the agent stops.

Your Mac stays awake for up to 26 seconds to send them. One that doesn't make it in time is paused, and goes on when your Mac wakes. That can happen with an agent that has just started, because its first copy takes longer.

A message you had begun in the agent's terminal stands there again when the agent comes home. If it can't be put back, a notification tells you what it said.

## Start a new agent while your Mac is off

Turn on **Settings → iPhone & computers → Start new agents while this Mac is off**. Your Mac then keeps encrypted copies of the 5 folders you used last, and your phone can start Claude Code in any of them. Turning it off removes the copies.

## Give it folders from Cadence Drive

With [Cadence Drive](#/drive) on, choose folders in **Settings → iPhone & computers → Drive folders for cloud agents**. An agent in the cloud can then read and edit them. None are chosen to begin with.

Only text files go along, the newest first, up to 20 MB. Files named like secrets stay on your Mac. The agent's edits are merged when it comes home. If you both changed the same line, you keep both versions.

## What can go to the cloud

| | What can go |
|---|---|
| **Agents** | Claude Code only. Others stay on your Mac. So does a Claude Code with its own settings folder (`CLAUDE_CONFIG_DIR`), for example for a second account. |
| **Projects** | Git repositories. An agent takes its own plus others it worked in, up to four in all. |
| **Size** | Up to 300 MB for a repository, 100 MB of uncommitted changes in each, and 400 MB in total |
| **Age** | Agents active in the last three days |
| **At once** | Up to five agents |

If an agent can't go, the app tells you why. One at work in a `/loop` that chooses its own times stays on your Mac, because the loop would end. Agents in the cloud share their storage with [Cadence Drive](#/drive). When it's full, make room in Drive's **Trash** and send the agent again.

## Notifications while it's there

Your iPhone tells you when an agent in the cloud has waited 20 seconds for your answer, and when it's finished. You don't get one while you have its chat open. One agent sends at most 12 an hour and 60 a day.

An agent takes your notification settings and the list of your iPhones along when it leaves. So if you change something while it's away, it goes by the old settings until it's home again:

- If you turn notifications off or choose **Only questions**, you still hear from that agent as before.
- An iPhone you pair in the meantime hears nothing from it.
- When you remove an iPhone, your other iPhones hear nothing from it either. Open the chat to look.

Neither Apple nor Cadence's server can read what the notification says about your agent. Besides your iPhone's address, they only see that an agent needs you or has finished.

## What it can't do there

It can read, edit, run commands and commit. But:

- It can't push, pull or open pull requests. Its commits reach your Mac when it comes home.
- It can't reach your other folders (except the Drive folders you chose), local databases, MCP servers, or passwords and keys stored on your Mac.
- It runs on Linux. It can install most tools itself, but Xcode, the iPhone simulator and other Mac programs don't run there.
- It doesn't have files that Git ignores. That often includes `.env`. What an agent saves where Git ignores it, such as results in a `data/` folder, still comes home. What comes, and what doesn't, is under **Results that Git ignores** below.
- It doesn't have files named like secrets, such as `.env`, `id_rsa` or `credentials.json`, even if they are committed. They stay on your Mac. Your phone lists them before you send the agent.
- It doesn't have what is in files kept with Git LFS, only the short text that stands for each.
- It doesn't have what is in Git submodules. Their folders are empty there. What an agent writes into one comes home packed, not in its place.
- Skills, commands and subagents from your own `~/.claude` folder stay on your Mac. Those in the project go along.
- Its notifications have no answer buttons. Tap one to open the chat, and answer there. A question waits for an hour.
- After 15 minutes with nothing to do it pauses. Your next message wakes it up.

It keeps the model you picked with `/model`, or on your iPhone while it's there, and it asks before it acts as much as it did on your Mac. Your phone shows **Allow** and **Deny**. An agent in plan mode plans there too, and shows you the plan before it starts. What `.claude/settings.local.json` in your project forbids is forbidden there as well. A question waits an hour for you. After that the agent says what it wanted to do and stops, and you can answer in your next message.

## Results that Git ignores

What an agent saves in a folder that Git ignores comes home with it, or a little later if it's large. What can be built or installed again, such as `node_modules`, doesn't.

- **Nothing of yours is overwritten.** If a file of that name is here already, the cloud's goes into a backup folder of Cadence, and Cadence tells you where.
- **Some files come packed.** That is so for files outside your project, and for those whose names begin with a dot, such as `.env`. They go into that backup folder too, and so do files that are named like secrets.
- **Up to 1 GB comes by itself.** If there's more, Cadence asks you first.
- **Work the cloud saves late doesn't disturb the agent on your Mac.** If the cloud saves more after the agent is back, those changes go into the backup folder, and Cadence tells you where. Only new results in ignored folders go into your project, and never over a file that's there.
- **What hasn't come stays in the cloud for 14 days.** A notification tells you. Under **Still in the cloud** in **Settings → iPhone & computers** you bring it here or delete it. Until then the agent works on your Mac, but it can't go to the cloud again.

This also holds for an agent you sent to the cloud with an older Cadence. Before its computer in the cloud is deleted, Cadence looks through it once. That can take a few minutes, and the agent works on your Mac meanwhile.

## If your Mac changed in the meantime

Cadence combines the cloud's work with yours. Your changes and commits stay, and the agent's are added to them.

Sometimes they don't fit together, for example when you both changed the same lines or you switched to another branch. Then Cadence leaves that repository as it is and puts the agent's work on a branch of its own. The notification names the branch, such as `cadence/from-cloud-1a2b3c4d`. The agent knows about it, too, as soon as you write to it again. To bring the work in, ask the agent to merge the branch.

If the conversation went on at your Mac too, Cadence first saves your Mac's copy of it in `~/Library/Application Support/Cadence/cloud-backups/`.

## What happens to your code

- **While your Mac is on**, it keeps an encrypted copy of each Claude Code agent on Cadence's relay (our server). Your Mac encrypts it with AES-256-GCM, with a different key for each agent. The relay can't read it. The copy holds:
  - the repository's current commit and your uncommitted changes
  - the conversation
  - `~/.claude/CLAUDE.md`, the project's memory folder and a few Claude Code settings
  - your Git name and email, your time zone, and your cloud sign-in to Claude
- **When you tap Continue in the cloud**, your phone gives the relay that one agent's key. The relay passes it to a private machine made for that agent. The machine opens the copy and works on it unencrypted, like Claude Code on your Mac. It never gets the keys to your other agents.
- **The machine** is a Vercel Sandbox in San Francisco. The conversation goes to Anthropic through Claude Code, on your plan.
- **When the agent comes home**, Cadence deletes the machine and everything the cloud saved. If your Mac never takes it back, the machine's disk is deleted after 14 days.
- **The encrypted copy** is deleted by your Mac when the agent ends or has been quiet for three days. If that Mac never comes back, the copy stays, still encrypted. Write to <privacy@cadencevoice.ai> and we delete it.

## Turn it off

Turn off **Settings → iPhone & computers → Continue in the cloud**. Cadence deletes the copies on the relay. If an agent is in the cloud at the time, it comes home first. Your phone still reaches your Mac while it's awake.

If your Pro plan or trial ends, nothing new goes to the cloud. An agent that is there still comes home to your Mac with its work.
