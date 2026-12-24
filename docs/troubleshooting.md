# Troubleshooting

Find what you see below and follow the steps. Try **Settings → General** first: if something is missing, Cadence lists it there with a button to fix it.

## The key does nothing

1. Hold the key for longer than a quick tap. Cadence ignores anything under 200 ms.
2. Open **Settings → General → Permissions** and allow **Input Monitoring**.
3. If Cadence offers **Restart now**, press it.
4. Quit remote-control and screen-sharing apps. Some of them take over the keyboard.

## I speak and no text appears

1. Look for **Voice typing needs its speech model** in Cadence. If it's there, download the model.
2. Open **Settings → Dictation → Microphone**. Under it, Cadence says which mic it's listening with. Pick the right one.
3. If you wear AirPods or another Bluetooth headset, turn on **Prefer the built-in mic over headsets**.
4. Open **Log** in the main window and look for an error.

If the toolbar says something, this is what it means:

| The toolbar says | What to do |
| --- | --- |
| **No mic audio** | Nothing came from the microphone. Allow Cadence in **System Settings → Privacy & Security → Microphone**, and check that the right mic is picked. |
| **Mic is silent** | The mic is muted or its volume is at zero. Raise it in **System Settings → Sound → Input**. |
| **Didn't hear you** | The mic works, but Cadence heard no words. Speak a little louder or closer to it. |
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

If your agents run in herdr, herdr has to be running. Click **+** in the Inbox panel and press **Start herdr**.

## Talk says it couldn't choose an agent

Your request wasn't sent. Talk uses Claude Code to pick the agent, or Codex if Claude isn't available.

1. Run `claude` in a terminal and check that you're signed in and not out of usage.
2. Try again. Or name the agent, like "claude-2, run the tests", and it goes straight there.

## Talk gives work to the wrong agent

- Say the agent's name: "tell backend to add pagination".
- If two agents are on the same thing, close the one you don't need.

## An agent is stuck waiting

1. Open the [Inbox](#/inbox) and answer its question.
2. If it asks about every step, change **Ask** at the top of the panel to **Edits**. It can then change files without asking, and still asks before it runs commands.
3. To stop it, open its thread and press **Stop**.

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

## A plugin doesn't load, or Cadence looks wrong

1. Where the plugin's page would be, Cadence says that it didn't load. Click **Try again** or **Close it**.
2. Press `⌃⌥⌘P` (Control, Option, Command, P) to turn every plugin off. If that fixes it, a plugin was the cause. Press it again to bring them back as they were.
3. Press `⇧⌘P`, choose **Plugins…** and turn off the one you suspect. **Remove…** takes away a plugin you installed.

If Cadence's window doesn't come up twice in a row, Cadence starts with every plugin off and tells you.

## See the logs

**Log** in the main window shows recent activity. For the full log, quit Cadence and start it from a terminal:

```sh
/Applications/Cadence.app/Contents/MacOS/Cadence
```

Crashes are saved in `~/Library/Logs/Cadence/panics.log`.

> Logs can contain words you dictated. Read them before you send them to anyone.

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
