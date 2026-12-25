# Other computers

See and answer the agents on your other Macs, PCs and Linux servers from one window.

## Which plan you need

| What you add | Plan |
|---|---|
| A Linux server you can reach with SSH | Free |
| Another computer that runs Cadence | [Pro](/pricing), on both computers |
| One folder on all of them, [Cadence Drive](#/drive) | [Pro](/pricing) |

## Pair another computer

1. [Install Cadence](#/installation) on the other computer and open it.
2. On this one, open **Settings → iPhone & computers → Other computers** and click **Show a code on this computer**.
3. On the other one, open the same page, type the code and click **Pair**.

The code works once, for 10 minutes. Both computers then show each other's agents in the Inbox, on the toolbar and in the list of agents. You read them and answer them as if they ran here.

Your agents can also send messages to agents on the other computer and start new ones there. If you don't want that, set the computer to **My agents only read**. To stop its agents from acting on this computer, choose **Its agents only read**.

If you picked a terminal app under **Settings → Terminal → Open agents in**, a click on an agent of the other computer opens its live terminal there. You can type in it as if you sat at that computer, and closing the tab doesn't end the agent. It needs Cadence 0.41.3 on both, and doesn't work on Windows yet. A computer set to **Its agents only read** can't open your terminals.

If the connection drops, the tab connects again by itself. What you type in the meantime isn't sent.

Settings aren't copied between them. You set up your words, voice commands and AI connections on each computer.

To remove a computer, click **Remove** next to it twice. The other computer forgets this one too, if both are on.

## Add a Linux server

1. Open **Settings → iPhone & computers → Linux servers**.
2. Type its SSH address, like `you@203.0.113.7`. A name is optional.
3. Click **Add**.

Cadence copies one small program into your home folder on the server. It doesn't use `sudo`. Your computer connects with your own SSH keys, and nothing on the server talks to Cadence.

If Cadence can't sign in yet, click **Sign in** and enter the server's password once. If the server has no password, run the command Cadence shows on the server instead.

To start an agent there, click the arrow beside **New agent** and choose **On a server…**. It keeps working while your computer sleeps.

Starting from an empty server? [Run Claude Code on a remote server](/guides/coding-agents-on-a-server) goes from the SSH key to the first agent.

## Use what runs on the server

If an agent starts a website on the server, you can open it on your Mac:

1. At the top of the agent's terminal, click the two arrows (**Ports on** and the server's name).
2. Press **Open what this terminal is serving**. Or type the port, like `3000`, and press **Forward**.

The panel lists every port that's connected. **Stop** ends one, and all of them close when you quit Cadence. Only your Mac can use a port, unless you tick **Let other devices on the network use it**.

If a program on the server wants you to sign in, click the link in its terminal. The page opens in your browser, and the program on the server gets the answer.

## If a computer doesn't answer

Settings shows **Not answering** beside a computer that's asleep, offline or doesn't have Cadence open. Its agents come back to your lists when it answers. If it hasn't answered for a week, look on the other computer: this one may have been removed there. Remove it here too, then pair them again.

For a server, check that `ssh you@your-server` works in Terminal. If its row has a **Sign in** button, press it. A terminal asks for the password or your key's passphrase, or shows the server's key for you to confirm.

After an update of Cadence, a server may say **updates the next time it connects with no terminal open**. Your agents there keep working until then. Close its terminals when it suits you, and the server uses the new version the next time you connect.

Next: [Cadence Drive](#/drive), one folder on all your computers.
