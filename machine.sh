#!/bin/sh
# Cadence: let your Mac see the coding agents on this box.
#
# Served at https://cadencevoice.ai/machine.sh. Cadence on the Mac
# (Settings > Agents > Other machines) shows the command to run here, with
# the Mac's SSH public key when it has one:
#
#   curl -fsSL https://cadencevoice.ai/machine.sh | sh -s -- ssh-ed25519 AAAA...
#
# What it does, and nothing else:
#   1. Installs herdr (https://herdr.dev), the open-source terminal runtime
#      the agents run in, with herdr's own installer, unless it is here.
#   2. Installs herdr's own hooks for the coding CLIs that are on this box
#      (`herdr integration install claude`, codex, ...). From inside a herdr
#      pane a hook tells herdr which session runs there, so the Mac can
#      follow it; outside herdr it does nothing. herdr writes it into the
#      CLI's own config and keeps what is already there.
#   3. Given a public key, lets the Mac it belongs to sign in over SSH: the
#      key goes into ~/.ssh/authorized_keys once, marked "cadence".
#
# With --key-only before the key it does only step 3. That is what a Mac
# that runs its agents in Cadence's own terminal shows: it copies what the
# box needs over SSH itself, once it can sign in.
#
# The Mac connects to this box over SSH, as you would. Nothing here connects
# to Cadence, its relay or your phone, and no token or password is involved.
set -eu

say() { printf '%s\n' "$*"; }
fail() {
	printf 'cadence: %s\n' "$*" >&2
	exit 1
}

key_only=
if [ "${1:-}" = --key-only ]; then
	key_only=1
	shift
	[ $# -ge 2 ] || fail "--key-only needs your Mac's public SSH key after it"
fi

case "$(uname -s)" in
Linux | Darwin) ;;
*) fail "this box runs $(uname -s); Cadence connects to Linux and macOS boxes" ;;
esac
case "$(uname -m)" in
x86_64 | amd64 | aarch64 | arm64) ;;
*) fail "Cadence has no build for $(uname -m)" ;;
esac

find_herdr() {
	if command -v herdr >/dev/null 2>&1; then
		command -v herdr
	elif [ -x "$HOME/.local/bin/herdr" ]; then
		printf '%s\n' "$HOME/.local/bin/herdr"
	fi
}

# 1. herdr
herdr_bin=
[ -n "$key_only" ] || herdr_bin=$(find_herdr)
if [ -z "$herdr_bin" ] && [ -z "$key_only" ]; then
	command -v curl >/dev/null 2>&1 || fail "curl is needed to install herdr"
	say "Installing herdr..."
	curl -fsSL https://herdr.dev/install.sh | sh
	herdr_bin=$(find_herdr)
	[ -n "$herdr_bin" ] || fail "herdr did not install; see https://herdr.dev/docs/install"
fi
[ -n "$key_only" ] || say "herdr is here: $("$herdr_bin" --version 2>/dev/null || printf '%s' "$herdr_bin")"

# 2. herdr's hooks for the coding CLIs here
# herdr names every CLI it has a hook for and says which are in place. Each
# one that is not is offered to herdr, which installs it only where that CLI
# is: for the rest it says so and changes nothing. A herdr too old to have
# integrations prints nothing here, and nothing is done.
[ -n "$key_only" ] || "$herdr_bin" integration status 2>/dev/null | while IFS= read -r line; do
	case "$line" in
	*": current"*) continue ;;
	*": not installed"* | *": outdated"*) ;;
	*) continue ;;
	esac
	target=${line%%:*}
	target=${target%% *}
	case "$target" in
	"" | *[!a-z0-9-]*) continue ;;
	esac
	if "$herdr_bin" integration install "$target" >/dev/null 2>&1; then
		say "herdr can follow $target sessions here now."
	fi
done

# 3. The Mac's key
if [ $# -ge 2 ]; then
	kind=$1
	key=$2
	case "$kind" in
	ssh-ed25519 | ecdsa-sha2-nistp256 | ecdsa-sha2-nistp384 | ecdsa-sha2-nistp521 | ssh-rsa | \
		sk-ssh-ed25519@openssh.com | sk-ecdsa-sha2-nistp256@openssh.com) ;;
	*) fail "that is not an SSH public key" ;;
	esac
	case "$key" in
	"" | *[!A-Za-z0-9+/=]*) fail "that is not an SSH public key" ;;
	esac
	umask 077
	mkdir -p "$HOME/.ssh"
	touch "$HOME/.ssh/authorized_keys"
	if grep -qF -- "$kind $key" "$HOME/.ssh/authorized_keys"; then
		say "Your Mac could already sign in here."
	else
		# A last line with no end would swallow the key.
		[ -z "$(tail -c 1 "$HOME/.ssh/authorized_keys")" ] || echo >>"$HOME/.ssh/authorized_keys"
		printf '%s %s cadence\n' "$kind" "$key" >>"$HOME/.ssh/authorized_keys"
		say "Your Mac can sign in here now."
	fi
elif [ $# -eq 1 ]; then
	fail "that is not an SSH public key"
fi

# 4. What to type on the Mac
say ""
say "Done. In Cadence on your Mac, add this box as:  $(id -un)@<its address>"
say "(it calls itself $(hostname 2>/dev/null || uname -n))"
if [ -n "$key_only" ]; then
	say "Cadence sets up the rest from your Mac."
else
	say "Run your agents here inside herdr: start herdr, then claude or codex in a pane."
fi
