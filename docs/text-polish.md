# Text Polish

Say "um so I think we should uh ship it friday" and Cadence types "I think we should ship it Friday." You choose how much it changes.

## Pick a writing style

Open **Settings → Dictation → Writing style**.

| Style | What it does | Where it runs |
|---|---|---|
| **Exactly as I said it** | Types every word as you said it. | On your Mac |
| **Cleaned up** (the default) | Removes filler like "um" and adds punctuation and capitals. | On your Mac |
| **Rewritten to fit the app** | Fixes grammar and run-on sentences. Set a style per app (below) to make it casual in Slack and formal in Mail. | With the AI you connect |

## Cleaned up

This needs a one-time download of about 1.1 GB. Press **Download** under the styles. Until then, your words are typed as you said them.

The model is Qwen 2.5 1.5B. It works while you're still talking, so it adds little time.

## Rewritten to fit the app

1. Open **Settings → AI** and connect one of these: Claude Code, Codex, an Anthropic, OpenAI, Gemini or xAI key, or an Ollama model.
2. Go back to **Settings → Dictation** and choose **Rewritten to fit the app**.

Cadence sends that AI the text of what you said. It also sends up to 3,000 characters from before your cursor, or from the terminal you're in, so your words fit. It never sends audio, or what's in a password field. With an Ollama model on your own Mac, nothing leaves it as long as that model answers in time. See [Privacy](#/privacy).

If that AI fails, Cadence tries another one you've connected, then cleans up the text on your Mac.

## A different style in some apps

Open **Settings → Dictation → App-specific styles**, add an app and choose its style. Slack (casual), Mail (formal) and VS Code (technical) are one click if you have them.

| Style | Use it for |
|---|---|
| **Cleaned up** | Everyday typing |
| **Casual** | Chat |
| **Formal** | Email and documents |
| **Technical** | Editors. Keeps jargon and code terms. |
| **A prompt for AI**, **A coding prompt**, **A research prompt** | Turning a spoken request into a clear prompt |
| **Exactly as I said it** | Anywhere you want your own words, like a terminal |
| **Same as everywhere** | Pausing the app's own style |

Which AI applies the style depends on your main one:

- **Rewritten to fit the app**: the AI you connected.
- **Cleaned up**: the small model on your Mac.
- **Exactly as I said it**: none. App styles are off.

## Write your own style

1. Open **Settings → Dictation → Advanced → Custom writing styles** and press **Add a style**.
2. Give it a name and write what you want, like "Use short sentences and keep my wording."
3. Choose it for any app under **App-specific styles**.
