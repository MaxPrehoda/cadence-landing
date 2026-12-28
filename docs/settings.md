# Settings reference

Every setting in Cadence, with its default and what it changes. The sections here match the ones in the app.

Open Cadence and click **Settings** in the sidebar. Press `⌘F` there to search. If the window has no sidebar, **Settings** is at the top.

The rarer settings are under **Advanced**, at the bottom of a section.

## General

| Setting | Default | What it does |
|---|---|---|
| **Talk shortcut** | Right Option, **Hold to talk** | The key you hold to dictate and tap twice to talk to agents. Click **Change** to pick another. **Tap to start and stop** saves you holding it. See [Hotkeys](#/hotkeys). |
| **Talk opens ready to** | **Speak** | **Speak** starts the mic. **Type** puts the cursor in the box. |
| **Screenshots go to** | **Ask** | Where a picture from the camera button goes. **Best match** sends it to the agent it's about. You get a moment to stop it. |
| **See every agent** | On | `⌃⌘↩` puts every agent on one screen. Turn it off if another app uses those keys. See [See every agent](#/overview). |
| **Permissions** | | Shows whether Microphone, Accessibility and Input Monitoring are allowed, with a button for each one that isn't. |
| **What you use Cadence for** | What you picked in setup | Ticks on or off: dictation, agents, iPhone, more than one computer. |
| **Set up again** | | Starts setup from the beginning. |
| **Show the toolbar** | On | The small bar at the edge of your screen. |
| **Notifications** | On | Tells you when an agent finishes or needs you, in a chat or in a terminal. On a Mac, click one to go to its agent. While Cadence is in front, its window tells you instead: a Mac then shows a notification only when somebody sees or controls your screen. |
| **Send anonymous usage counts** | On | Counts which features are used. Never your words, and no ID. See [Privacy](#/privacy). |
| **Check for updates now** | | Looks for a new version. |
| **Check for updates automatically** | On | Checks when Cadence opens. You choose when to install. |
| **Reset permissions** (Advanced) | | Clears Cadence's permissions and reopens it, so macOS asks again. Use it when macOS shows Cadence as allowed but it isn't working. |

## Dictation

| Setting | Default | What it does |
|---|---|---|
| **Microphone** | Automatic | Automatic follows your Mac's choice. If the microphone goes away while you dictate, Cadence changes to another one and the toolbar says that a few words may be missing. |
| **Prefer the built-in mic over headsets** | On | Uses the Mac's mic when a Bluetooth headset is connected. Applies when Microphone is Automatic. |
| **Type as you speak** | On | Words appear while you talk, then get tidied when you stop. |
| **Writing style** | Cleaned up | Exactly as said, cleaned up, or rewritten. See [Text Polish](#/text-polish). |
| **App-specific styles** | None | A different style in some apps. |
| **Words Cadence should know** | None | Names and terms, spelled your way. |
| **Fixes for misheard words** | None | When Cadence hears one thing, it writes another. |
| **Speech model** (Advanced) | Parakeet v2 (English) | What turns your speech into text. See [Dictation](#/dictation). |
| **Custom writing styles** (Advanced) | None | Your own instructions, to use in any app. |
| **Save recordings** (Advanced) | Off | Keeps the audio and text of your last 300 dictations on this Mac. **Delete** removes all that are kept. |

## Voice commands

See [Voice commands](#/voice-commands) for how to use these.

| Setting | Default | What it does |
|---|---|---|
| **Wake word** | `computer` | Say it first to run a command instead of typing. |
| **Listen for "Hey Cadence"** | Off | Keeps the mic on so you can talk without pressing your key. It pauses while your computer is locked. |
| **Smart commands** | On | Handles requests that aren't on the built-in list, with the AI you connected. |
| **Built-in commands** | | The list of what you can say. |
| **Your commands** | None | A phrase that opens an app, presses keys or types text. |
| **App nicknames** | None | Another name for an app. |
| **App groups** | None | One name that opens several apps. |
| **Slack** | Not connected | Sends and reads messages by voice. |
| **Chrome** | Not connected | Reads and clicks in Chrome by voice. |
| **Chrome port** (Advanced) | 9222 | Change it only if you opened Chrome on another one. |
| **Obsidian vault** (Advanced) | None | The folder for "create an Obsidian note called Ideas". "Take a note" saves in Cadence instead. |

## Terminal

| Setting | Default | What it does |
|---|---|---|
| **Use Cadence's own terminal for agents** | On | Agents keep running when you quit Cadence. Turned off, new agents start in herdr, if you have it. A change takes effect the next time Cadence opens. |
| **Open agents in** | Cadence | The app that opens when you click an agent in the toolbar or the Inbox. Pick a terminal, an editor, another app or your own command. **Try it** opens your newest agent there. |
| **Follow agents I start in my own terminal** | Your choice in setup | Agents you start in another terminal show up in Cadence. Adds one line to `~/.zshrc`. Works with zsh. |
| **Show agents I start myself in** | The tab I typed in | Or in Cadence's terminal, where the agent keeps running after you close the tab. |

**Theme**

| Setting | Default | What it does |
|---|---|---|
| **Theme** | Cadence Night | Colors for the terminal and the window around it. |
| **Follow light and dark mode** | Off | One theme by day and another by night. |
| **Your themes** | None | Import one from Ghostty or iTerm, or edit a copy of a built-in one. Up to 200. |

**Text**

| Setting | Default | What it does |
|---|---|---|
| **Font** | Cadence's choice | Any fixed-width font on your Mac. |
| **Text size** | 13 pt | 8 to 32. In a terminal, `⌘+` and `⌘-` change it for now, and `⌘0` goes back. In a chat in the terminal window, the same keys change the text of all chats there, and Cadence keeps that size. |
| **Line spacing** | 1 | 0.8 to 2. |
| **Ligatures** | On | Joins pairs like `=>` into one symbol, in fonts that have them. |
| **Cursor shape** | Block | Block, bar or underline. |
| **Blinking cursor** | On | Off keeps it steady. |
| **Space around the text** | 8 pt | 0 to 40. |

**Typing and scrolling**

| Setting | Default | What it does |
|---|---|---|
| **Scrollback** | 10,000 lines | How far back you can scroll. Up to 200,000. |
| **Left Option works as Meta** | On | Terminal programs get Left Option as the Meta key. Right Option still types symbols. |
| **Copy when you select** | Off | Copies text as soon as you select it. |
| **Undo close time** | 60 seconds | How long a closed terminal keeps running, so you can bring it back. Up to 600. |
| **Bell** | Mark the tab | Or nothing, or a beep. |
| **Notices from programs** | On | Shows what a script or build sends as a notification while you look elsewhere. Agents have notifications of their own. |

**Window**

| Setting | Default | What it does |
|---|---|---|
| **See-through background** | 100% (solid) | Lower shows your desktop behind the terminal. Down to 30%. It stays solid while **Increase Contrast** or **Reduce transparency** is on in macOS. |
| **Blur what's behind** | On | Softens the desktop behind a see-through background. |
| **Sidebar** | Left | Left, right or hidden. |
| **Sidebar width** | 248 pt | 180 to 480. You can also drag its edge. |
| **Group the sidebar by** | Project | Or computer, what agents are doing, or nothing. |
| **Tabs** | Top | Top, bottom or hidden. They show while the sidebar is hidden. |
| **Status bar** | On | The line at the bottom with the folder, computer, version and text size. |
| **Title bars** | On | The thin bar on each terminal with its name and buttons. |
| **Density** | Comfortable | Compact fits more on screen. |

**Shortcuts and commands**

| Setting | Default | What it does |
|---|---|---|
| **Your commands** | None | Adds your own to the command list (`⇧⌘P`). Up to 100. |
| **Keyboard shortcuts** | | Click one, then press the new keys. |

**After a restart** (shown when you use Cadence's own terminal)

| Setting | Default | What it does |
|---|---|---|
| **Restart the terminal** | | Some updates need this once. It asks before it interrupts an agent. |
| **Start the terminal when I log in** | Off | Agents are running before you open Cadence. |
| **Bring agents back after a restart** | On | Claude and Codex reopen the conversation they were in. |
| **Let agents come back with checks off** | Off | Off: an agent that skipped permission checks comes back with them on. |
| **Keep terminal history across restarts** | On | What each terminal showed comes back. Stored encrypted on this Mac. Turn it off, and what was saved is deleted. |

**Keep a copy**

| Setting | Default | What it does |
|---|---|---|
| **Terminal setup file** | | Saves your shortcuts, themes, text, window and commands as one file, or loads them from one. |

## AI

| Setting | Default | What it does |
|---|---|---|
| **Connect AI** / **Your connections** | None | Claude Code, Codex, or an Anthropic, OpenAI, Gemini or xAI key. **Test** checks one. |
| **Other coding tools** | | The other agents on your Mac, like Gemini and OpenCode, with install and sign-in. |
| **Connect an Ollama model** | None | Uses a model on your Mac or on an Ollama server. |

**Cadence features**

Pick which connection each job tries first. **Automatic** uses Cadence's own order. If your pick fails, Cadence may use another one you've connected. **Used today** shows what these jobs have used since midnight. Your agents are counted under **Usage**.

| Setting | Default | What it does |
|---|---|---|
| **Commands and request routing** | Automatic | Understands spoken commands. |
| **Rewriting dictation** | Automatic | Used by the **Rewritten to fit the app** style. |
| **Daily work review** | Automatic | Finds the ideas under **For you**, once a day. This counts toward the AI plan or key it uses. When 90% of your Claude Code or Codex limit is used, it uses the other one or waits until the limit starts again. **Off**: Cadence only looks when you press **Check again**. |
| **Spoken summaries** | Automatic | Shortens long updates before reading them aloud. |

**Agents**

| Setting | Default | What it does |
|---|---|---|
| **What agents may do** | Ask first | **Ask first**: agents ask before they act. **Edit files**: they edit and delete in the project, and ask before other commands. **Full access**: they don't ask. The Inbox panel shows the same switch as **Ask / Edits / Full access**. |
| **Allow reading and searching without asking** | On | Lets agents read files and search, including the web. |
| **Give agents their own copy of the project** | On | An agent you tell Cadence to start works on its own Git branch, in `~/.cadence/worktrees/`. One you start with **+** or in a terminal works in the folder you chose. |

**Spoken replies**

| Setting | Default | What it does |
|---|---|---|
| **Read agents' updates aloud** | On | You hear when an agent finishes or needs you. |
| **Voice and speed** | Samantha, 190 words a minute | Any voice on your Mac. 120 to 300 words a minute. |
| **Play replies on** | Same as your computer | Send them to headphones instead. While those aren't connected, replies play on your computer's own output. |

**Advanced**

| Setting | Default | What it does |
|---|---|---|
| **Claude Code sign-in** | The Claude sign-in on this computer | Or a sign-in token, an API key, a gateway token, a script, Amazon Bedrock, Google Vertex AI or Microsoft Foundry. **Save and test** checks it. |
| **Claude Code location** | Found automatically | The path to `claude`, if Cadence can't find it. |

## iPhone & computers

| Setting | Default | What it does |
|---|---|---|
| **Pair a phone** | | **Show code** gives you a code to scan. See [iPhone](#/iphone). |
| **Paired phones** | | **Remove** signs a phone out at once. |
| **Notifications on my iPhone** | **Everything** | **Only questions** skips finished work. **Off** silences both. Your Inbox stays the same. |
| **Control this computer from my phone** | Off | See and use this Mac's screen from your phone. |
| **Let agents ask to see this screen** | Off | You approve each session and each action. A session ends after 3 minutes idle or 15 minutes in all. While it lasts, the toolbar's panel names the agent and has a **Stop** button. |
| **Continue in the cloud** | Off | Shows up with Pro and a paired phone. See [Continue in the cloud](#/cloud). |
| **Start new agents while this Mac is off** | Off | Shows up with **Continue in the cloud**. Keeps encrypted copies of the 5 folders you used last, so your phone can start Claude Code in one. |
| **Drive folders for cloud agents** | None | Shows up with **Continue in the cloud** and Cadence Drive. An agent in the cloud can read and edit the folders you pick. |
| **Other computers** | | Show a code here and type it on the other computer. It works once, for 10 minutes. Each then sees the other's agents. Needs Pro. See [Other computers](#/computers). |
| **Cadence Drive** | Off | One folder on all your computers. Needs Pro. See [Cadence Drive](#/drive). |
| **Linux servers** | | Adds a server by its SSH address. Cadence sets it up, and you can start agents on it. See [Other computers](#/computers). |
| **Let phones connect on Wi-Fi** (Advanced) | Off, until you pair a phone | Also shows this Mac's address and port (8756). |

With Cadence Drive on, you also get **Show Drive in the toolbar**, **Save handoff notes** and **Share skills with every agent** (all on), and **Turn off on this Mac**.

## Pro & usage

| Setting | What it does |
|---|---|
| **Plus and Pro** | Buy a plan, paste a license key, or open **Manage billing** to switch, cancel, change your card or get an invoice. **Remove from this Mac** frees the key for another Mac. It doesn't cancel your plan. |
| **Usage** | How much of each agent's limit you've used and when it resets. **See all usage** has charts by day, project and session. |

## About

| Setting | What it does |
|---|---|
| **Version** | The Cadence you have. |
| **Report a problem** | **Copy details** copies your version, system and setup state. **Open a report** fills them into a public GitHub issue. |
| **Guides and links** | These guides, what's new in each release, privacy and the website. |

## In the toolbar's menu

Click **⋯** on the toolbar for **Keep this Mac awake** (off), **Edge of the screen** (right), **Display**, **Hide for a while** (10 min, 1 hour or 8 hours) and **Hide the toolbar**. Two displays of the same model are numbered from left to right.

## The settings file

Cadence stores your settings on this Mac in two files:

```
~/Library/Application Support/com.cadence.app/settings.json
~/Library/Application Support/com.cadence.app/settings.vault
```

`settings.vault` is the full copy, encrypted with a key in your Mac's keychain. `settings.json` is a readable copy without the AI keys you added.

Change settings in the app where you can. To edit `settings.json` by hand, quit Cadence first and keep a backup. Cadence picks up your edits the next time it opens.

> Don't share `settings.json`. It can hold your Slack token, a Claude Code sign-in you entered, your notes and your last 50 dictations.

### Names in settings.json

| Field | Default |
|---|---|
| `hotkey_binding` | Right Option, hold to talk |
| `router_input` | `"speak"` |
| `show_indicator` | `true` |
| `indicator_anchor` | `"right"` |
| `indicator_display` | `""` (picked on first launch) |
| `notification_enabled` | `true` |
| `usage_analytics` | `true` |
| `auto_check_updates` | `true` |
| `input_device` | `null` (Automatic) |
| `avoid_bluetooth_mic` | `true` |
| `stream_dictation` | `true` |
| `text_polish_enabled` | `true` |
| `app_tone_profiles` | `[]` |
| `custom_vocabulary` | `[]` |
| `correction_rules` | `[]` |
| `model_name` | `"parakeet-tdt-0.6b-v2-int8"` |
| `dictation_profiles` | `[]` |
| `save_recordings` | `false` |
| `wake_word` | `"computer"` |
| `wake_word_enabled` | `false` |
| `intent_engine_enabled` | `true` |
| `custom_commands` | `[]` |
| `custom_aliases` | `[]` |
| `app_groups` | `[]` |
| `slack_token` | `null` |
| `cdp_port` | `9222` |
| `obsidian_vault_path` | `null` |
| `terminal_runtime` | `"cadence"` |
| `agents_terminal_app` | `null` |
| `agent_permission_mode` | `"ask"` |
| `agent_auto_allow_reads` | `true` |
| `agents_use_worktree` | `true` |
| `tts_enabled` | `true` |
| `tts_voice` | `"Samantha"` |
| `tts_rate` | `190` |
| `tts_output_device` | `null` |
| `agents_dictation_fallback` | `true` |
| `claude_cli_path` | `null` |
| `remote_screen` | `false` |
| `agent_desktop` | `false` |
| `cloud_continue` | `false` |
| `relay_enabled` | `false` |
| `relay_port` | `8756` |

The terminal's look, shortcuts and commands are in the fields that start with `terminal_`. To move those to another Mac, use **Terminal setup file** instead.

### Other files in the folder

| File | What's in it |
|---|---|
| `models/` | Downloaded models |
| `recordings/` | Saved recordings, if you turned them on |
| `sets.json` | Your [sets](#/sets) |
| `agent-meta.json` | Agent names and summaries |
| `router-memory.json` | Your recent Talk requests |
| `judgment/` | What Cadence has learned about your answers |
