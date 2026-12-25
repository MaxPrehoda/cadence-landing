# Plugins

A plugin changes how Cadence looks or adds something to it, like a panel beside your terminals, an item on the toolbar or other colors. Say what you want and an agent makes it for you, or install one that somebody shared.

Everything here starts in Cadence's window. Press `⇧⌘P` and choose **Plugins…**.

## Make one

1. Press `⇧⌘P` and choose **Change how Cadence looks or works…**.
2. An agent opens in a new tab and asks what you want. Say it in your own words, for example "show today's git branches in the sidebar".
3. Watch it appear. Cadence shows each change as soon as the agent saves it, so there is nothing to restart.

You need Claude Code, Codex, OpenCode or Pi for this. The agent writes ordinary files in `~/.cadence/plugins`, so you can also change them yourself. Cadence itself stays as it is.

## Install one that somebody shared

1. In **Plugins…**, open **Find more**.
2. Search, or paste the address of a plugin on GitHub. Pick one to see what it adds and what it can do.
3. If you trust it, click **Install**.

Nobody has checked these plugins. What a plugin runs can do anything you can do on your computer, and its pages can read your agents' names, questions and work, type into your terminals and use the internet. **See its code** opens it on GitHub.

When a newer version is there, **Update…** shows up beside the plugin. You see again what it can do before you update. If you changed the plugin's files, the update replaces your changes, and Cadence tells you first.

## Turn one off, or remove it

In **Plugins…**, use the switch beside a plugin to turn it off. What it changed goes back to how it was.

**Remove…** takes away a plugin you installed. What it saved stays, in case you install it again. One you made yourself goes when you delete its folder: **Show files** opens it.

To turn all of them off at once, press `⌃⌥⌘P` (Control, Option, Command, P). Press it again to bring them back. This also works when a plugin covers the window. If something looks wrong, see [Troubleshooting](#/troubleshooting).

## Share yours

A shared plugin is a public repository on GitHub. Give the repository the topic `cadence-plugin`, and everyone can find it under **Find more**.

The agent that made it can do this for you. Ask it to look through the files for names, passwords and anything else of yours first, because everyone can read them.

## Good to know

- Plugins stay on this computer. To have one on your other computer, share it or copy its folder.
- To write one without an agent, run `cadence term plugin guide` in one of Cadence's terminals. It prints the whole guide.
