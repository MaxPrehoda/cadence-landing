# Sets

Put a group of agents away when you're not watching them. They keep working. On the toolbar, one number stands for the whole group instead of a dot for each agent.

## Put agents away

1. Rest the pointer on the dots in the [toolbar](#/toolbar) for about half a second. A list opens.
2. Click **Put away**.

Every agent on the toolbar that isn't in a set yet becomes one set, named after the folder they share, or "Set 1" if they don't share one. Any open sets are put away too.

If your agents open in Terminal, iTerm or another terminal app, their windows close. If a window has other tabs in it, only the agents' tabs close. Nothing stops running: each agent keeps its conversation and everything on its screen. In the Cadence window, their tabs stay where they are.

To put away one open set, right-click one of its agents in the list and choose **Put away** with the set's name.

## The number on the toolbar

It's how many agents are in the set. The color works like the dots:

| Color | Meaning |
|---|---|
| Amber | At least one needs you |
| Blue | At least one is working |
| Green | All of them are done |

Their questions still show up in the [Inbox](#/inbox), so you can answer without opening the set.

## Open a set

Click its number. Windows that were closed come back where they were, at the same size, with the same tabs.

New agents you start while a set is open join it. **New** in the toolbar's list starts them in that set's folder.

## Rename a set

Open the list, right-click the set and choose **Rename**. Type a name, then press `Return` to save or `Esc` to cancel.

## End an agent

Open the list, right-click the agent, choose **End**, then click again to confirm. It stops, and its window closes. If it's in a set that's put away, open the set first, or end it from the [Inbox](#/inbox).

## Good to know

- The first time, macOS may ask to let Cadence control Terminal. Cadence needs that to close windows and put them back.
- Sets are saved in `~/Library/Application Support/com.cadence.app/sets.json`.
