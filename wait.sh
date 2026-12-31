#!/bin/bash
# Only aggregate numbers go into the URL fragment. No log text or file paths.
if ! command -v python3 >/dev/null || ! python3 -IB -c 'import sys; sys.exit(sys.version_info < (3,8))' 2>/dev/null; then
  echo "Install Python 3.8 or later on your Mac to run this check." >&2
  exit 1
fi
set -eu
exec python3 -IB - <<'PY'
import os, subprocess, datetime, json, pathlib, re, time

home = pathlib.Path.home()
now = round(time.time()*1000)
cut = now - 30*86400000
# Temporary folders are left out. Set WAIT_SKIP to a pattern to leave out others.
skip = os.environ.get('WAIT_SKIP')
excluded = re.compile(r'scratchpad|private[-/]var[-/]folders|(?:^|[-/_.])(?:tmp|temp)(?:[-/_.]|$)' + ('|' + skip if skip else ''), re.I)
relay = re.compile(r'^(?:Message through |Relay[: ]|<scheduled-task|<cron-|\[scheduled|\[automated|This is an automated)',re.I)
def automated(text):
    # Some agent-to-agent messages arrive through the human input channel.
    return re.match(r"^(?:Lead:|Message from (?:an? |the )?(?:agent|claude|codex)|This is .{0,60}(?:Claude|Codex) session|(?:Read|Open|Follow) (?:/private)?/tmp/|(?:Read|Open|Follow) [^\n]{0,180}/scratchpad/|<teammate-message|<task-notification|<scheduled-task|\[cron\b|\[automated\b)", text.lstrip(), re.I)

hours = [0]*24
counts = [0,0]
oldest = [now,now]
longest = skipped = 0
seen = set()

def stamp(s):
    return round(datetime.datetime.fromisoformat(s.replace('Z','+00:00')).timestamp()*1000)

def pair(source, start, end):
    global longest
    if start is None or not cut <= start < end <= now or end-start > 3600000:
        return
    # Some resumed sessions include copies of earlier events.
    key = source,start,end
    if key in seen:
        return
    seen.add(key)
    counts[source] += 1
    hours[time.localtime(start/1000).tm_hour] += end-start
    longest = max(longest,end-start)

def scan(path, source):
    global skipped
    folder = path.parent.name
    if not source and excluded.search(folder):
        return
    if path.is_symlink() or path.stat().st_mtime*1000 < cut:
        return
    pending = None
    question = None
    pairs = []
    first = now
    with path.open('rb') as stream:
        for line in stream:
            try:
                if not source and b'"type":"user"' not in line and b'"type":"assistant"' not in line and b'"type": ' not in line:
                    continue
                event = json.loads(line)
                kind = event['type']
                data = event.get('payload') or {}
                if source and kind == 'session_meta':
                    if isinstance(data.get('source'),dict) or data.get('source') == 'exec':
                        return
                    folder = data.get('cwd','')
                    if excluded.search(folder):
                        return
                    continue
                if source and kind not in ('event_msg','response_item'):
                    continue
                if not source and (kind not in ('assistant','user') or event.get('isSidechain')):
                    continue
                # A home session can briefly switch to a test directory.
                # Break the pair there without losing unrelated human turns.
                if not source and excluded.search(event.get('cwd') or ''):
                    pending = question = None
                    continue
                t = stamp(event['timestamp'])
                first = min(t,first)
                if t < cut or t > now:
                    continue
                if source:
                    tag = data.get('type')
                    if kind == 'event_msg':
                        if tag == 'task_complete':
                            pending = t if not data.get('error') and data.get('last_agent_message') else None
                            question = None
                        elif tag == 'turn_aborted':
                            pending = question = None
                        elif tag == 'user_message' or (tag == 'item_completed' and
                                data.get('item',{}).get('type') == 'UserMessage'):
                            content = data.get('item',{}).get('content',[])
                            text = data.get('message') or ' '.join(b.get('text','') for b in content if isinstance(b,dict))
                            if not automated(text):
                                pairs.append((pending,t))
                            pending = question = None
                    elif tag == 'function_call' and data.get('name') == 'request_user_input':
                        question = data.get('call_id')
                        pending = t
                    elif tag == 'function_call_output' and question and question == data.get('call_id'):
                        if '"answers"' in str(data.get('output','')):
                            pairs.append((pending,t))
                        pending = question = None
                    continue

                msg = event['message']
                body = msg.get('content',[])
                blocks = [b for b in body if isinstance(b,dict)] if isinstance(body,list) else []
                if kind == 'assistant':
                    question = next((b.get('id') for b in blocks if b.get('type') == 'tool_use'
                                     and b.get('name') == 'AskUserQuestion'),None)
                    pending = t if question or (msg.get('stop_reason') == 'end_turn'
                              and any(b.get('type') == 'text' for b in blocks)
                              and not event.get('isApiErrorMessage')) else None
                else:
                    result = next((b for b in blocks if b.get('type') == 'tool_result'),None)
                    if result:
                        if question and result.get('tool_use_id') == question and not result.get('is_error'):
                            pairs.append((pending,t))
                            pending = question = None
                        continue
                    human = (event.get('origin') or {}).get('kind','human') == 'human'
                    text = body if isinstance(body,str) else next((b.get('text') for b in blocks if b.get('type')=='text'),'')
                    # Terminal relays can label agent messages as typed by a human.
                    # Omit the whole mixed session, including earlier pasted messages.
                    if human and text and relay.match(text.lstrip()):
                        return
                    if (human and not event.get('isMeta') and not event.get('isCompactSummary')
                        and event.get('promptSource') in (None,'typed','queued')
                        and text and not automated(text) and not text.startswith(('<task-notification','<local-command','<command-','[Request interrupted'))):
                        pairs.append((pending,t))
                    pending = question = None
            except (ValueError,KeyError,TypeError,AttributeError,OverflowError):
                skipped += 1
                pending = question = None

    oldest[source] = min(first,oldest[source])
    for start,end in pairs:
        pair(source,start,end)

for source, pattern in enumerate(('.claude/projects/*/*.jsonl','.codex/sessions/*/*/*/*.jsonl')):
    for path in home.glob(pattern):
        try:
            scan(path,source)
        except OSError:
            skipped += 1
days = [min(30,(now-t)//86400000) for t in oldest]
line = 'WAIT1 ' + ' '.join(map(str,counts + days + [skipped,longest] + hours))
seconds = sum(hours)//1000
print(f"Your agents waited {seconds//3600}h {seconds//60%60}m {seconds%60}s across {sum(counts)} reply gaps in the last 30 days.")
if min(days)<30:
    print(f"Older logs may be missing. Claude Code goes back {days[0]} days and Codex {days[1]} days.")
print("If the card doesn’t open, paste this line at https://www.cadencevoice.ai/wait")
print(line,flush=True)
url = 'https://www.cadencevoice.ai/wait#' + line.replace(' ', ',')
try:
    subprocess.run(['open',url],check=True,stderr=subprocess.DEVNULL)
except (OSError,subprocess.CalledProcessError):
    pass
PY
