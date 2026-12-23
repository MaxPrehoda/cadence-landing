// Every link, picture and heading anchor on every page of the site leads
// somewhere, and every picture says what it shows. Reads the files as they are
// served (cleanUrls, the rewrites and redirects of vercel.json); no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const HOST = /^https?:\/\/(www\.)?cadencevoice\.ai(?=\/|$|[?#])/;
const read = path => readFileSync(join(ROOT, path), 'utf8');
const isFile = path => existsSync(join(ROOT, path)) && statSync(join(ROOT, path)).isFile();
const { rewrites = [], redirects = [] } = JSON.parse(read('vercel.json'));

// A source with a host condition is about another domain, not a page of ours.
const served = [...rewrites, ...redirects].filter(r => !r.has?.some(h => h.type === 'host'))
    .map(r => new RegExp('^' + r.source.replace(/\/:\w+\*/g, '(?:/.*)?').replace(/:\w+\(([^)]*)\)/g, '(?:$1)').replace(/(?<=\/):\w+/g, '[^/]+') + '$'));

const pages = ['', 'docs/', 'compare/', 'guides/', 'blog/'].flatMap(d => readdirSync(join(ROOT, d)).map(f => d + f)).filter(f => f.endsWith('.html'));
// Comments and scripts hold markup that isn't on the page.
const shown = html => html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|template)\b[\s\S]*?<\/\1>/g, '');
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`))?.slice(1).find(v => v !== undefined);
const decode = s => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
const ids = new Map();
const idsOf = page => ids.get(page) ?? ids.set(page, new Set([...shown(read(page)).matchAll(/\s(?:id|name)="([^"]+)"/g)].map(m => m[1]))).get(page);

/** The file a path of ours is served from, true when a rule serves it. */
function fileOf(path) {
    const clean = decodeURIComponent(path).replace(/^\/+|\/+$/g, '');
    for (const f of clean ? [clean, clean + '.html', clean + '/index.html'] : ['index.html']) if (isFile(f)) return f;
    if (/^api\//.test(clean)) return isFile(clean + '.js') || isFile(clean + '.mjs') || isFile(clean + '.ts');
    return served.some(r => r.test('/' + clean));
}

for (const page of pages) {
    const html = shown(read(page));
    const tags = [...html.matchAll(/<(a|img|source|link|video|iframe)\b[^>]*>/g)].map(m => [m[1], m[0]]);

    test(`${page}: its links and files are there`, () => {
        const broken = [];
        for (const [name, tag] of tags) {
            const srcset = attr(tag, 'srcset')?.split(',').map(s => s.trim().split(/\s+/)[0]) ?? [];
            for (const raw of [attr(tag, 'href'), attr(tag, 'src'), attr(tag, 'poster'), ...srcset]) {
                if (raw === undefined) continue;
                const url = decode(raw).replace(HOST, '') || '/';
                if (/^(https?:|mailto:|tel:|data:|\/\/|cadence:)/.test(url)) continue;
                const [, path, hash] = url.match(/^([^?#]*)(?:\?[^#]*)?(?:#(.*))?$/);
                // Vercel serves docs/x.html at /docs/x: a relative path starts at /docs/.
                const file = path ? fileOf(path.startsWith('/') ? path : posix.join('/', posix.dirname(page), path)) : page;
                if (!file) broken.push(`<${name}> ${raw}`);
                else if (name === 'a' && hash && typeof file === 'string' && file.endsWith('.html')) {
                    // docs.html?…#/page is the reader's own way to name a doc.
                    const doc = hash.match(/^\/([\w-]+)(?:#(.+))?$/);
                    const [at, id] = doc ? [`docs/${doc[1]}.html`, doc[2]] : [file, hash];
                    if (!isFile(at) || (id && !idsOf(at).has(decodeURIComponent(id)))) broken.push(`<a> ${raw}: no such heading`);
                }
            }
        }
        assert.deepEqual([...new Set(broken)], []);
    });

    test(`${page}: every picture says what it shows, or that it is decoration`, () => {
        assert.deepEqual(tags.filter(([name, tag]) => name === 'img' && attr(tag, 'alt') === undefined && !/aria-hidden="true"/.test(tag)).map(t => t[1]), []);
    });

    test(`${page}: no heading id is there twice`, () => {
        const all = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
        assert.deepEqual(all.filter((id, i) => all.indexOf(id) !== i), []);
    });
}
