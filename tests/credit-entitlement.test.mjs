import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { install, call } from './mocks.mjs';

const require = createRequire(import.meta.url);
const SECRET = 'x'.repeat(32);
const DOMAIN = 'cadence:preview:credit-entitlement:v1:';
const QUERY = 'cadence:preview:credit-entitlement-query:v1:';
const key = 'CAD-AAAA-BBBB-CCCC-DDDD';
const nonce = '0b6d2a4e-6f0e-4c1b-9a59-2f4e1c8b7d3a';
let world, billing, endpoint, license, lid;

beforeEach(async () => {
    world = install();
    for (const k of Object.keys(require.cache)) if (k.includes('/api/')) delete require.cache[k];
    Object.assign(process.env, { CADENCE_CREDITS: 'test', VERCEL_ENV: 'preview', CADENCE_CREDITS_SECRET: SECRET });
    billing = require('../api/_billing.js');
    endpoint = require('../api/credit-entitlement.js');
    license = require('../api/license.js');
    lid = billing.licenseId(key);
    await billing.setLicense(key, { plan: 'monthly', customer: 'cus_test', subscription: 'sub_test',
        status: 'active', period_end: Math.floor(Date.now() / 1000) + 20 * 86400 });
});

function ask(input = { license_id: lid, nonce, action: 'hold' }, { time = String(Date.now()), secret = SECRET, raw, domain = QUERY } = {}) {
    const body = raw ?? JSON.stringify(input);
    const signature = crypto.createHmac('sha256', secret).update(domain + time + '.' + body).digest('hex');
    return call(endpoint, { method: 'POST', raw: body, headers: { 'x-credits-time': time, 'x-credits-signature': signature } });
}

function verified({ statement, signature }) {
    assert.ok(crypto.verify(null, Buffer.from(DOMAIN + statement), world.publicKey, Buffer.from(signature, 'base64url')));
    return JSON.parse(Buffer.from(statement, 'base64url').toString());
}

const remember = () => world.kv.set('lic:lid:' + lid, key);

test('a paid refresh records which license key a relay id belongs to, only in preview', async () => {
    const refresh = await call(license, { method: 'POST', body: { key } });
    assert.equal(refresh.status, 200);
    assert.equal(world.kv.get('lic:lid:' + lid), key);
    world.kv.delete('lic:lid:' + lid);
    process.env.VERCEL_ENV = 'production';
    assert.equal((await call(license, { method: 'POST', body: { key } })).status, 200);
    assert.equal(world.kv.has('lic:lid:' + lid), false);
});

test('an active monthly subscription gets a signed, nonce-bound, 30-second statement', async () => {
    remember();
    for (const action of ['pro_grant', 'hold', 'read']) {
        const before = Date.now();
        const r = await ask({ license_id: lid, nonce, action });
        assert.equal(r.status, 200);
        assert.equal(r.headers['Cache-Control'], 'no-store');
        const claims = verified(r.body);
        assert.deepEqual({ ...claims, iat: 0, exp: 0 },
            { v: 1, license_id: lid, nonce, action, active: true, revoked: false, iat: 0, exp: 0 });
        assert.ok(claims.iat >= before && claims.iat <= Date.now());
        assert.equal(claims.exp - claims.iat, 30_000);
    }
});

test('the statement cannot verify as a license token or a revocation', async () => {
    remember();
    const { body } = await ask();
    const signature = Buffer.from(body.signature, 'base64url');
    assert.equal(crypto.verify(null, Buffer.from(body.statement), world.publicKey, signature), false);
    assert.equal(crypto.verify(null, Buffer.from('cadence:preview:revoke-pro:v1:' + body.statement), world.publicKey, signature), false);
});

for (const [name, fields, revoked] of [
    ['a refunded license', { status: 'revoked', revoked_reason: 'refunded' }, true],
    ['a lost dispute', { status: 'revoked', revoked_reason: 'disputed' }, true],
    ['a late payment inside its grace days', { status: 'past_due' }, false],
    ['Plus', { plan: 'plus_monthly' }, false],
    ['a trial', { plan: 'trial', subscription: '' }, false],
    ['a refunded lifetime license', { plan: 'comp', subscription: '', status: 'revoked', revoked_reason: 'refunded' }, true],
    ['a cancelled subscription', { status: 'canceled' }, false],
]) {
    test(`${name} is answered, signed, as not entitled${revoked ? ' and revoked' : ''}`, async () => {
        remember();
        await billing.setLicense(key, fields);
        const r = await ask();
        assert.equal(r.status, 200);
        const claims = verified(r.body);
        assert.equal(claims.active, false);
        assert.equal(claims.revoked, revoked);
    });
}

test('when Stripe cannot confirm a stale paid period, there is no answer to sign', async () => {
    remember();
    await billing.setLicense(key, { period_end: Math.floor(Date.now() / 1000) - 5 * 86400 });
    world.stripe.refuse = () => ({ status: 500, message: 'down' });
    const r = await ask();
    assert.equal(r.status, 503);
    assert.equal(r.body.signature, undefined);
});

test('an unknown relay id, or an index pointing at another license, gets no statement', async () => {
    assert.equal((await ask()).status, 404);
    world.kv.set('lic:lid:' + lid, 'CAD-ZZZZ-ZZZZ-ZZZZ-ZZZZ');
    assert.equal((await ask()).status, 404);
});

test('only the relay holding the shared secret, with a current time, is answered', async () => {
    remember();
    assert.equal((await ask(undefined, { secret: 'y'.repeat(32) })).status, 401);
    // A MAC in the credit-delivery framing (no query domain) is not a query.
    assert.equal((await ask(undefined, { domain: '' })).status, 401);
    assert.equal((await ask(undefined, { time: String(Date.now() - 61_000) })).status, 401);
    assert.equal((await ask(undefined, { time: String(Date.now() + 61_000) })).status, 401);
    const raw = JSON.stringify({ license_id: lid, nonce, action: 'hold' });
    const r = await call(endpoint, { method: 'POST', raw, headers: { 'x-credits-time': String(Date.now()) } });
    assert.equal(r.status, 401);
    // A signature over a different body does not carry over.
    const time = String(Date.now());
    const other = crypto.createHmac('sha256', SECRET).update(QUERY + time + '.' + raw.replace('hold', 'read')).digest('hex');
    assert.equal((await call(endpoint, { method: 'POST', raw, headers: { 'x-credits-time': time, 'x-credits-signature': other } })).status, 401);
});

test('malformed questions are refused before any lookup', async () => {
    remember();
    for (const input of [
        { license_id: lid, nonce, action: 'settle' },
        { license_id: lid.toUpperCase(), nonce, action: 'hold' },
        { license_id: lid, nonce: 'short', action: 'hold' },
        { license_id: lid, nonce, action: 'hold', extra: 1 },
    ]) assert.equal((await ask(input)).status, 400);
    assert.equal((await ask(undefined, { raw: '[' })).status, 400);
    assert.equal((await ask(undefined, { raw: 'x'.repeat(2000) })).status, 413);
});

test('off unless preview credits and the shared secret are configured', async () => {
    remember();
    for (const change of [{ VERCEL_ENV: 'production' }, { CADENCE_CREDITS: '' }, { CADENCE_CREDITS_SECRET: 'short' }]) {
        const saved = { ...process.env };
        Object.assign(process.env, change);
        assert.equal((await ask()).status, 404);
        Object.assign(process.env, saved);
    }
    assert.equal((await call(endpoint, { method: 'GET' })).status, 405);
});

test('a lifetime license is entitled, without a subscription', async () => {
    remember();
    await billing.setLicense(key, { plan: 'comp', subscription: '', customer: '', period_end: 0 });
    const claims = verified((await ask()).body);
    assert.equal(claims.active, true);
    assert.equal(claims.revoked, false);
});
