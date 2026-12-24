// How a phone that no Mac is paired with gets to its person's credits: a code
// sent to the address Pro was bought with.
//
//   POST /api/phone-code  { email }                     -> { ok: true }
//   POST /api/phone-code  { email, code, pass_sha256 }  -> { grant }, 409 wrong_code, 429 too_many
//
// The first answer is always the same, after about the same wait, so it tells
// nobody who is a customer. The grant is the site's word to the relay, for the
// one phone whose pass has that sha256. No license key leaves the site.
//
// Limits: 10 tries an hour per visitor, 3 emails a day per address, 5 guesses
// per code, 10 minutes per code.
//
// Upstash keys:
//   phone:code:<email id>    JSON { hash, key }: the code's hash and the license it is for (10 minutes)
//   phone:tries:<email id>   guesses at that code
const crypto = require('node:crypto');
const { allow, callerId, creditRefusal, getLicense, giveBack, keysForEmail, kv, licenseId, liveStatus, readJson, signPhoneGrant } = require('./_billing');
const { enabled } = require('./_credits');
const { maySpend, rememberLicense } = require('./_entitlement');
const mailer = require('./_email');

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const LIFETIME = 600;
const GUESSES = 5;
const MIN_WAIT = 1500;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (text) => crypto.createHash('sha256').update(text).digest('hex');
const codeKey = (who) => 'phone:code:' + who;
const triesKey = (who) => 'phone:tries:' + who;

// The newest license with that address that may spend credits.
async function paidLicense(address) {
    const found = [];
    for (const key of (await keysForEmail(address)).slice(0, 10)) {
        const lic = await getLicense(key);
        // Only the address on the license itself.
        if (lic?.email === address && maySpend(lic, await liveStatus(key, lic))) found.push({ key, made: lic.created || '' });
    }
    return found.sort((a, b) => (a.made < b.made ? 1 : -1))[0]?.key;
}

async function sendCode(address, who) {
    const key = await paidLicense(address);
    if (!key || !(await allow('phone-code-to', who, 3, 24 * 3600))) return;
    const code = String(crypto.randomInt(1000000)).padStart(6, '0');
    await kv([
        ['SET', codeKey(who), JSON.stringify({ hash: hash(who + ':' + code), key }), 'EX', LIFETIME],
        ['SET', triesKey(who), '0', 'EX', LIFETIME],
    ]);
    // One that didn't go out isn't one of the three a day.
    const { sent } = await mailer.send({ ...mailer.phoneCodeEmail(address, code), within: 6000 });
    if (!sent) await giveBack('phone-code-to', who, 24 * 3600);
}

module.exports = async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    const fail = (status, error) => res.status(status).json({ error });
    if (await creditRefusal().catch(() => 'store_unavailable')) return fail(503, 'credits_refused');
    if (!enabled()) return fail(404, 'disabled');
    if (req.method !== 'POST') return fail(405, 'method_not_allowed');
    const body = await readJson(req).catch(() => null);
    const address = String(body?.email || '').trim().toLowerCase();
    if (address.length > 254 || !EMAIL.test(address)) return fail(422, 'invalid_email');
    if (!mailer.provider()) return fail(503, 'not_configured');
    const who = hash(address).slice(0, 32);

    if (body.code === undefined) {
        if (!(await allow('phone-code', callerId(req), 10, 3600))) return fail(429, 'too_many');
        const started = Date.now();
        try {
            await Promise.race([sendCode(address, who), sleep(8000)]);
        } catch (e) {
            console.error('[phone-code]', e.message);
        }
        const left = MIN_WAIT - (Date.now() - started);
        if (left > 0) await sleep(left);
        return res.status(200).json({ ok: true });
    }

    const code = String(body.code).replace(/\s/g, '');
    if (!/^\d{6}$/.test(code)) return fail(409, 'wrong_code');
    if (!/^[a-f0-9]{64}$/.test(body.pass_sha256 || '')) return fail(400, 'invalid_request');
    try {
        // Counted before the code is looked at, so no two guesses share a try.
        const [, tries, raw] = await kv([
            ['SET', triesKey(who), '0', 'EX', LIFETIME, 'NX'],
            ['INCR', triesKey(who)],
            ['GET', codeKey(who)],
        ]);
        if (Number(tries) > GUESSES) return fail(429, 'too_many');
        const held = raw && JSON.parse(raw);
        if (!held || !crypto.timingSafeEqual(Buffer.from(held.hash), Buffer.from(hash(who + ':' + code)))) return fail(409, 'wrong_code');
        await rememberLicense(held.key);
        const grant = signPhoneGrant(licenseId(held.key), body.pass_sha256);
        await kv([['DEL', codeKey(who)]]);
        return res.status(200).json({ grant });
    } catch (e) {
        console.error('[phone-code]', e.message);
        return fail(503, 'unavailable');
    }
};
