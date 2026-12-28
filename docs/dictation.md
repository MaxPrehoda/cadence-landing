# Dictation

Hold Option in any app and speak. Your words appear at the cursor. Your Mac turns the speech into text, so the audio never leaves it.

## Two ways to dictate

- **Hold.** Hold Option, speak, let go. On new installs it's the right Option key. [Change it](#/hotkeys) to any key you like.
- **Hands off.** Click the **mic** on the [toolbar](#/toolbar) to start. Click it again to stop, or tap your dictation key.

Words appear while you talk. When you stop, Cadence swaps in the tidied version. To see only the final text, turn off **Type as you speak** in **Settings → Dictation**. If you dictate over selected text that has pictures, links or mixed formatting, your words appear only when you stop, so that text is still whole if you cancel.

To speak a reply to an agent, press `V` in the [Inbox](#/inbox) or click the mic in the agent's chat.

## Pick how your words come out

Choose one in **Settings → Dictation → Writing style**: exactly as you said it, cleaned up, or rewritten to fit the app. See [Text Polish](#/text-polish).

## Teach it names

Add people, products and tools in **Settings → Dictation → Words Cadence should know**. Cadence then spells them your way. Each can have up to three words and 40 letters. It already knows your agents' names.

## Fix a word it always gets wrong

1. Open **Settings → Dictation → Fixes for misheard words**.
2. Type what Cadence hears, then what it should write.
3. Press **Add**.

If you fix the same word by hand three times, Cadence offers to add the fix. Press **Add** or **Dismiss**. If you miss the question, it comes back after three more.

## Choose a microphone

Open **Settings → Dictation → Microphone**. **Automatic** uses the Mac's default and switches when you plug something in.

**Prefer the built-in mic over headsets** is on by default. AirPods and other Bluetooth headsets drop to call quality while their mic is on. That makes dictation less accurate and muffles your music. The setting applies when the microphone is Automatic.

## Speech models

English works out of the box. If your computer is set to one of the 24 other languages Parakeet v3 knows, such as German, Spanish or French, Cadence downloads that model when you first set it up. The first screen says so. To change it later, open **Settings → Dictation → Advanced → Speech model**.

| Model | Size | Good for |
|---|---|---|
| **Parakeet v2 (English, recommended)** | 630 MB | The default. The fastest and most accurate in our tests. |
| **Parakeet v3 (25 languages)** | 640 MB | English and 24 other European languages. |
| Tiny, Base, Small, Medium (English) | 75 to 539 MB | Smaller downloads. Less accurate. |
| **Large v3 Turbo (Q5)** | 574 MB | Download it and keep Parakeet in use. It double-checks the names you added. |
| Large v3 Turbo | 1.6 GB | The full-size version of the one above. |

Press **Download**, then **Use**. Models come from Hugging Face and are stored in `~/Library/Application Support/com.cadence.app/models/`.

To free up space, press **Remove** beside a model, then once more. The model in use can't be removed. If you use Parakeet and a **Large v3 Turbo** says **Double-checks the names you added**, keep it: without it, Cadence no longer checks those names.

## How fast and accurate it is

On our own test recordings:

- 1.88% of words were wrong on clear, read-aloud speech.
- Text landed within about 330 ms of letting go, 95% of the time.
- Silence, typing, fans and music produced no made-up words.

## Good to know

- Commas, full stops and question marks come by themselves, from how you speak. Say "new line" or "comma" and Cadence writes those words. For a new line, let go of the key, press `Return` (in a chat `⇧Return`), and speak on.
- Dictation works without the internet once its models are downloaded. Rewriting to fit the app and agents need it.
- Cadence keeps the last moment before you press the key, less than a second, and listens for up to 600 ms after you let go. Your first and last words aren't cut off.
- It pastes your words with `⌘V`, then puts your old clipboard back.
- It needs the **Accessibility** permission to type. Without it, your words stay on the clipboard and you paste them yourself.
- In a password field, nothing appears until you stop.
- If a field takes only part of your words, or the terminal you dictated into closes, Cadence tells you. All your words are on the clipboard then, and in **Feed**, under **Dictation**.

## Find something you dictated

Open **Feed** in the Cadence window, then **Dictation**. It keeps your last 50 dictations, by day, with the time and the app each one went to. They're stored on your Mac. Point at one to copy it or to type it again at the cursor. With more than five, you can search them at the top.

Messages to your agents that weren't sent stand below, under **Unsent messages**. Press that line to open them, then **Restore** to put one back in the box.

To delete the list, press **Delete dictation history** at the end, then once more. This doesn't delete saved recordings. For those, see below.

## Save recordings

Turn on **Settings → Dictation → Advanced → Save recordings** to keep the audio and text of your last 300 dictations. It's off by default. The files stay on your Mac, in `~/Library/Application Support/com.cadence.app/recordings/`.

What you say on the **See every agent** screen is kept too, with what your agents write and run meanwhile and what Cadence asks an AI there. That stays for 7 days or until it fills 500 MB, in `talk-recordings` next to it. Cadence never uploads any of these files. What it asks an AI does go to the company behind that AI, whether you save recordings or not. See [Privacy](#/privacy).

Turning the setting off keeps nothing new, but doesn't delete what is there. The row says how many recordings there are and how big they are: press **Delete** twice to delete them all.
