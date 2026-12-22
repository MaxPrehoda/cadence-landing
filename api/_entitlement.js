// Fresh credit entitlement for the relay. Before each Pro grant,
// model reservation and balance read the relay asks here with a new nonce,
// because a signed license token says what was true when it was issued, not
// whether a refund has revoked it since. The answer lives 30 seconds and is
// signed with the license key under its own message domain.
//
// Upstash keys:
//   lic:lid:<license id>  the license key behind the relay's short id (written on a paid refresh)
const crypto = require('node:crypto');
const { creditMode, signingDomain } = require('./_creditmode');
const { getLicense, kv, testStore, licenseId, liveStatus, signCreditEntitlement } = require('./_billing');

const LIFETIME_MS = 30_000;
const SKEW_MS = 60_000;
const ACTIONS = new Set(['pro_grant', 'hold', 'read']);
const CREDIT_PLANS = new Set(['monthly', 'yearly']);
const lidKey = (lid) => 'lic:lid:' + lid;
// The same secret signs credit deliveries to the relay. A query's MAC
// carries its own domain, so neither can ever stand in for the other.
const queryDomain = () => signingDomain() + 'credit-entitlement-query:v1:';

function enabled() {
    const { ledger } = creditMode();
    // Also when nothing new is sold: the relay asks before every use of credits
    // people already have. The relay's own switch stops that.
    if (ledger === 'live') return true;
    return ledger === 'test' && process.env.VERCEL_ENV === 'preview' && testStore() !== null &&
        process.env.CADENCE_CREDITS_SECRET?.length >= 32;
}

// The relay only knows the short id. A paid refresh records which key it
// belongs to; an unknown id gets no answer, and the relay refuses.
async function rememberLicense(key) {
    if (enabled()) await kv([['SET', lidKey(licenseId(key)), key]]);
}

function authentic(headers, raw) {
    const time = headers['x-credits-time'];
    const given = headers['x-credits-signature'];
    if (!/^\d{13}$/.test(time || '') || Math.abs(Date.now() - Number(time)) > SKEW_MS ||
        !/^[a-f0-9]{64}$/.test(given || '')) return false;
    const expected = crypto.createHmac('sha256', process.env.CADENCE_CREDITS_SECRET)
        .update(queryDomain() + time + '.' + raw).digest();
    return crypto.timingSafeEqual(expected, Buffer.from(given, 'hex'));
}

function query(raw) {
    let input;
    try { input = JSON.parse(raw); } catch { return null; }
    if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).length !== 3) return null;
    const { license_id, nonce, action } = input;
    if (!/^[a-f0-9]{16}$/.test(license_id) || !/^[a-f0-9-]{36}$/.test(nonce) || !ACTIONS.has(action)) return null;
    return { license_id, nonce, action };
}

// Spending needs a paid Pro subscription in good standing right now. A
// late payment, a trial, a comp or Plus is not entitled to credits, and
// only a refund or a lost dispute marks the license revoked.
async function statementFor({ license_id, nonce, action }) {
    const [key] = await kv([['GET', lidKey(license_id)]]);
    const lic = key && await getLicense(key);
    if (!lic || licenseId(key) !== license_id) return null;
    const live = await liveStatus(key, lic);
    const revoked = lic.status === 'revoked';
    const active = !revoked && live.paid === true && CREDIT_PLANS.has(live.plan) && live.status === 'active';
    const iat = Date.now();
    const statement = Buffer.from(JSON.stringify({
        v: 1, license_id, nonce, action, active, revoked, iat, exp: iat + LIFETIME_MS,
    })).toString('base64url');
    return { statement, signature: signCreditEntitlement(statement) };
}

module.exports = { enabled, rememberLicense, authentic, query, statementFor, LIFETIME_MS };
