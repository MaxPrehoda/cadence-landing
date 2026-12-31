# Privacy

Audio from your Mac's microphone never leaves your Mac. Your agents send your work to the AI tools you already use. Messages you send to AI models through Cadence Pro go through our server. Here's what Cadence keeps and sends.

You don't make a Cadence account. Plus and Pro use a license key.

## What stays on your Mac

- **Audio from your Mac's microphone.** Models on your Mac (Silero VAD, and Parakeet or Whisper) turn it into text.
- **What your agents did**, as the **Today** page in Feed lists it: each agent's name, folder and computer, the time and the short summary or the error, for 14 days and up to 1,000 entries. The questions they asked you aren't written down there, only that they asked.
- **Cleaned-up dictation.** The **Cleaned up** style runs on your Mac. **Rewritten to fit the app** usually doesn't (see below).
- **Built-in voice commands**, and the ones you make.
- **Your last 50 dictations**, your notes and your settings.
- **Saved recordings**, if you turn on **Save recordings**: your last 300 dictations, and what you say on the **See every agent** screen, with what your agents write and run meanwhile. See [Dictation](#/dictation).
- **What your terminals showed**, encrypted, so it can come back after a restart.
- **The record of your answers** that Cadence learns from. Parts of it go to Claude when Cadence guesses an answer (see below).
- **Agents' files and changes**, in your own Git repositories and `~/.cadence/worktrees/`.

Cadence's own files are in `~/Library/Application Support/com.cadence.app/`. Your earlier conversations with the Director are there too, until you delete them. The AI keys you add under **Connections** are encrypted there, with a key in your Mac's keychain. A Slack token, or a key you type under **Claude Code sign-in**, is in `settings.json`, a plain file that only your Mac user can read.

With Pro, some things are also copied to your other computers. See **Your computers and Cadence Drive** below.

## When the microphone is on

The mic stays open while Cadence runs, so your first word isn't cut off. Cadence holds the last moment of sound, less than a second, in memory and throws it away unless you press your key or start Talk. Nothing is saved unless **Save recordings** is on. macOS shows its microphone indicator.

If you turn on **Listen for "Hey Cadence"** (off by default), your Mac transcribes everything you say to look for commands.

## What goes to Claude and your other agents

These use the Claude Code login on your Mac, or the sign-in you set under **Claude Code sign-in**. If Claude isn't available, some of them use your Codex login instead.

| When | What is sent |
|---|---|
| **An agent works** | What you send it, and what it reads in your project. Codex, Gemini and other agents send this to their own provider, under your account with them. If you turn on **Let agents ask to see this screen** (off by default), also pictures of your screen, once you approve. |
| **You message the Director** | Your message, what it reads about your agents, and what it finds in your earlier conversations with it. |
| **Cadence names an agent or sums up its work** | That agent's request and latest output. |
| **Cadence guesses your answer** | The agent's question and what it wants to do, your rules, and your past answers to similar questions. |
| **Cadence learns your rules** | Your corrections in Claude Code's memory notes, your `~/.claude/CLAUDE.md`, and what you type along with an answer, with the question. If you import a teammate's rules, that file. |
| **Cadence checks work it started for you** | The task, your rules, and the commits and changes the agent made. |
| **You ask about a task Cadence suggests** | Your question, and what the suggestion is based on. |
| **You move windows by voice in words Cadence doesn't know** | Your request and the titles of your open windows. |
| **Cadence Drive saves a note about an agent's work** | That agent's conversation. |
| **You let Claude combine two versions of a file in Cadence Drive** | That file, in both versions. |

### When you use Talk

Claude picks which agent gets your request. To do that, it gets:

- your words as text, never audio, and your last few requests
- each agent's name, summary, folder, last request and latest output, including Claude Code you opened outside Cadence and agents on computers you've linked
- the app and window in front, and a screenshot of the display your pointer is on
- the names of your project folders, including the ones in `~/Developer`
- the names and descriptions of your Claude Code skills
- the names of files in Cadence Drive, if your words point to one

When you take a picture with the camera button, Claude gets that picture and the same list, to find the agent it's about.

### For you

Once a day, Cadence looks for up to three things worth doing next. It sends this to an AI tool you're signed in to, or one you've connected:

- what you asked AI tools for on this Mac in the last two weeks
- those projects' code and GitHub activity
- what your agents are doing on computers you've linked
- answers from apps you've connected to your AI tools (read-only)

It first takes out anything in your requests that looks like a password or key, and it skips files like `.env`.

## What goes to the AI you connect

You connect these in **Settings → AI**: Claude Code, Codex, an Anthropic, OpenAI, Gemini or xAI key, or Ollama.

| Feature | What is sent | When |
|---|---|---|
| **Rewritten dictation** | The text of what you said, and up to 3,000 characters from before your cursor or from the terminal you're in. Never audio, or what's in a password field. | Only if you choose **Rewritten to fit the app** |
| **Smart commands** | What you said, the app and window in front, the text you've selected, and up to 500 characters of your clipboard, but nothing a password manager marked as secret | When you say the wake word and a command that isn't built in. |
| **Spoken summaries** | The agent's message | When updates are read aloud and one is over about 180 words |

If Cadence can't read the text in a terminal, it takes a picture of the terminal and reads it on your Mac. The picture isn't sent or saved.

With an Ollama model on your own Mac, what you give it stays there as long as that model answers in time. If a connection fails, Ollama included, Cadence may send the request to another AI you use. A request with a screenshot goes to Claude or Codex.

## What goes through AI models in Cadence Pro

Cadence Pro includes replies from AI models inside Cadence, without your own account at the company that makes the model. This is so in a group chat, and in a chat with one AI while it runs on Pro. These messages aren't end-to-end encrypted. Cadence's relay reads each one, so that it can pass it on and work out the cost.

| | |
|---|---|
| **What is sent** | Your message, and the chat history, code and tool results that go with it |
| **Who gets it** | The company behind the model you choose, or another company that runs that model. Messages for OpenAI, Anthropic and xAI models can go straight to that company. All others go through Vercel's AI Gateway, which passes them on to the company that runs the model. That company can be in another country. It all goes there under Cadence's account, not yours. Cadence doesn't add your name, email or license key. |
| **Training on what you write** | When at least one company that runs a model promises not to train on your messages, Cadence uses only companies that do. A few models have none. What you write to those may be used for training. |
| **What the relay keeps for each reply** | The model and the company that ran it, when it started and ended, the most it could cost, what it cost, whether you were charged, and reference numbers. One of those is a fingerprint, a code worked out from the request, so that the relay can tell a repeated request from a new one. It doesn't contain the text. |
| **What the relay keeps for your license** | How much AI usage and extra usage you have left, your limits, purchases and refunds, and the name of each iPhone that can use it |
| **What the relay doesn't keep** | The text of your messages and of the replies. The chat is saved on your Mac. |

The relay doesn't delete its records on its own. It also checks which country a request comes from, because some models aren't offered everywhere, and doesn't save that.

A chat with one AI that runs on your own Claude or ChatGPT plan doesn't go through the relay. It goes from your Mac to Anthropic or OpenAI, through Claude Code or Codex. If your plan's limit is reached, the chat can go on with Pro. The whole chat then goes through the relay with your next message. The same goes when you bring Grok into it. Cadence does this only after you have said yes to it once on this Mac.

## Your iPhone

- **On the same Wi-Fi**, your phone and your Mac talk directly. Only phones you've paired can see your agents or answer them. What they send each other is encrypted with AES-256-GCM too, with a key made from your pairing, so nobody else on the network can read it. Only three things are open: that Cadence is running there, its version and your Mac's name.
- **Anywhere else**, messages go through Cadence's relay, a server that passes them along. They're end-to-end encrypted with AES-256-GCM, with a key made from your pairing. The relay can't read them. If you send a message to one of these models from your phone, your Mac then sends that message to the relay again, in a form it can read (see **What goes through AI models in Cadence Pro** above).
- **Notifications** are made on your iPhone, from what your Mac sends it encrypted. Sending them through the relay and Apple isn't switched on yet. Once it is, that also happens when you're on Wi-Fi. The agent's words are encrypted, and the relay and Apple see only "An agent needs you" or "An agent finished".
- **Dictation on your iPhone** may use Apple's speech recognition: always in the keyboard, and in the app if you chose it or your other choice can't be reached. It runs on the phone in most languages. In the others, or if that fails, the audio goes to Apple's servers.
- **The live status on your Lock Screen** is also made on your iPhone for now. Once it goes through the relay and Apple, it can't be encrypted: they see how many agents are working, waiting and done, and the name and status of one agent.

If you dictate on your phone with your Mac's speech model, the audio goes to your Mac the same way. If you turn on **Control this computer from my phone** (off by default), so do pictures of your screen.

## Continue in the cloud

This is off until you turn it on, and it needs Pro. While it's on:

- Your Mac keeps an encrypted copy of each Claude Code agent on Cadence's relay. The copy holds the repository's current commit, your uncommitted changes, the conversation, `~/.claude/CLAUDE.md`, the project's memory folder, a few Claude Code settings, your Git name and email, and your cloud sign-in to Claude. Each agent has its own key, made from your pairing. The relay can't read the copy.
- The copy also holds your iPhones' addresses for notifications. They aren't used yet. Once an agent there can call you, the relay will pass the notification on to Apple. Besides your iPhone's address, both will see only that an agent needs you or has finished, not its name or your words.
- If you choose **Drive folders for cloud agents**, the copy also holds the text files in them, up to 20 MB. Files named like secrets stay on your Mac.
- If you turn on **Start new agents while this Mac is off**, your Mac also keeps encrypted copies of the 5 folders you used last there. Turning it off removes them.
- When you tap **Continue in the cloud** on your phone, or start a new agent there, the relay is given that one agent's key. It passes the key to a private Vercel Sandbox in San Francisco. This is the only time the relay handles a key that opens your encrypted data. The sandbox opens that agent's copy and runs it with Claude Code, on your own Claude plan. It works on the files unencrypted.
- When the agent comes home, Cadence deletes the sandbox and what the cloud saved.

More in [Continue in the cloud](#/cloud).

## Your computers and Cadence Drive

These need Pro. Everything here is encrypted on your computer with AES-256-GCM before it goes through the relay, and the relay can't read it.

- **Linked computers** send each other their agents' names, output and messages.
- **Cadence Drive** stores your files on the relay for your other devices, with their names encrypted too. Thirty days after you delete a file, the relay erases its contents. **Make room…** in Drive's Trash does it right away.
- **Shared settings**, on computers that an earlier version of Cadence put on one shared account, are kept on the relay and copied between them: your writing styles, words, voice commands, terminal look and AI keys.

Your computers usually work out the key for Cadence Drive from your license key, which Cadence's license server has too. Computers on a shared account use a secret that the license server made for them. The relay never gets either. Computers you link by typing a code make their own key instead.

## Your plan

If you have Plus, Pro or the trial, the app checks in with `cadencevoice.ai` regularly. It sends your license key, an ID for this Mac and its name. We keep the email you bought with, your plan, its dates, and Stripe's numbers for you and your subscription. We keep the Mac's ID and name only while licenses are limited to a number of computers. For the trial we keep the Mac's ID, because each Mac gets one trial. Stripe handles the payment.

Each plan has limits, so the relay counts for each license how many requests it sends, how much it stores and how long its cloud agents run. Some requests need no license, for example a style on the iPhone keyboard. Those are counted for each IP address: the relay keeps a code made from the address, not the address, for a day at most.

## Usage counts

The app sends a few anonymous counts to `cadencevoice.ai`, so we can tell whether people use Cadence. They're recorded with Vercel Web Analytics.

| What is counted | How often | What comes with it |
|---|---|---|
| The app was opened | Once a day | Nothing |
| First launch and setup finished | Once | Nothing |
| You dictated | At most once an hour | Nothing |
| You used Talk | At most once an hour per result | The result, such as `sent` or `started` |
| You answered an Inbox card | At most once an hour per type | The type, such as `plan` |
| Agents are running | Once a day | A range, such as `2-3` |

Each count also has the app version. Cadence never sends what you say, type or dictate, file or folder names, agent names, or questions and answers. It doesn't send an ID for your install. To count people, Vercel scrambles your IP address and browser name into a code that changes every day. It doesn't store your IP.

Nothing is sent until you've seen the notice about it, at the end of setup. Turn it off in **Settings → General → Send anonymous usage counts**.

## Other connections

| Connects to | When |
|---|---|
| **Hugging Face** | You download a speech or cleanup model |
| **GitHub** | Cadence checks for updates, when it opens and every hour. Turn off **Check for updates automatically** to stop it. Also when you open or install plugins. |
| **Slack** | You connect Slack |
| **Ollama** | You set up local models |
| **Chrome on your own Mac** | You open Chrome for Cadence |
| **Servers you add over SSH** | All the time, while they're added |

Plugins made by other people can run commands on your Mac, and we don't check them. You see what a plugin can run before you install it.

**Open a report**, in **Settings → About**, opens a GitHub issue that anyone can read. It's filled in with your version, system and what setup found. You see it before you post it.

## Permissions

| Permission | Why Cadence asks |
|---|---|
| **Microphone** | To hear you dictate and talk to agents |
| **Accessibility** | To type into other apps and move windows |
| **Input Monitoring** | To notice your key in any app |
| **Screen Recording** | For screenshots in Talk, pictures you attach, and showing your screen on your phone |
| **Automation** | To control your terminal app, and Mail or Messages for smart commands |

Turn any of them off in **System Settings → Privacy & Security**. The features that need it stop. The rest keep working.

## Questions

Email <privacy@cadencevoice.ai>.
