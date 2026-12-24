// Addresses of ours that are built into Cadence. A version that is out can't
// be changed any more, so each of these stays for good: an address may be
// added here, or get a redirect in vercel.json, but never go away.
//
// Mac and Windows: src/lib/site.ts, pro.rs, credits.rs, telemetry.ts and
// machines.rs in voice-flow. iPhone: CadenceKit/ProHelp.swift.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const { redirects = [] } = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'));
const moved = path => redirects.some(r => !r.has && r.source === path);

for (const path of ['/', '/docs', '/pricing', '/privacy', '/machine.sh']) {
    test(`${path} opens`, () => {
        const file = path === '/' ? 'index.html' : path.slice(1);
        assert.ok(moved(path) || existsSync(join(ROOT, file)) || existsSync(join(ROOT, `${file}.html`)));
    });
}

for (const name of ['license', 'checkout', 'portal', 'telemetry', 'credits-checkout']) {
    test(`/api/${name} answers`, () => assert.ok(existsSync(join(ROOT, 'api', `${name}.js`))));
}

test('the four plans the app sells can be bought', () => {
    const checkout = readFileSync(join(ROOT, 'api/checkout.js'), 'utf8') + readFileSync(join(ROOT, 'api/_billing.js'), 'utf8');
    for (const plan of ['plus_monthly', 'plus_yearly', 'monthly', 'yearly']) assert.match(checkout, new RegExp(`['"]?\\b${plan}\\b['"]?\\s*:`), plan);
});
