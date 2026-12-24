// A phone with every Mac off: what the site tells the relay about its
// license, its payment page, and the emailed code. Stripe, the store and the
// mail are stand-ins (mocks.mjs).
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { install, call } from './mocks.mjs';

const require = createRequire(import.meta.url);
const SECRET = 'x'.repeat(32);
const key = 'CAD-AAAA-BBBB-CCCC-DDDD';
const email = 'person@example.com';
const pass = 'ab'.repeat(32);
let world, billing, lid, license, checkout, code;

beforeEach(async () => {
    world = install();
    for (const k of Object.keys(require.cache)) if (k.includes('/api/')) delete require.cache[k];
    Object.assign(process.env, { CADENCE_CREDITS: 'test', VERCEL_ENV: 'preview', CADENCE_CREDITS_SECRET: SECRET,
        CADENCE_CREDITS_RELAY: 'https://relay.test', RESEND_API_KEY: 'fake' });
    billing = require('../api/_billing.js');
    license = require('../api/phone-license.js');
    checkout = require('../api/credits-checkout.js');
    code = require('../api/phone-code.js');
    lid = billing.licenseId(key);
    await billing.setLicense(key, { plan: 'monthly', customer: 'cus_test', subscription: 'sub_test', email,
        status: 'active', period_end: Math.floor(Date.now() / 1000) + 20 * 86400 });
    world.kv.set('lic:lid:' + lid, key);
    world.kv.set('lic:email:' + crypto.createHash('sha256').update(email).digest('hex'), new Set([key]));
});

function signed(handler, what, input, { secret = SECRET, time = String(Date.now()) } = {}) {
    const raw = JSON.stringify(input);
    const signature = crypto.createHmac('sha256', secret).update(`cadence:preview:${what}:v1:${time}.${raw}`).digest('hex');
    return call(handler, { method: 'POST', raw, headers: { 'x-credits-time': time, 'x-credits-signature': signature } });
}
const claims = (token) => {
    const [payload, signature] = token.split('.');
    assert.ok(crypto.verify(null, Buffer.from(payload), world.publicKey, Buffer.from(signature, 'base64url')));
    return JSON.parse(Buffer.from(payload, 'base64url'));
};

test('the relay gets the same token a Mac gets, for a license id it signed for', async () => {
    const { status, body } = await signed(license, 'phone-license', { license_id: lid });
    assert.equal(status, 200);
    const phone = claims(body.token);
    const mac = claims((await call(require('../api/license.js'), { method: 'POST', body: { key } })).body.token);
    assert.deepEqual({ ...phone, iat: 0, exp: 0 }, { ...mac, iat: 0, exp: 0 });
    assert.ok(!JSON.stringify(body).includes(key));
});

test('no answer without the right signature, and none for a license that is not a paid Pro', async () => {
    assert.equal((await call(license, { method: 'POST', raw: JSON.stringify({ license_id: lid }) })).status, 401);
    assert.equal((await signed(license, 'phone-license', { license_id: lid }, { secret: 'y'.repeat(32) })).status, 401);
    assert.equal((await signed(license, 'phone-license', { license_id: lid }, { time: String(Date.now() - 120000) })).status, 401);
    assert.equal((await signed(license, 'credit-entitlement-query', { license_id: lid })).status, 401, 'signed for something else');
    assert.equal((await signed(license, 'phone-license', { license_id: 'f'.repeat(16) })).status, 404);
    for (const fields of [{ status: 'revoked' }, { status: 'past_due' }, { status: 'active', plan: 'trial' }, { plan: 'plus_monthly' }]) {
        await billing.setLicense(key, fields);
        assert.equal((await signed(license, 'phone-license', { license_id: lid })).status, 402, JSON.stringify(fields));
    }
});

test('a phone gets the payment page of its license, the same one its Mac has open', async () => {
    const ask = (request_id, how) => signed(checkout, 'credits-checkout', { license_id: lid, kind: 'topup', request_id, consent: true }, how);
    const phone = await ask('phone_request_0001');
    assert.equal(phone.status, 200);
    const mac = await call(checkout, { method: 'POST', body: { key, kind: 'topup', request_id: 'mac_request_000001', consent: true } });
    assert.equal(mac.body.url, phone.body.url);
    assert.equal(Object.keys(world.stripe.sessions).length, 1);
    assert.equal(Object.values(world.stripe.sessions)[0].metadata.lid, lid);
    assert.equal((await ask('phone_request_0001', { secret: 'y'.repeat(32) })).status, 401);
    assert.equal((await signed(checkout, 'phone-license', { license_id: lid, kind: 'topup', request_id: 'phone_request_0002', consent: true })).status, 401);
    assert.equal((await signed(checkout, 'credits-checkout', { license_id: 'f'.repeat(16), kind: 'topup', request_id: 'phone_request_0002', consent: true })).status, 403);
    assert.equal((await signed(checkout, 'credits-checkout', { key, kind: 'topup', request_id: 'phone_request_0002', consent: true })).status, 400);
});

const send = (address = email) => call(code, { method: 'POST', body: { email: address } });
const type = (digits, more = {}) => call(code, { method: 'POST', body: { email, code: digits, pass_sha256: pass, ...more } });
const mailed = () => /(\d{3}) (\d{3})/.exec(world.emails.at(-1).text).slice(1).join('');

test('the code from the email gives one phone the site\'s word, once', async () => {
    assert.deepEqual((await send(' Person@Example.com ')).body, { ok: true });
    assert.equal(world.emails[0].to, email);
    assert.ok(!world.emails[0].text.includes(key));
    const digits = mailed();
    assert.ok(![...world.kv.values()].some((v) => String(v).includes(digits)), 'only its hash is kept');
    assert.deepEqual((await type(digits === '000000' ? '000001' : '000000')).body, { error: 'wrong_code' });
    world.kv.delete('lic:lid:' + lid);
    const { status, body } = await type(digits.slice(0, 3) + ' ' + digits.slice(3));
    assert.equal(status, 200);
    const [statement, signature] = body.grant.split('.');
    assert.ok(crypto.verify(null, Buffer.from('cadence:preview:phone-pass:v1:' + statement), world.publicKey, Buffer.from(signature, 'base64url')));
    const grant = JSON.parse(Buffer.from(statement, 'base64url'));
    assert.deepEqual([grant.license_id, grant.pass_sha256, grant.exp - grant.iat], [lid, pass, 300000]);
    assert.equal(world.kv.get('lic:lid:' + lid), key, 'the relay can ask about it now');
    assert.equal((await type(digits)).status, 409, 'used');
});

test('five guesses, then the right code is refused too', async () => {
    await send();
    const digits = mailed();
    const wrong = digits === '000000' ? '000001' : '000000';
    for (let i = 0; i < 5; i++) assert.equal((await type(wrong)).status, 409);
    assert.deepEqual([(await type(digits)).status], [429]);
});

test('the answer to an email never says who is a customer, and only a paid Pro gets a code', async () => {
    const [mine, stranger] = await Promise.all([send(), send('nobody@example.com')]);
    assert.deepEqual([mine.status, mine.body], [stranger.status, stranger.body]);
    assert.equal(world.emails.length, 1);
    await billing.setLicense(key, { plan: 'plus_monthly' });
    assert.deepEqual((await send()).body, { ok: true });
    assert.equal(world.emails.length, 1);
});

test('a code that could not be sent is none of the three a day', async () => {
    world.emailFails = true;
    await Promise.all([send(), send(), send()]);
    world.emailFails = false;
    await Promise.all([send(), send(), send(), send()]);
    assert.equal(world.emails.length, 3);
});

test('three emails a day, and nothing while credits are off', async () => {
    await Promise.all([send(), send(), send(), send()]);
    assert.equal(world.emails.length, 3);
    process.env.CADENCE_CREDITS = '';
    assert.equal((await send()).status, 404);
    assert.equal((await signed(license, 'phone-license', { license_id: lid })).status, 404);
});

test('a lifetime license brings the monthly credits to its Mac and its phone, and none once refunded', async () => {
    process.env.CADENCE_PRO_CREDIT_MICROS = '5000000';
    try {
        await billing.setLicense(key, { plan: 'comp', customer: '', subscription: '', period_end: 0, status: 'active' });
        const mac = () => call(require('../api/license.js'), { method: 'POST', body: { key } });
        for (const { status, body } of [await signed(license, 'phone-license', { license_id: lid }), await mac()]) {
            assert.equal(status, 200);
            const { plan, ai_micros, paid } = claims(body.token);
            assert.deepEqual({ plan, ai_micros, paid }, { plan: 'comp', ai_micros: 5000000, paid: undefined });
        }
        assert.ok(world.stripe.calls.length === 0, 'nothing to ask Stripe');
        await billing.setLicense(key, { status: 'revoked', revoked_reason: 'refunded' });
        assert.equal((await signed(license, 'phone-license', { license_id: lid })).status, 402);
        assert.equal((await mac()).status, 402);
    } finally { delete process.env.CADENCE_PRO_CREDIT_MICROS; }
});

test('a lifetime license made by hand, never refreshed by a Mac, is found once its short id is recorded', async () => {
    const { indexLicenses } = await import('../scripts/license-index.mjs');
    await billing.setLicense(key, { plan: 'comp', customer: '', subscription: '', period_end: 0, session: 'comp' });
    await billing.setLicense('CAD-EEEE-FFFF-GGGG-HHHH', { plan: 'comp', status: 'revoked', session: 'cs_test_1' });
    world.kv.delete('lic:lid:' + lid);
    const ask = () => signed(license, 'phone-license', { license_id: lid });
    assert.equal((await ask()).status, 404);
    const counted = { licenses: 2, lifetime: 1, lifetime_ended: 1, lifetime_from_checkout: 0, missing: 2, missing_lifetime: 1, added: 0 };
    assert.deepEqual(await indexLicenses(), counted);
    assert.equal(world.kv.has('lic:lid:' + lid), false, 'counting changes nothing');
    assert.deepEqual(await indexLicenses(true), { ...counted, added: 2 });
    assert.equal((await ask()).status, 200);
    assert.equal((await signed(license, 'phone-license', { license_id: billing.licenseId('CAD-EEEE-FFFF-GGGG-HHHH') })).status, 402);
    assert.deepEqual(await indexLicenses(true), { ...counted, missing: 0, missing_lifetime: 0 });
    assert.equal((await signed(license, 'phone-license', { license_id: 'f'.repeat(16) })).status, 404, 'a license the store does not hold stays unknown');
});

test('ten codes an hour from one visitor, and what is no address, no code or no pass gets none', async () => {
    const ask = (body, ip) => call(code, { method: 'POST', body, headers: { 'x-forwarded-for': ip } });
    for (const wrong of [undefined, 'person', 'a@b', `${'x'.repeat(60)}@${'y'.repeat(200)}.com`]) assert.equal((await ask({ email: wrong }, '198.51.100.1')).status, 422);
    const asked = await Promise.all(Array.from({ length: 11 }, (_, i) => ask({ email: `nobody${i}@example.com` }, '198.51.100.1')));
    assert.deepEqual(asked.map((r) => r.status).sort(), [...Array(10).fill(200), 429]);
    // Neither of these is a guess: the person still has all five.
    for (let i = 0; i < 6; i++) assert.equal((await ask({ email, code: '12345', pass_sha256: pass }, '198.51.100.2')).status, 409);
    assert.equal((await ask({ email, code: '123456', pass_sha256: 'short' }, '198.51.100.2')).status, 400);
    assert.equal([...world.kv.keys()].filter((k) => k.startsWith('phone:tries:')).length, 0);
    delete process.env.RESEND_API_KEY;
    assert.equal((await ask({ email }, '198.51.100.3')).status, 503);
});
