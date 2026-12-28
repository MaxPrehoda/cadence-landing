# Cadence Drive

Save a file in `~/Cadence Drive` and it shows up on all your computers and your iPhone. Your agents read and write there too, and you see who changed what.

It comes with [Cadence Pro](/pricing).

## Turn it on

1. Open **Settings → iPhone & computers**.
2. Next to **Cadence Drive**, press **Turn on**. The folder appears in your home folder.
3. Do the same on your other computers. If they're on your Pro plan, they join the same folder. There's nothing to pair.
4. On your iPhone, open the **Drive** tab in the Cadence app (private beta).

Use it like any other folder. Finder, your editor and your terminal all open it.

## See who wrote what

- **In the toolbar**, each agent that's writing to the folder gets a ring in its color.
- **In the Drive tab** of the panel beside the toolbar, you see the files being written now, with the text as it arrives.
- **In a file**, a colored edge shows who wrote each part: an agent or you.

## When two agents edit the same file

Cadence combines edits to different lines. CSV and TSV files are combined row by row. Lines that two computers add to the end of the same log, text file or note all stay.

If two agents changed the same lines, you get a card in the [Inbox](#/inbox) and on your iPhone. Keep Claude's combined version, keep one agent's version, or keep both as separate files. You have two seconds to undo. Both agents get the result. If the file has changed too much since the card came, your answer changes nothing, and the card comes back with the file as it is now. If you rename the file while the card waits, the card goes with it. In a very long file, or one that differs in very many places, the card shows the first lines that differ, and there is no combined version by Claude: **Combine them** then puts both versions one after the other. Until you choose, an agent that reads the file with `drive_read` is told that there are two versions, and which one it has.

If a program here writes an older copy of a file, lines that came from another computer in the last two minutes would be missing from it. Drive puts them back and says so at the top of its window. In notes and tables it leaves the file as it is when something else was written at the same place, for example when you ticked off a task that had just come. If you did want the lines gone, delete them again, and they stay gone.

## Get an old version back

- Cadence keeps up to 200 versions of every file. When an agent changes one all day, these are the newest hundred, and older ones spread over the last 30 days. Open a file, drag along the history bar and press **Restore this version**. A file you rename or move keeps its versions.
- Deleted files stay in the **Trash** for 30 days, whichever computer deleted them. This includes files an agent deletes in a terminal. Press **Put back** to restore one, or **Put back all** to restore everything that was deleted in one go.

## What happens to deleted files

Thirty days after you delete a file, its contents and all its older versions are erased from Cadence's servers for good. Of a file you still have, every version in its history stays. A version that drops out of the history is erased from the servers too, usually within a day.

To free the space sooner, open the **Trash** in the **Drive** tab and press **Make room…**. Cadence says how much deleted files take up and asks before it erases them. What's in this computer's Trash can still be put back. Older versions, and files kept only on the servers, can't.

A computer that was off the whole time loses nothing. When it's back, files you deleted go to its own Trash, and a file you changed there in the meantime stays.

If many files vanish from the folder at once, or you put an older copy of it back from a backup, Drive deletes nothing on your other computers at first. It asks in the **Drive** tab and in the Inbox: **Put them back** or **Delete everywhere**.

## Large files that keep changing

A log or a database that an agent writes to all the time would be sent again and again. If such a file is large, Drive sends it less often the longer that goes on, up to an hour apart. The **Drive** tab says when its newest version goes. A small file that changes every few seconds is sent up to a minute apart. Your other files sync right away as always.

## Find and manage files

The **Drive** tab shows your folders as a list or a grid. Drag files in to add them. If a name is taken, both files stay: the new one becomes `notes 2.md`.

Right-click a file for **Show in Finder**, **Copy path**, **Rename**, **Move to…**, **Duplicate**, **Version history**, **Send to an agent…** and **Move to Trash**.

Windows can't have a file name with `:`, `?`, `*`, `"`, `<`, `>` or `|` in it, or one that ends in a dot. Such a file stays on your other computers, and the **Drive** tab says which one it is. Rename it, and it goes to your PC too.

**Move to…** lists your folders, the ones you used last at the top. Type to find one, or type a new name to make a folder. Return moves the file.

Search looks inside every text file on this computer. A file that's still waiting to be downloaded is found by its name. You can also paste a file's whole path, as **Copy path** gives it. Type words, or a regular expression between slashes, like `/TODO|FIXME/`.

## Give a file to an agent

Right-click it and choose **Send to an agent…**. Or tap Option twice and say it:

- "Give the checkout agent the API notes"
- "Put my clipboard in the drive as launch copy"
- "What changed in the drive today?"

Claude Code also gets four tools for the folder: `drive_list`, `drive_read`, `drive_write` and `drive_search`.

## Pick up where another agent stopped

Start Claude Code on another computer, in the same repository and branch, and type "keep going". It already has the notes.

Each time an agent finishes, Cadence updates a note about its work: the goal, what's done, what's waiting on you and what's next. The next agent gets it with your first message. The notes are in `projects/<project>/briefs/`.

## Share skills between agents

A skill is a folder of instructions an agent can follow. Put one in `skills/` and Claude Code, Codex, Gemini, Grok, OpenCode and Pi can use it on every computer. Goose and Aider don't get these skills.

- To share a skill, an agent writes it as `skills/<name>/SKILL.md`.
- If Claude Code or Codex makes a skill in its own folder (`~/.claude/skills` or `~/.codex/skills`), Cadence moves it into the drive after 30 seconds without changes. A link stays in its place. A skill in Gemini's or Pi's own folder stays there.
- A skill that is new or changed on another computer waits here until you say yes in **Settings → iPhone & computers**.
- Skills you already have move in when you turn Drive on. If a computer already has a skill with the same name, that computer keeps its own.

## Turn parts of it off

**Settings → iPhone & computers → Cadence Drive** has three switches: **Show Drive in the toolbar**, **Save handoff notes** and **Share skills with every agent**. They're all on to start with. **Turn off on this Mac** stops syncing here and leaves your files.

If your Pro plan ends, syncing pauses. Your files are still in the folder.

## Use a different license key

Drive goes with the license key. When you paste a different one on this computer, Drive stops syncing and asks: **Add the files in your Drive folder to this license's drive?**

- **Add them**: every computer on that key gets your files, and this one gets theirs. The computers on the old key keep what they have.
- **Keep Drive off**: choose this if the key is someone else's. Your files stay in `~/Cadence Drive` on this computer. Cadence asks again if you turn Drive on.

It doesn't ask when you buy Cadence after your free trial. Your files just come along. If you paste someone else's key while your trial still runs, it doesn't ask either: press **Turn off on this Mac** first.

Drive also keeps what it remembered of the drive you used before, such as earlier texts of your files. After 30 days it deletes that from this computer for good. Your files aren't touched. The text of a file that is no longer in the folder stays, and so does a version Drive was still asking you about.

## On your iPhone

Read any file and settle cards about clashing edits. In any app's share sheet, **Save to Cadence Drive** adds a photo, screenshot or PDF, with a note to an agent if you like. See [iPhone](#/iphone).

## What's encrypted

- Your device encrypts each file's contents and name with AES-256-GCM before it uploads anything.
- Cadence's relay (the server that stores the files for your other devices) never gets the key. It can't read the contents or the names.
- The key comes from a secret that Cadence's license server makes, keeps and gives to your computers. That's why there's nothing to pair.

## Limits

- Pro includes 50 GB of storage, 5 GB during the free trial. Older versions, the Trash and agents in the cloud count too.
- A file can be up to 512 MB.
- Drive leaves 1 GB free on your disk. Files that don't fit are listed and arrive once you've made room.
- A document that's open in Word, Excel, PowerPoint or LibreOffice gets its newer version when you close it. The copies Word keeps beside it while it's open don't sync. Agents on this computer are told to wait with their changes until you close it.
- A Mac can't keep two files in one folder if only the capitals in their names differ. Drive asks you to rename one.
- If your Drive folder is in iCloud and iCloud puts files away to save space, Drive leaves them as they are and says so. It goes on with them once iCloud has brought them back.
- Windows doesn't allow some names, such as one with a colon. Drive lists those files there, and they sync everywhere else.
- Files over 100 MB are listed on your other computers and download when you open them.
- One Cadence at a time syncs the folder on a computer. If you open a second copy of the app, Drive says so there and waits until you quit one of the two.
- An empty folder syncs once there's a file in it.
- A link to a file or folder somewhere else doesn't sync, and neither does what's behind it. Put the file or folder itself in the drive. If a file is only a link, saving it from your iPhone, restoring an old version or an agent's Drive tool changes nothing, and Drive says so.
- A database that a program has open, such as one of SQLite's, is several files that change together. Use it on one computer at a time, and close the program there before you open it on another.
- Permissions you give Claude Code in a project with "don't ask again" stay on the computer where you gave them. A `.claude/settings.local.json` that Drive already has goes on syncing.
- What a tool can make again stays on its own computer: `node_modules`, and build folders such as a Rust project's `target`. So does a project's `.git` folder. Commits travel through Git, as always. If an earlier version of Cadence already synced such a build folder, update all your computers, then delete the folder once. The next build makes it again, and it stays there.
