// Every page of the site on a phone, 375 by 812, in a real Chromium: nothing
// is cut off at the side, what you tap is 44 px high, and a field's text is
// 16 px, or the iPhone zooms in on it. The site has no Playwright of its own:
//
//   PLAYWRIGHT_FROM=~/Developer/voice-flow node --test tests/phone-pages.mjs
//
// It serves the files itself and lets nothing out to the network.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const from = process.env.PLAYWRIGHT_FROM;
if (!from) throw new Error('Set PLAYWRIGHT_FROM to a folder that has @playwright/test installed.');
const { chromium } = createRequire(join(resolve(from), 'package.json'))('@playwright/test');

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
const pages = ['', 'docs/', 'compare/', 'guides/', 'blog/'].flatMap(d => readdirSync(join(ROOT, d)).filter(f => f.endsWith('.html')).map(f => '/' + d + f.replace(/(^|\/)?index\.html$|\.html$/, '')));

let server, browser, origin;
before(async () => {
    server = createServer((req, res) => {
        const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/\/+$/, '');
        const file = [path, path + '.html', path + '/index.html'].map(p => join(ROOT, p)).find(p => p.startsWith(ROOT) && existsSync(p) && statSync(p).isFile());
        if (!file) return res.writeHead(404).end();
        res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    origin = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

/** Runs in the page: what a thumb or an eye would trip over. */
function look() {
    const wide = document.documentElement.clientWidth;
    const name = el => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : ''} “${(el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40)}”`;
    const seen = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.opacity !== '0' && !el.closest('[aria-hidden=true], [inert]'); };
    // Something that scrolls sideways by itself may hold more than fits, and a
    // picture may run off the edge where its frame cuts it.
    const held = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== 'visible') return true; return false; };
    const cut = [], small = [], fields = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
        const el = walk.currentNode.parentElement;
        if (!walk.currentNode.data.trim() || el.closest('script, style, noscript, template') || !seen(el) || held(el)) continue;
        const range = document.createRange();
        range.selectNodeContents(walk.currentNode);
        const r = range.getBoundingClientRect();
        if (r.width && (r.right > wide + 1 || r.left < -1)) cut.push(`${name(el)} reaches ${Math.round(r.left)} to ${Math.round(r.right)}`);
    }
    for (const el of document.querySelectorAll('button, .btn, summary, footer a, .nav a, input:not([type=hidden]), select, textarea, [role=button]')) {
        if (!seen(el) || el.classList.contains('hp')) continue;
        const h = Math.round(el.getBoundingClientRect().height * 10) / 10;
        if (h < 44) small.push(`${name(el)} is ${h} px high`);
        if (el.matches('input, select, textarea') && parseFloat(getComputedStyle(el).fontSize) < 16) fields.push(`${name(el)} has ${getComputedStyle(el).fontSize}`);
    }
    return { cut, small, fields, page: Math.max(0, document.documentElement.scrollWidth - wide) };
}

// Four pages at a time: enough to be quick, few enough for a busy Mac.
test('the pages on a phone', { concurrency: 4 }, async t => {
    await Promise.all(pages.map(path => t.test(path, async () => {
        const context = await browser.newContext({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
        try {
            const page = await context.newPage();
            await page.route('**/*', route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
            await page.goto(origin + path, { waitUntil: 'load' });
            assert.deepEqual(await page.evaluate(look), { cut: [], small: [], fields: [], page: 0 });
        } finally {
            await context.close();
        }
    })));
});
