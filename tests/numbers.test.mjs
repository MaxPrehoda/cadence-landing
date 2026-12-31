// Every price, limit and number of days is the same on all pages, and the
// same as in the app, the relay and the shop. When one changes there, change
// it here first: the test then names each page that still says the old one.
// The changelog and the blog tell what was true on their day and stay out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const list = (dir, end) => readdirSync(join(ROOT, dir)).filter(f => f.endsWith(end)).map(f => dir + f);
const files = [...list('', '.html').filter(f => f !== 'changelog.html'), ...list('docs/', '.html'), ...list('docs/', '.md'), ...list('compare/', '.html'), ...list('guides/', '.html'), 'llms.txt'];
/** What a person reads, and what a search engine is told (ld+json, meta). */
const words = html => html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style)\b(?![^>]*ld\+json)[\s\S]*?<\/\1>/g, ' ')
    .replace(/<meta\b[^>]*\scontent="([^"]*)"[^>]*>/g, ' $1 ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&#39;|&rsquo;/g, "'").replace(/\*\*/g, '').replace(/\s+/g, ' ');
const text = new Map(files.map(f => [f, words(readFileSync(join(ROOT, f), 'utf8'))]));

/** Some pages give cmux's prices in the same words. */
const OURS = /^(?!compare\/(?:cmux|conductor-alternatives|conductor-vs-cmux)\.)/;

/** [what, value, where it is decided, how a page says it (the group is the value), which pages] */
const FACTS = [
    ['One-time team setup', '500', 'api/_storecheck.js', /\$(\d+) (?:once for the|is a one-time setup)/g, /^agencies\.html$/],
    ['Plus, a month', '5', 'pro.svelte.ts, Stripe', /(?<!ChatGPT |need )\bPlus(?: is|:| at)? \(?\$ ?(\d+)(?! a year)/g, OURS],
    ['Pro, a month', '20', 'pro.svelte.ts, Stripe', /\bPro(?: is|:| at)? \$ ?(\d+)(?! a year)/g, /^(?!compare|guides)/],
    ['Pro, a month, next to Plus', '20', 'pro.svelte.ts, Stripe', /\bPlus (?:is )?\(?\$\d+[^$]{0,60}\bPro (?:is )?\(?\$(\d+)/g, OURS],
    ['Plus, a year', '50', 'pro.svelte.ts, Stripe', /Plus: \$5 a month or \$(\d+) a year/g],
    ['Pro, a year', '200', 'pro.svelte.ts, Stripe', /\$20 a month or \$(\d+) a year/g],
    ['the cheapest plan', '5', 'pro.svelte.ts', /[Pp]aid plans (?:start at|from) \$(\d+)/g, OURS],
    ['the trial', '14', 'api/_billing.js TRIAL_DAYS', /(?:\bfree for |^| )(\d+)(?:[ -]days? (?:of Pro|free trial)| free days)/g],
    ['the trial', '14', 'api/_billing.js TRIAL_DAYS', /Pro free for (\d+) days/g],
    ['AI usage is included from, a month', '10', 'api/_credits.js', /at least \$(\d+) for the month/g],
    ['AI usage is included from, a year', '100', 'api/_credits.js', /or \$(\d+) for the year/g],
    ['versions of a file', '200', 'relay lib/drive.js KEEP', /(?:last|up to) (\d+) versions/gi],
    ['the Trash, in days', '30', 'drive/trash.rs KEEP', /Trash for (\d+) days/g],
    ['storage', '50 GB', 'relay lib/budget.js PRO', /(?:Pro includes|fits in it\?) (\d+ GB)/g],
    ['storage during the trial', '5 GB', 'relay lib/budget.js trial', /(\d+ GB) during the free trial/g],
    ['the largest file', '512 MB', 'drive/engine.rs MAX_FILE', /(?:A file can be up|Files up|files be\? Up) to (\d+ [MG]B)/g],
    ['files that wait to be opened', '100 MB', 'drive/engine.rs HOLD_OVER', /Files over (\d+ MB)/g],
    ['folders in the cloud', '5', 'relay/cloud/folders.rs KEEP', /copies of the (\d+) folders/g],
    ['a repository for the cloud', '300 MB', 'relay/cloud.rs MAX_BASE_BYTES', /Up to (\d+ MB) for a repository/g],
    ['its uncommitted changes', '100 MB', 'relay/cloud.rs MAX_WORK_BYTES', /(\d+ MB) of uncommitted changes/g],
    ['all repositories together', '400 MB', 'relay/cloud.rs MAX_TOTAL_BYTES', /and (\d+ MB) in total/g],
    ['Drive files for the cloud', '20 MB', 'drive/cloud_copy.rs MAX_COPY', /the newest first, up to (\d+ MB)/g],
    ['a cloud agent pauses after', '15', 'relay runner/runner.mjs IDLE_MS', /After (\d+) minutes with nothing to do/g],
    ['a machine nobody takes back, in days', '14', 'relay lib/agents.js SNAPSHOT_LIVES', /(?:never takes back is|disk is) deleted after (\d+) days/g],
    ['the copy of a quiet agent', 'three', 'relay/cloud.rs STALE_MS', /has been quiet for (\w+) days/g],
    ['Cadence looks for an update', 'hour', 'updater.rs CHECK_EVERY', /when it opens and every ((?:\d+ )?\w+)/g],
    ['recordings kept', '300', 'processor.rs save_recording', /(?:audio and text of your|Save recordings\W*: your) last (\d+) dictations/g],
    ['dictations in the history', '50', 'processor.rs, dictation_history', /(?<!audio and text of your |Save recordings\W*: your )last (\d+) dictations/g],
    ['what Talk kept, in days', '7', 'continuous_review.rs KEEP_FOR', /That stays for (\d+) days/g],
    ['the speech model', '630 MB', 'the download', /speech model(?: once, about| \() ?(\d+ MB)/g],
    ['the model for Cleaned up', '1.1 GB', 'the download', /(?:tidies up your text \(|writing style downloads another )([\d.]+ GB)/g],
];

for (const [what, value, decided, says, where = /./] of FACTS) {
    test(`${what}: ${value} (${decided})`, () => {
        const found = [...text].filter(([f]) => where.test(f)).flatMap(([f, t]) => [...t.matchAll(says)].map(m => [f, m[1], m[0].trim()]));
        // A sentence that was written anew needs its pattern here again.
        assert.ok(found.length, 'no page says this any more');
        assert.deepEqual(found.filter(([, v]) => v !== value), []);
    });
}

test('what search engines are told costs the same', () => {
    const prices = files.flatMap(f => [...readFileSync(join(ROOT, f), 'utf8').matchAll(/"price":\s*"?([\d.]+)"?/g)].map(m => [f, Number(m[1])]));
    assert.deepEqual(prices.filter(([, p]) => ![0, 5, 20, 50, 200].includes(p)), []);
});

// The patterns above know their sentences. This one knows none, so a price in a
// new sentence, or alone on a card, is looked at too.
test('no page of ours names a price that nobody decided', () => {
    const decided = new Set([...FACTS.filter(([, , , says]) => says.source.includes('\\$')).map(([, value]) => value), '0']);
    const said = [...text].filter(([f]) => !/^(?:compare|guides)\//.test(f)).flatMap(([f, t]) => [...t.matchAll(/.{0,30}\$ ?(\d+(?:,\d{3})*(?:\.\d+)?).{0,20}/g)].map(m => [f, m[1], m[0].trim()]));
    assert.ok(said.length > 20);
    assert.deepEqual(said.filter(([, v]) => !decided.has(v)), []);
});

test('the yearly price stands under the plan it belongs to', () => {
    for (const f of ['index.html', 'pricing.html']) {
        const cards = [...text.get(f).matchAll(/\$ ?(\d+)(?:(?!\$).){0,900}?Or \$(\d+) a year/g)].map(m => [m[1], m[2]]);
        assert.ok(cards.length, f);
        for (const [month, year] of cards) assert.equal({ 5: '50', 20: '200' }[month], year, `${f}: $${month} a month, $${year} a year`);
    }
});
