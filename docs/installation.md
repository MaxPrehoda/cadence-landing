# Installation

Download Cadence, drag it to Applications and open it. Setup downloads a speech model once, about 630 MB.

## What you need

- macOS 13 (Ventura) or later.
- A Mac with Apple Silicon (M1 or newer). There is no Intel version. On a PC, get [Cadence for Windows 11](/windows).
- About 1 GB of free space for the app and its speech model. The **Cleaned up** writing style downloads another 1.1 GB.

To run agents you also need [Claude Code](https://docs.claude.com/en/docs/claude-code), installed and signed in. Setup can do both. Cadence uses that sign-in, so you don't need an API key. Any other agent, such as Codex or Gemini, must be installed and signed in too.

Dictation works without any agents.

## Download

1. [Download Cadence](/download), or get `Cadence_<version>_aarch64.dmg` from [GitHub Releases](https://github.com/MaxPrehoda/cadence-landing/releases).
2. Open the file and drag **Cadence** into **Applications**.
3. Open **Cadence**. macOS asks whether to open an app from the internet. Click **Open**.

Cadence is signed and notarized by Apple. If macOS says it's from an unidentified developer or can't be opened, you have version 0.4.0 or older. [Get the latest one](https://github.com/MaxPrehoda/cadence-landing/releases/latest).

## Install with Homebrew

```bash
brew install --cask maxprehoda/tap/cadence
```

Cadence updates itself, so you don't need `brew upgrade`.

## Set it up

Setup opens the first time you start Cadence. It asks what you want to use Cadence for, then shows the steps you need.

| Step | What you do |
|---|---|
| **What do you want to use Cadence for?** | Pick any: type with your voice, run coding agents, answer from your iPhone, use more than one computer. |
| **Connect AI** | Use the Claude already on your Mac, sign in, or install it. Codex and API keys (Anthropic, OpenAI, Gemini, xAI) work too. |
| **Let Cadence work in your apps** | Allow the permissions below. |
| **Pick your key, then try it** | Keep the right Option key, or press any key or combination you'd rather use. |
| **How should your words come out?** | Exactly as you said them, cleaned up, or rewritten to fit the app. |
| **Your agents** | See which agents are on this Mac, sign in to them, and start one. |
| **Want Cadence Pro?** | Try Pro free for 14 days with no card, or click **Not now**. |
| **Your iPhone**, **Your other computers** | Pair them. Your iPhone needs Plus or Pro. Other computers need Pro. |

To go through it again, open **Settings → General** and click **Set up again**.

## Permissions

| Permission | Why Cadence needs it |
|---|---|
| **Microphone** | To hear you when you talk. |
| **Accessibility** | To type your words into other apps. |
| **Input Monitoring** | To notice your key in any app. |

If you only run agents and don't dictate, setup asks for Input Monitoring alone.

If you skipped one, Cadence shows a **Finish setting up** card. Click **Allow** on it. Or turn it on in **System Settings → Privacy & Security** and reopen Cadence.

macOS may ask for two more, the first time they're needed:

- **Screen Recording**, when Cadence takes a screenshot to go with a request.
- **Automation**, when Cadence opens or closes windows in Terminal for you.

## If a permission is on but doesn't work

macOS can hold on to an entry from an older Cadence. It happens most when you update from 0.4 or earlier.

1. Open **Settings → General → Advanced** and click **Reset and relaunch**.
2. Allow each permission again when macOS asks.

To do the same from Terminal, quit Cadence, run this, and open Cadence again:

```sh
tccutil reset All com.cadence.app
```

## Update

Cadence looks for a new version when it opens and every hour. When one is ready, the toolbar and the Inbox say so. Click **Install and relaunch**, or **Restart to update** if it has already downloaded.

Agents in terminals keep running while Cadence restarts. If a Cadence chat or a group chat is in the middle of an answer, Cadence asks first: **Update when they finish** waits, and **Update now** cuts the answer off. It never restarts while you dictate.

- To check now, open **Settings → General** and click **Check now**.
- To stop checking, turn off **Check for updates automatically** in the same place.
- On 0.5.4 or older, download the new version and drag it into Applications yourself.

## Plans and your license key

Cadence is free, with no account. Plus is $5 a month and Pro is $20 a month. [See what's in each plan](/pricing).

- **Buy a plan** in **Settings → Pro & usage**, and it turns on by itself. If you bought it on the website, paste your license key there.
- **Move to another Mac.** Press **Remove from this Mac** on the old one, then paste the key on the new one.
- **Switch or cancel** with **Manage billing** in the same place. Your plan stays on until the end of the time you paid for. Removing the key from a Mac doesn't cancel it.
- **Lost your key?** [Get it back here](/pricing#lost-key).

Refunds are covered in the [terms](/terms).

## Uninstall

1. End your agents. They keep running after Cadence quits.
2. In **Settings → Terminal**, turn off **Follow agents I start in my own terminal** and **Start the terminal when I log in** if they're on.
3. Quit Cadence, then run:

```sh
rm -rf /Applications/Cadence.app
rm -rf ~/Library/Application\ Support/com.cadence.app
```

The second line deletes your settings, downloaded models, saved recordings and agent details.

Two folders are left. Look inside before you delete them:

- `~/.cadence/worktrees/` holds the separate copies of your repos that some agents worked in. Check for work you still want.
- `~/Library/Application Support/Cadence/` holds saved terminal sessions and backups from cloud runs.

Next: [Quickstart](#/quickstart).
