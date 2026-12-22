// Which model credits this deployment sells: test, live or none. The relay
// has the same rule (cadence-relay/lib/credit-mode.js).
//
//   CADENCE_CREDITS=test   a test site on its own marked store, never production
//   CADENCE_CREDITS=live   production, sold to customers
//
// Missing, off or misspelled is off. Live starts only when everything around
// it is live. A mix with any test setting refuses, says why, and never falls
// back to test.
//
// Off means nothing new: no payment page and no monthly credits. A payment
// already made is still delivered, and a refund is still taken back.
const { createPrivateKey, createPublicKey } = require('node:crypto');

const LIVE_RELAY = 'https://cadence-relay-pi.vercel.app';
// The public half of the key that signs customers' licenses, as the app and
// the relay have it.
let LICENSE_PUBLIC = 'c4ccf68e37355cd388e63b6574d9d213c1a23f62d9036bdf175e041f18fb9ac6';
// Unit tests sign with a key of their own; nothing else calls this.
const useLicensePublic = hex => { LICENSE_PUBLIC = hex; };

let last = {};
function licensePublic(secret) {
    if (last.secret !== secret) {
        let hex = null;
        try {
            const key = createPrivateKey({ key: Buffer.from(secret || '', 'base64'), format: 'der', type: 'pkcs8' });
            hex = createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex');
        } catch { /* not a key */ }
        last = { secret, hex };
    }
    return last.hex;
}

// Why these settings are not the live site's, or null when they are.
function mixed(env) {
    if (env.VERCEL_ENV !== 'production') return 'not_production';
    const test = Object.keys(env).find(name => /^CADENCE_(LICENSE_)?TEST_/.test(name) && env[name] !== undefined) ??
        ['CADENCE_CREDITS', 'CADENCE_PRO_CREDIT_YEARLY'].find(name => env[name] === 'test');
    if (test) return 'test_setting ' + test;
    if (/^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY || '')) return 'test_setting STRIPE_SECRET_KEY';
    if (!/^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY || '')) return 'missing STRIPE_SECRET_KEY';
    if (!(env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL)) return 'missing store';
    if (env.CADENCE_CREDITS_RELAY !== LIVE_RELAY) return 'not_the_live_relay';
    if (!(env.CADENCE_CREDITS_SECRET?.length >= 32)) return 'missing CADENCE_CREDITS_SECRET';
    if (licensePublic(env.CADENCE_LICENSE_SIGNING_KEY) !== LICENSE_PUBLIC) return 'not_the_live_license_key';
    return null;
}

// { ledger, open, refused }: whose purchases this site may finish ("test",
// "live" or null), whether it may start new ones, and why the live switch did
// not start.
function creditMode(env = process.env) {
    if (env.CADENCE_CREDITS === 'test' && env.VERCEL_ENV !== 'production') return { ledger: 'test', open: true, refused: null };
    const why = mixed(env);
    const on = env.CADENCE_CREDITS === 'live';
    return { ledger: why ? null : 'live', open: on && !why, refused: on ? why : null };
}

// What is signed for one ledger never verifies in the other.
const signingDomain = () => (creditMode().ledger === 'live' ? 'cadence:live:' : 'cadence:preview:');

module.exports = { creditMode, signingDomain, useLicensePublic, LIVE_RELAY };
