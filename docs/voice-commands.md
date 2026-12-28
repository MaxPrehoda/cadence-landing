# Voice commands

Hold Option and say "computer, open Safari". Cadence opens it instead of typing it. These commands control your Mac and its apps.

To give your agents work, use [Talk](#/talk) instead.

## Say a command

Hold your key, say **computer**, then the command. Without that word, Cadence types what you say.

Change the word in **Settings → Voice commands → Wake word**. Filler is fine: "computer, could you please open up Safari" works too.

## What you can say

The list is also in **Settings → Voice commands → Built-in commands**. Your Mac understands these by itself, with no AI.

**Apps and search**

| Say | What happens |
|---|---|
| "open Safari" | Opens the app, or brings it forward. "launch" and "start" work too. |
| "switch to Slack" | Brings the app forward |
| "open Chrome and Notion" | Opens several apps |
| "open work apps" | Opens a group you made (see below) |
| "search for rust async patterns" | Searches Google. "google" and "look up" work too. |

**Tabs**

| Say | What happens |
|---|---|
| "new tab" | `⌘T` |
| "close tab" | `⌘W` |
| "close window" | `⇧⌘W` |

**Arranging windows**

| Say | What happens |
|---|---|
| "Chrome on the left, Slack on the right" | Puts them side by side. Thirds, quarters and corners work too. |
| "tile my terminals on my larger monitor" | Makes an even grid |
| "move this to my other monitor" | Moves the window |
| "make this a bit bigger" | Resizes it |
| "minimize everything except Chrome" | Clears the rest |
| "save this layout as coding" | Saves it. "open my coding layout" brings it back. |
| "undo that" | Steps back, up to 20 changes |
| "split view" | VS Code on the left, your browser on the right. On Windows, say "VS Code on the left and Chrome on the right". |

If Cadence doesn't understand a request about windows, it asks Claude Haiku through your Claude Code login. Claude sees the titles of your open windows.

**VS Code** (when it's in front)

| Say | What happens |
|---|---|
| "open terminal" | Shows or hides the built-in terminal |
| "search for file parser" | Finds a file by name |
| "command palette" | `⇧⌘P` |
| "toggle sidebar" | `⌘B` |
| "go to line 42" | Jumps to the line |
| "close all editors" | Closes every tab |
| "split editor" | Splits the editor |
| "zen mode" | Turns Zen mode on or off |
| "focus explorer" | `⇧⌘E` |

**Notes and the rest**

| Say | What happens |
|---|---|
| "take a note, call Dana about the budget" | Saves a note. A sticky note confirms it. |
| "make a todo to clean my room" | Saves a to-do |
| "hide the toolbar" / "show the toolbar" | Hides or shows it |
| "stop speaking" / "be quiet" | Stops Cadence talking |

Notes and to-dos are under **Feed** in the Cadence window, then **Notes**.

## Make your own

All three are in **Settings → Voice commands**.

- **Your commands**: type what you'll say, then choose **Open an app**, **Press keys** (like `Cmd+Shift+4`) or **Type text**.
- **App nicknames**: say "browser" and open Arc. This also fixes app names Cadence mishears.
- **App groups**: name a group and list its apps. Then "computer, open work apps" opens them all.

## Ask for anything else

Say something that isn't on the list, and an AI works out the steps and does them. These are called **Smart commands**.

- "computer, make this more formal" (rewrites the text you selected)
- "computer, translate this to French"
- "computer, read my last three emails"

Cadence shows you a card and waits for your yes before it runs a shell command, sends a message or an email, clicks in the browser, or opens a link or a file. The card shows exactly what will happen. Looking something up, typing at your cursor, opening an app, and saving a draft or an Obsidian note happen right away.

They use the AI you connected in **Settings → AI**, like Claude Code, Codex or an API key. To turn them off, go to **Settings → Voice commands → Smart commands**.

Each time, the AI gets the words you said, the app and window in front, the text you've selected and up to 500 characters of your clipboard. It never gets audio, or anything a password manager marked as secret.

| What it can use | How to set it up |
|---|---|
| Your Mac: apps, files, links, shortcuts, the clipboard, shell commands | Nothing to set up |
| Mail and Messages: read, send, draft and reply | macOS asks for permission the first time |
| Slack: send and read messages, list channels | **Settings → Voice commands → Slack → Connect Slack**, then follow the three steps |
| Chrome: find and click things, read the page, take screenshots | **Settings → Voice commands → Chrome → Copy the command**. Quit Chrome, then run the command in Terminal. It starts Chrome with `--remote-debugging-port=9222`. |
| Obsidian: create, add to and read notes | Say "computer, set obsidian vault to ~/Documents/Vault" |

## Talk without holding a key

Turn on **Settings → Voice commands → Listen for "Hey Cadence"**. Cadence then listens all the time. Your key still works.

- "Hey Cadence, open Slack" opens Slack.
- "Hey Cadence, see you tomorrow at nine" types "See you tomorrow at nine" where your cursor is.
- Speech without "Hey Cadence" at the start is ignored. After a pause, say it again.
- While your computer is locked, Cadence ignores "Hey Cadence". A dictation you began before goes on.
- While a video plays or people talk near you without a pause, Cadence can miss it. Use your key then.

It's off by default, and we suggest leaving it off:

- The mic stays on, and your Mac turns everything you say into text to look for "Hey Cadence".
- If the mic is missing or gives no sound, for example because your MacBook is closed, a notification says so. Cadence listens again by itself once there is one that works.
- Your words appear when you finish, not as you speak, also when you use your key.
- It uses more battery, and it's less reliable in a noisy room.

Your Mac does the listening. Audio isn't saved unless you turn on **Save recordings**.

## Hear when an agent finishes

Cadence reads your agents' updates aloud. Short messages are read in full. If one is over about 180 words, the AI you connected shortens it first. Without an AI, you only hear that the agent finished, and its question if the message ends with one.

While your screen is locked, Cadence says only which agent finished, needs you or stopped with an error, never what it wrote. Nothing older than ten minutes is read aloud.

Change the voice, the speed and the speaker in **Settings → AI → Spoken replies**. To mute it, click the speaker button at the top of the Inbox panel or say "computer, stop speaking".
