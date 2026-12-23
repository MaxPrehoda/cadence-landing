// The relay knows a license by a short id. The site finds the key behind it in
// lic:lid:<id>, which it writes when a Mac refreshes its license. A license
// whose Mac has not done so since credits went live has none, and a phone on it
// hears that it is not a paid Pro.
//
//   node scripts/license-index.mjs            counts only, changes nothing
//   node scripts/license-index.mjs --write    adds the missing entries of licenses in the store
//
// Reads the store's address and token from the environment, as api/_billing.js
// does. Prints numbers only, never a key or an address. An entry is made only
// for a license the store already holds, and one that exists is left alone.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const { kv, licenseId, normalizeKey } = createRequire(import.meta.url)('../api/_billing.js');

export async function indexLicenses(write = false) {
    const found = new Set();
    let cursor = '0';
    do {
        const [[next, names]] = await kv([['SCAN', cursor, 'MATCH', 'lic:CAD-*', 'COUNT', 500]]);
        for (const name of names) if (normalizeKey(name.slice(4)) === name.slice(4)) found.add(name.slice(4));
        cursor = String(next);
    } while (cursor !== '0');
    const count = { licenses: found.size, lifetime: 0, lifetime_ended: 0, lifetime_from_checkout: 0, missing: 0, missing_lifetime: 0, added: 0 };
    const keys = [...found];
    for (let i = 0; i < keys.length; i += 100) {
        const some = keys.slice(i, i + 100);
        const rows = await kv(some.flatMap((key) => [['HMGET', 'lic:' + key, 'plan', 'status', 'session'], ['GET', 'lic:lid:' + licenseId(key)]]));
        const missing = [];
        some.forEach((key, n) => {
            const [plan, status, session] = rows[2 * n];
            const lifetime = plan === 'comp' && status !== 'revoked';
            if (lifetime) count.lifetime += 1;
            else if (plan === 'comp') count.lifetime_ended += 1;
            if (lifetime && /^cs_/.test(session || '')) count.lifetime_from_checkout += 1;
            if (rows[2 * n + 1]) return;
            count.missing += 1;
            if (lifetime) count.missing_lifetime += 1;
            missing.push(['SET', 'lic:lid:' + licenseId(key), key, 'NX']);
        });
        if (write && missing.length) count.added += (await kv(missing)).filter((r) => r === 'OK').length;
    }
    return count;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) console.log(await indexLicenses(process.argv.includes('--write')));
