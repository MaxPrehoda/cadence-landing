# Troubleshooting

Find what you see below and follow the steps. Try **Settings → General** first: if something is missing, Cadence lists it there with a button to fix it.

## Cadence shows a message

| Cadence says | What to do |
| --- | --- |
| **Couldn't … Try again.** | Press the button once more. If it fails again, press **Open the Log** in **Settings → About**: the newest lines say why. |
| **Check your internet connection and try again.** | Cadence couldn't reach the internet. Check your Wi-Fi, a VPN or a firewall. |
| **… disk is full.** | Free some space, then do it again. Drive continues by itself. |
| **No AI is connected.** | Open **Settings → AI** and connect one. The Claude or Codex already on your Mac works. |
| **Claude isn't signed in** | Run `claude` in a terminal and sign in. For Codex, run `codex`. |
| **Claude is at its usage limit** | Wait until the limit resets, or use another agent. **Usage** shows when that is. |
| **That agent isn't running any more** | Its message wasn't sent. Start the agent again, then send it. |
| **… it may need an update** | The agent didn't start, because its program is too old for what Cadence asked of it. Update the program, for example with `claude update`, then start the agent again. |
| **It may not have arrived.** | Look at the agent before you send the message again, so it doesn't get it twice. |
| **The terminal didn't answer.** | Try again. If it keeps happening, press **Restart the terminal** in **Settings → Terminal**. Cadence asks before it interrupts an agent. |
| **The folder … isn't there any more, or its disk isn't connected.** | Connect the disk, or put the folder back where it was. Then try again. |
| **This terminal's folder is in the Trash now** | The agent wasn't started again, because its work would go with the Trash. Put the folder back where it was, then start the agent there. |
| **This is a copy of a project that isn't at … any more.** | The project has a new name or place, and an agent has its own copy of it. Put the project back there, and the agent's changes show again. Nothing is lost. |
| **What you did in … in the cloud didn't fit with what changed on this computer since.** | Nothing is lost: the agent's work is on the branch that Cadence names. To bring it in, ask the agent to merge that branch. More about [work from the cloud](#/cloud). |
| **Some work didn't come back from the cloud** | The last thing the agent did there couldn't be saved. It goes on here from just before that, so ask it for that step again if you still need it. |
| **Cadence couldn't save your waiting messages** | They are kept only until Cadence quits. Do what the message says, or wait until the agents have them, before you quit. |
| **This isn't the Drive folder Cadence knows.** | Something else took the place of `~/Cadence Drive`. Put yours back, and Drive continues by itself. |
| **… shows a different key than before.** | If the server was set up again, run `ssh` with its name in a terminal: it says which old key to remove. If it wasn't, ask whoever looks after it before you connect. |
| **This project belongs to another account** | Git doesn't read it until you say you trust it. If you do, run the command Cadence shows, then try again. |
| **The Cadence on that computer is older** | Update Cadence on that computer, then try again. |
| **Your plan is paused** | Cadence couldn't check your license for a while. Connect to the internet, and your plan turns back on by itself. |
| **Some settings couldn't be read** | Those settings are back to normal. Set them again in Settings. |

## The key does nothing

1. Hold the key for longer than a quick tap. Cadence ignores anything under 200 ms.
2. Open **Settings → General → Permissions** and allow **Input Monitoring**.
3. If Cadence offers **Restart now**, press it.
4. Quit remote-control and screen-sharing apps. Some of them take over the keyboard.

## I speak and no text appears

1. Look for **Voice typing needs its speech model** in Cadence. If it's there, download the model.
2. Open **Settings → Dictation → Microphone**. Under it, Cadence says which mic it's listening with. Pick the right one.
3. If you wear AirPods or another Bluetooth headset, turn on **Prefer the built-in mic over headsets**.
4. Press **Open the Log** in **Settings → About** and look for an error.

If the toolbar says something, this is what it means:

| The toolbar says | What to do |
| --- | --- |
| **No microphone** | No microphone is connected. A Mac mini has none, and a MacBook's is off while it's closed. Connect one. |
| **No mic audio** | Nothing came from the microphone. Allow Cadence in **System Settings → Privacy & Security → Microphone**, and check that the right mic is picked. |
| **Mic is silent** | The mic is muted or its volume is at zero. Raise it in **System Settings → Sound → Input**. |
| **Didn't hear you** | The mic works, but Cadence heard no words. Speak a little louder or closer to it. |
| **Dictation started again** | An error stopped dictation for a moment. Check the last words you said, and say again what's missing. |
| **Words on clipboard** | You went to another place before the words were typed. Press `⌘V` where you want them. |
| **Accessibility is off** | See the next section. |

If a download fails, Cadence says why. It needs an internet connection and about 2 GB of free space.

## Cadence says it can't type into other apps

Your words are on the clipboard. Press `⌘V` to paste them. Then:

1. Open **Settings → General → Permissions**.
2. Allow **Accessibility**.

## My words land in the wrong place

1. Click in the text field before you speak. Cadence types wherever your cursor is.
2. If it changes your punctuation in one app, open **Settings → Dictation → App-specific styles**, add that app and choose **Exactly as I said it**.

## I spoke a password, and it isn't in my history

Words you say into a password field are typed exactly as you said them. Cadence doesn't keep them in the history, the log or a saved recording, and no AI sees them. If an app doesn't mark its field as a password field, Cadence can't tell.

## One word is always wrong

Add it to **Settings → Dictation → Words Cadence should know**. If Cadence always hears the same wrong thing, add it under **Fixes for misheard words**.

## macOS shows Cadence as allowed, but it isn't working

This happens when macOS keeps an entry from an older version.

1. Open **Settings → General → Advanced**.
2. Next to **Reset permissions**, press **Reset and relaunch**.
3. Allow the permissions again when macOS asks.

If you can't open Settings, quit Cadence, run this in Terminal, and open Cadence again:

```sh
tccutil reset All com.cadence.app
```

## macOS says Cadence can't be opened

You have version 0.4.0 or older. Download the [latest version](https://github.com/MaxPrehoda/cadence-landing/releases/latest), which is signed and checked by Apple.

## Agents don't start

1. Run `claude` in a terminal. If it isn't found, install Claude Code. If it asks you to sign in, sign in.
2. For another agent (Codex, OpenCode and so on), start it once in a terminal the same way.
3. If Claude Code is somewhere unusual, put its path in **Settings → AI → Advanced → Claude Code location**.
4. Open **Settings → AI → Advanced → Claude Code sign-in** and press **Save and test**.
5. If it says an old Anthropic key in your shell is overriding the sign-in, remove `ANTHROPIC_API_KEY` from your shell's startup file.

If you chose herdr for your agents, herdr has to be running. Click **+** in the Inbox panel and press **Start herdr**.

## Claude Code works in a terminal, but not in a Cadence chat

An agent in a terminal starts in your own shell and has everything your startup file (`~/.zshrc`) sets. A Cadence chat, the Director and Talk start without it. If your network needs a proxy that is only set there, they can't reach Claude.

Put it into Claude Code's own settings, `~/.claude/settings.json`. It then counts everywhere:

```json
{ "env": { "HTTPS_PROXY": "http://proxy.example.com:8080" } }
```

If the file already has something in it, add `env` to what is there. Then send your message again.

## An agent says "Operation not permitted"

macOS asks once before a program may read your Desktop, Documents, Downloads, an external disk or a network drive. If the answer was no, every agent gets this error there. A new agent doesn't start in such a folder: Cadence says that it can't open it.

1. Open **System Settings → Privacy & Security → Files and Folders**.
2. Open **Cadence** in the list and turn the folder on. If Cadence is there twice, do it for both: one is the app, the other its terminals.
3. Tell the agent to try again.

## An agent can't use a connector

Connectors (MCP servers) belong to the agent, not to Cadence. The agent says in its terminal when one needs a sign-in or didn't start.

1. Open the agent's terminal.
2. In Claude Code, type `/mcp`. Pick the connector there to sign in or connect it again.
3. For Codex, run `codex mcp list` in another tab to see the names, then `codex mcp login` with the name.

## Cadence says git doesn't run

An agent can't get its own copy of the project, and you can't see its changes. git comes with Apple's command line tools. A new Mac doesn't have them, and an update of macOS can break them.

1. Run `xcode-select --install` in a terminal and follow the steps on the screen.
2. If Cadence says that you have to accept Xcode's license, open Xcode once and accept it.
3. Try again in Cadence. You don't have to restart it.

## Talk says it couldn't choose an agent

Your request wasn't sent. Talk uses Claude Code to pick the agent, or Codex if Claude isn't available. With an AI key connected, it works without either.

1. Run `claude` in a terminal and check that you're signed in and not out of usage.
2. If you use an AI key, open **Settings → AI** and press **Test** next to it.
3. Try again. Or name the agent, like "claude-2, run the tests", and it goes straight there.

## Talk gives work to the wrong agent

- Say the agent's name: "tell backend to add pagination".
- If two agents are on the same thing, close the one you don't need.

## The terminal has stopped answering

1. Wait a moment. A very busy computer can take a while to answer.
2. If the message stays, press **Restart** next to it. It's also in **Settings → Terminal**.
3. Cadence asks first. Press **Restart now**.

A restart ends everything that runs in Cadence's terminal, not only the tab in front. Agents with a saved session reopen where they left off.

If an agent wasn't started again, its terminal says why and, where it can, what to type to go on. Its conversation isn't lost. For Claude Code, you can always type `claude --resume` in its folder and choose it. For Codex, type `codex resume`. For Pi, type `pi --resume`.

## An agent is stuck waiting

1. Open the [Inbox](#/inbox) and answer its question.
2. If it asks about every step, change **Ask** at the top of the panel to **Edits**. It can then change files without asking, and still asks before it runs commands.
3. To stop it, open its chat and press **Stop**.

## My iPhone can't reach my Mac

1. Wake the Mac and open Cadence.
2. With Plus, put the phone on the same Wi-Fi. Reaching your Mac from anywhere else needs Pro.
3. On the Mac, open **Settings → iPhone & computers → Advanced** and check that **Let phones connect on Wi-Fi** is on.
4. If pairing fails, press **New code** and scan again. A code lasts 10 minutes and works once.

## Screenshots don't work

1. Open **System Settings → Privacy & Security → Screen Recording** and turn on Cadence.
2. Quit Cadence and open it again.

## Putting a set away doesn't close its windows

macOS asked whether Cadence may control your terminal app, and the answer was no.

1. Open **System Settings → Privacy & Security → Automation**.
2. Under **Cadence**, turn on your terminal app.

## The toolbar is gone

- Look for a small black notch on the edge of your screen. The toolbar folds up after 15 seconds with nothing to show. Point at it to open it.
- Turn on **Settings → General → Show the toolbar**.
- If you chose **Hide for a while**, it comes back by itself.
- If you unplugged a display, it's on another one.

## Cadence stops answering, and its icon isn't in the menu bar

Version 0.42.1 had this fault. We withdrew it, and 0.42.2 repairs it.

1. Press `⌥⌘Esc`, choose **Cadence** and click **Force Quit**. Agents in terminals keep running.
2. Open Cadence again and install the update it offers. You can also [download the newest version](/download) and put it in your Applications folder in place of the old one.

## A plugin doesn't load, or Cadence looks wrong

1. Where the plugin's page would be, Cadence says that it didn't load. Click **Try again** or **Close it**.
2. Press `⌃⌥⌘P` (Control, Option, Command, P) to turn every plugin off. If that fixes it, a plugin was the cause. Press it again to bring them back as they were.
3. Press `⇧⌘P`, choose **Plugins…** and turn off the one you suspect. **Remove…** takes away a plugin you installed. More about [plugins](#/plugins).

If Cadence's window doesn't come up twice in a row, Cadence starts with every plugin off and tells you.

## See the logs

**Open the Log** in **Settings → About** shows recent activity. For the full log, quit Cadence and start it from a terminal:

```sh
/Applications/Cadence.app/Contents/MacOS/Cadence
```

Two files are written without you doing anything. They are in `~/Library/Logs/Cadence`:

- `panics.log`: crashes.
- `cadence.log`: when something went wrong and where in Cadence's code, how much processor time and memory Cadence used, and whether a notification was shown. None of your words, file names or folders are in it, so it's the one to send to support first.

> Since 0.41.0, the full log says how many words you dictated, not which ones. It can still name files and folders. Read it before you send it to anyone.

## Start over with default settings

1. Quit Cadence.
2. Run this in Terminal:

```sh
cd ~/Library/Application\ Support/com.cadence.app && rm settings.json settings.vault
```

3. Open Cadence. Setup starts again.

This also deletes your notes, your dictation history and any AI keys you added. If you use the iPhone app, pair your phone again. Downloaded models stay.

## Still stuck

Email <support@cadencevoice.ai>. Open **Settings → About**, press **Copy details** and paste them into the email. They list your version, macOS and what setup found, and nothing you said.

You can also press **Open a report** there. It opens a GitHub issue that anyone can read.
