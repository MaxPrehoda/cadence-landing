'use strict';
// Strip the fragment synchronously, before other page code runs.
function takeTotals() {
  const hash = location.hash.slice(1);
  if (hash) history.replaceState(null, '', location.pathname + location.search);
  return hash.replaceAll(',', ' ');
}
const initial = takeTotals();
// Counts button presses only. Never pass a person's numbers here.
window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
const track = what => window.va('event', { name: 'wait', data: { what } });
document.addEventListener('DOMContentLoaded', () => {
const $ = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const clock = h => (h % 12 || 12) + (h < 12 ? ' am' : ' pm');
function duration(ms) {
  const s = Math.floor(ms / 1000);
  if (!s) return '<1s';
  if (s < 3600) return (s >= 60 ? Math.floor(s / 60) + 'm ' : '') + s % 60 + 's';
  return Math.floor(s / 3600) + 'h ' + Math.floor(s / 60) % 60 + 'm';
}
function draw(total, count, longest, hours, peak) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#131d4d';
  ctx.fillRect(0,0,1200,630);
  ctx.imageSmoothingEnabled = false;
  if ($('sky').naturalWidth) ctx.drawImage($('sky'),0,-180,1200,1014);
  const shadow = ctx.createLinearGradient(0,0,0,630);
  shadow.addColorStop(0,'#0b113e55');
  shadow.addColorStop(.55,'#12143755');
  shadow.addColorStop(1,'#06061bef');
  ctx.fillStyle = shadow;
  ctx.fillRect(0,0,1200,630);
  function line(value,x,y,size,weight=500,color='#fff',face='-apple-system, sans-serif') {
    ctx.font = weight+' '+size+'px '+face;
    ctx.fillStyle = color;
    ctx.fillText(value,x,y,1070);
  }
  ctx.textAlign = 'left';
  line('Cadence',54,66,40,400,'white','Georgia, serif');
  ctx.textAlign = 'right';
  line('LAST 30 DAYS',1146,63,23,500,'white','monospace');
  ctx.textAlign = 'center';
  line('My agents waited',600,159,53,600);
  line(duration(total),600,288,132,650,'#ffdb88');
  line('for me',600,350,52,600);
  const max = hours[peak];
  hours.forEach((n,i) => {
    const height = 5 + 90*n/max;
    ctx.fillStyle = i === peak ? '#ffcf69' : '#ffffffbb';
    ctx.fillRect(66+i*45,482-height,33,height);
  });
  line(count.toLocaleString('en-US')+' waits',222,540,33,600);
  line('Longest '+duration(longest),600,540,33,600);
  line('Worst hour '+clock(peak),967,540,33,600);
  line('Waits over an hour left out   ·   cadencevoice.ai/wait',600,596,25);
  canvas.setAttribute('aria-label','My agents waited '+duration(total)+' for me over 30 days. '+count+' waits. Longest '+duration(longest)+'. Worst hour '+clock(peak)+'.');
}
$('post').addEventListener('click', () => track('post'));
$('copy').onclick = async () => {
  track('command');
  const code = document.querySelector('code');
  try {
    await navigator.clipboard.writeText(code.textContent);
    $('copy').textContent = 'Copied';
  } catch {
    window.getSelection().selectAllChildren(code);
    $('copy').textContent = 'Press ⌘C';
  }
};
$('show').onclick = async () => {
  const input = $('numbers').value.trim();
  const [claude,codex,cd,xd,skips,longest,...hours] = input.split(/\s+/).slice(1).map(Number);
  const count = claude+codex;
  const total = hours.reduce((a,b)=>a+b,0);
  const peak = hours.indexOf(Math.max(...hours));
  if (!/^WAIT1(?:\s+\d{1,13}){30}$/.test(input) || cd>30 || xd>30 || longest>3600000 ||
      total<longest || total>count*longest || total<count || count>1e8 || hours[peak]<longest) {
    $('notice').textContent = 'Paste the full WAIT1 line, including all 30 numbers.';
    return;
  }
  const coverage = [cd,xd].map((d,i)=>d<30 ? (i?'Codex':'Claude Code')+(d?' logs go back '+d+' full days. ':' has less than a day of logs. ') : '').join('')+(Math.min(cd,xd)<30?'Older logs may be missing. ':'')+(skips?skips+' unreadable entries or files skipped.':'');
  if (!count) {
    $('notice').textContent = 'No matching waits found. '+coverage;
    return;
  }
  await $('sky').decode().catch(()=>{});
  draw(total,count,longest,hours,peak);
  const minutes = Math.floor(total / 60000);
  const h = Math.floor(minutes/60), m = minutes%60;
  const phrase = [h && h+' hour'+(h===1?'':'s'), m && m+' minute'+(m===1?'':'s')].filter(Boolean).join(' ') || 'less than a minute';
  const intent = new URL('https://twitter.com/intent/tweet');
  intent.searchParams.set('text','My coding agents waited '+phrase+' for me in the last 30 days. How long did yours wait?');
  intent.searchParams.set('url','https://www.cadencevoice.ai/wait?utm_source=x&utm_medium=social&utm_campaign=agent_wait');
  $('post').href = intent.href;
  $('copyStatus').textContent = '';
  $('mobile').hidden = true;
  $('coverage').textContent = claude+' Claude Code waits · '+codex+' Codex waits. '+coverage;
  $('setup').hidden = true;
  $('results').hidden = false;
  track('result');
  canvas.focus();
};
$('numbers').onkeydown = e => { if (e.key==='Enter') $('show').click(); };
$('save').onclick = () => canvas.toBlob(blob => {
  track('save');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'agent-wait.png';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
});

$('imageCopy').onclick = async () => {
  try {
    const png = new Promise((resolve,reject) => canvas.toBlob(b => b ? resolve(b) : reject(), 'image/png'));
    await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
    $('copyStatus').textContent = 'Card copied.';
  } catch {
    $('copyStatus').textContent = 'Couldn’t copy the image. Use Save card instead.';
  }
};
const narrow = matchMedia('(max-width:700px)');
function layout() {
  if (!$('results').hidden) return;
  const phone = narrow.matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  $('setup').hidden = phone;
  $('mobile').hidden = !phone;
}
layout();
narrow.addEventListener('change',layout);
function display(line) {
  if (!line) return;
  $('numbers').value = line;
  $('show').click();
}
display(initial);
addEventListener('hashchange', () => display(takeTotals()));

// Same email endpoint, validation and mail fallback as the homepage.
    const form = document.getElementById('maclink');
    if (!form) return;
    const email = document.getElementById('ml-email'), btn = document.getElementById('ml-btn'), msg = document.getElementById('ml-msg');
    const LINK = 'https://www.cadencevoice.ai/download?utm_source=wait&utm_medium=email&utm_campaign=agent_wait';
    const say = (t, cls) => { msg.className = 'ml-msg hand ' + (cls || ''); msg.innerHTML = t; };
    form.addEventListener('submit', async e => {
        e.preventDefault();
        const v = email.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
            email.setAttribute('aria-invalid', 'true'); email.focus();
            return say('That email doesn’t look right.', 'err');
        }
        email.removeAttribute('aria-invalid');
        btn.disabled = true; btn.textContent = 'Sending…';
        try {
            const r = await fetch('/api/send-link', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: v, company: form.company.value }) });
            if (r.ok) {
                form.classList.add('done');
                window.va('event', { name: 'maclink', data: { how: 'wait' } });
                say('Sent. Open the email on your Mac to download Cadence.', 'ok');
                dispatchEvent(new Event('resize'));
                return;
            }
            if (r.status === 422) { email.setAttribute('aria-invalid', 'true'); throw { shown: 'That email doesn’t look right.' }; }
            if (r.status === 429) throw { shown: 'That’s a lot of tries. Give it a few minutes.' };
            throw { fallback: true };
        } catch (err) {
            btn.disabled = false; btn.textContent = 'Email me the Mac link';
            if (err && err.shown) return say(err.shown, 'err');
            const href = 'mailto:' + encodeURIComponent(v) + '?subject=' + encodeURIComponent('Cadence for Mac') + '&body=' + encodeURIComponent('Download Cadence on your Mac:\n' + LINK);
            say('We couldn’t send it just now. <a href="' + href + '">Email it to yourself</a> instead.', 'err');

        }
    });
});
