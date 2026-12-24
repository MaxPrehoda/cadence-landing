// Live credits start with one explicit switch and only among live settings.
// Switched off, nothing new is sold, and what was paid is still finished.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { install, call, signedEvent } from './mocks.mjs';

const require = createRequire(import.meta.url);
const key = 'CAD-AAAA-BBBB-CCCC-DDDD';
const RELAY = 'https://cadence-relay-pi.vercel.app';
const SECRET = 'x'.repeat(32);
const nonce = '0b6d2a4e-6f0e-4c1b-9a59-2f4e1c8b7d3a';
const NAMES = ['VERCEL_ENV', 'CADENCE_CREDITS', 'CADENCE_CREDITS_RELAY', 'CADENCE_CREDITS_SECRET', 'CADENCE_PRO_CREDIT_MICROS',
    'CADENCE_PRO_CREDIT_YEARLY', 'CADENCE_TEST_KV_URL', 'CADENCE_TEST_KV_TOKEN', 'CADENCE_LICENSE_TEST_KEY', 'VERCEL_URL',
    'KV_URL', 'REDIS_URL', 'UPSTASH_REDIS_REST_URL'];
const now = () => Math.floor(Date.now() / 1000);
let world, mode, billing, credits, checkout, webhook, entitlement, license, lid, deliveries, relayDown;

beforeEach(async () => {
    world = install();
    for (const name of NAMES) delete process.env[name];
    for (const k of Object.keys(require.cache)) if (k.includes('/api/')) delete require.cache[k];
    Object.assign(process.env, { VERCEL_ENV: 'production', CADENCE_CREDITS: 'live', STRIPE_SECRET_KEY: 'sk_live_x',
        CADENCE_CREDITS_RELAY: RELAY, CADENCE_CREDITS_SECRET: SECRET, CADENCE_TESTFLIGHT_URL: 'https://testflight.apple.com/join/x' });
    mode = require('../api/_creditmode.js');
    mode.useLicensePublic(world.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex'));
    billing = require('../api/_billing.js');
    credits = require('../api/_credits.js');
    checkout = require('../api/credits-checkout.js');
    webhook = require('../api/stripe-webhook.js');
    entitlement = require('../api/credit-entitlement.js');
    license = require('../api/license.js');
    lid = billing.licenseId(key);
    await billing.setLicense(key, { plan: 'monthly', customer: 'cus_live', subscription: 'sub_live', status: 'active', period_end: now() + 20 * 86400 });
    deliveries = [];
    relayDown = false;
    const fake = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
        if (String(url) !== RELAY + '/api/credits/payment') return fake(url, init);
        deliveries.push({ ...JSON.parse(init.body), time: init.headers['x-credits-time'], signature: init.headers['x-credits-signature'], body: init.body });
        return Response.json({ ok: !relayDown }, { status: relayDown ? 503 : 200 });
    };
});

const buy = (n = 1) => call(checkout, { method: 'POST', body: { key, kind: 'topup', consent: true, request_id: 'live_request_000' + n } });
const event = (type, obj) => call(webhook, signedEvent(type, obj));
const pages = () => Object.values(world.stripe.sessions);
// The person pays on Stripe's page.
function pay(session, id = 'pi_live') {
    Object.assign(session, { status: 'complete', payment_status: 'paid', customer: 'cus_live', livemode: true, payment_intent: id });
    return world.stripe.payment_intents[id] = { id, object: 'payment_intent', livemode: true, status: 'succeeded', currency: 'usd',
        customer: 'cus_live', amount_received: 1000, metadata: session.metadata };
}
const plain = ({ time, signature, body, ...receipt }) => receipt;

test('one switch among live settings starts live credits', async () => {
    assert.deepEqual(mode.creditMode(), { ledger: 'live', open: true, refused: null });
    const offer = await call(checkout);
    assert.deepEqual([offer.status, offer.body], [200, { kind: 'topup', price_cents: 1000, grant_micros: 6900000 }]);
});

for (const value of [undefined, '', 'off', 'Live', ' live', 'live ', 'true', '1', 'on'])
    test(`CADENCE_CREDITS ${JSON.stringify(value)} sells nothing`, async () => {
        if (value === undefined) delete process.env.CADENCE_CREDITS; else process.env.CADENCE_CREDITS = value;
        assert.deepEqual(mode.creditMode(), { ledger: 'live', open: false, refused: null });
        assert.equal((await buy()).status, 404);
        assert.equal(world.stripe.calls.length, 0);
    });

const otherKey = () => crypto.generateKeyPairSync('ed25519').privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64');
for (const [name, change, reason] of [
    ['a preview', { VERCEL_ENV: 'preview' }, 'not_production'],
    ['a test store beside the live one', { CADENCE_TEST_KV_URL: 'https://test-kv.test' }, 'test_setting CADENCE_TEST_KV_URL'],
    ['a test license key', { CADENCE_LICENSE_TEST_KEY: 'a' }, 'test_setting CADENCE_LICENSE_TEST_KEY'],
    ['a yearly allowance in test', { CADENCE_PRO_CREDIT_YEARLY: 'test' }, 'test_setting CADENCE_PRO_CREDIT_YEARLY'],
    ['a Stripe test key', { STRIPE_SECRET_KEY: 'sk_test_x' }, 'test_setting STRIPE_SECRET_KEY'],
    ['a restricted Stripe test key', { STRIPE_SECRET_KEY: 'rk_test_x' }, 'test_setting STRIPE_SECRET_KEY'],
    ['no Stripe key', { STRIPE_SECRET_KEY: '' }, 'missing STRIPE_SECRET_KEY'],
    ['no store', { KV_REST_API_URL: '' }, 'missing store'],
    ['a test relay', { CADENCE_CREDITS_RELAY: 'https://cadence-relay-test.vercel.app' }, 'not_the_live_relay'],
    ['a short secret', { CADENCE_CREDITS_SECRET: 'short' }, 'missing CADENCE_CREDITS_SECRET'],
    ['another license key', { CADENCE_LICENSE_SIGNING_KEY: otherKey() }, 'not_the_live_license_key'],
    ['a broken license key', { CADENCE_LICENSE_SIGNING_KEY: 'x' }, 'not_the_live_license_key'],
]) test(`live credits with ${name} refuse and say why`, async t => {
    Object.assign(process.env, change);
    const log = t.mock.method(console, 'error', () => {});
    assert.deepEqual(mode.creditMode(), { ledger: null, open: false, refused: reason });
    const answer = await buy();
    assert.deepEqual([answer.status, answer.body], [503, { error: 'credits_refused', reason }]);
    assert.equal(log.mock.callCount(), 1);
    assert.equal(world.stripe.calls.length, 0);
});

test('the test switch does nothing in production', async () => {
    process.env.CADENCE_CREDITS = 'test';
    assert.deepEqual(mode.creditMode(), { ledger: null, open: false, refused: null });
    assert.equal((await buy()).status, 404);
});

test('a store that says it is a test one sells nothing and takes no payment', async t => {
    const intent = (await buy(), pay(pages()[0]));
    // A new instance asks the store again.
    for (const k of Object.keys(require.cache)) if (k.includes('/api/') && !k.includes('_creditmode')) delete require.cache[k];
    t.mock.method(console, 'error', () => {});
    for (const mark of ['yes', 'no', '']) {
        world.liveMark = mark;
        const answer = await call(require('../api/credits-checkout.js'));
        assert.deepEqual([answer.status, answer.body.reason], [503, 'test_store'], mark);
    }
    assert.equal((await call(require('../api/stripe-webhook.js'), signedEvent('payment_intent.succeeded', intent))).status, 500);
    assert.equal(deliveries.length, 0);
});

test('a live top-up is sold, delivered once per payment and taken back, under live names only', async () => {
    assert.equal((await buy()).status, 200);
    const [session] = pages();
    assert.match(session.id, /^cs_live_/);
    assert.equal(session.metadata.product, 'cadence-credits-v1');
    assert.equal(session.request.success_url, 'https://www.cadencevoice.ai/pro/credits?paid=1');
    assert.equal((await buy(2)).body.url, session.url);
    const paid = pay(session);
    for (let i = 0; i < 2; i++) assert.equal((await event('payment_intent.succeeded', paid)).status, 200);
    assert.deepEqual((await buy()).body, { error: 'checkout_paid' });
    assert.equal((await event('charge.refunded', { livemode: true, payment_intent: paid.id, amount_refunded: 500 })).status, 200);
    const receipt = { license_id: lid, payment_id: paid.id, kind: 'topup', expires_at: null, grant_micros: 6900000, reversed_micros: 0 };
    assert.deepEqual(deliveries.map(plain), [receipt, receipt, { ...receipt, reversed_micros: 3450000 }]);
    // Signed as live: exactly what the relay checks (cadence-relay/routes/credits.js).
    for (const { time, signature, body } of deliveries) assert.equal(signature,
        crypto.createHmac('sha256', SECRET).update('cadence:live:credit-payment:v1:' + time + '.' + body).digest('hex'));
    assert.deepEqual([...world.kv.keys()].filter(name => name.startsWith('credits:') && !name.startsWith('credits:live:')), []);
    assert.deepEqual([...new Set(world.stores)], ['kv.test']);
});

test('switched off, a page already open can still be paid, credited and refunded', async () => {
    await buy();
    delete process.env.CADENCE_CREDITS;
    assert.equal((await buy(2)).status, 404);
    const paid = pay(pages()[0]);
    assert.equal((await event('payment_intent.succeeded', paid)).status, 200);
    assert.equal((await event('charge.refunded', { livemode: true, payment_intent: paid.id, amount_refunded: 1000 })).status, 200);
    assert.deepEqual(deliveries.map(d => d.reversed_micros), [0, 6900000]);
});

test('test purchases, unpaid money and the old monthly add-on fund nothing live', async t => {
    t.mock.method(console, 'error', () => {});
    await buy();
    const paid = pay(pages()[0]);
    for (const change of [{ livemode: false }, { amount_received: 1 }, { currency: 'eur' }, { status: 'processing' },
        { metadata: { ...paid.metadata, product: 'cadence-credits-test-v1' } }, { metadata: { ...paid.metadata, kind: 'monthly' } },
        { metadata: { ...paid.metadata, lid: 'f'.repeat(16) } }, { customer: 'cus_other' }, { id: 'pi_other' }])
        assert.equal((await event('payment_intent.succeeded', { ...paid, ...change })).status, 500, JSON.stringify(change));
    assert.equal(deliveries.length, 0);
});

const periodEnd = () => Number(world.kv.get('lic:' + key).get('period_end'));
function subscribed(livemode) {
    const end = periodEnd(), price = { id: 'price_monthly' };
    world.kv.set('lic:sub:sub_live', key);
    world.stripe.subscriptions.sub_live = { id: 'sub_live', customer: 'cus_live', livemode, status: 'active', current_period_end: end,
        latest_invoice: 'in_live', items: { data: [{ price }] } };
    world.stripe.invoices.in_live = { id: 'in_live', pi: 'pi_pro', customer: 'cus_live', livemode, status: 'paid', currency: 'usd', amount_paid: 2000,
        subscription: 'sub_live', lines: { data: [{ amount: 2000, period: { start: now() - 3600, end }, price }] } };
    world.stripe.payment_intents.pi_pro = { id: 'pi_pro', livemode, metadata: {} };
}
const claims = async () => JSON.parse(Buffer.from((await call(license, { method: 'POST', body: { key } })).body.token.split('.')[0], 'base64url'));

test('paid live Pro includes its monthly credits, and none when switched off or paid in test', async () => {
    process.env.CADENCE_PRO_CREDIT_MICROS = '5000000';
    subscribed(true);
    assert.equal((await claims()).ai_micros, 5000000);
    assert.equal(world.kv.get('lic:lid:' + lid), key);
    subscribed(false);
    assert.equal((await claims()).ai_micros, undefined);
    subscribed(true);
    delete process.env.CADENCE_CREDITS;
    assert.equal((await claims()).ai_micros, undefined);
});

test('the entitlement answer is asked for and signed under live names', async () => {
    world.kv.set('lic:lid:' + lid, key);
    const ask = domain => {
        const raw = JSON.stringify({ license_id: lid, nonce, action: 'hold' }), time = String(Date.now());
        return call(entitlement, { method: 'POST', raw, headers: { 'x-credits-time': time, 'x-credits-signature':
            crypto.createHmac('sha256', SECRET).update(domain + 'credit-entitlement-query:v1:' + time + '.' + raw).digest('hex') } });
    };
    assert.equal((await ask('cadence:preview:')).status, 401);
    const { status, body } = await ask('cadence:live:');
    assert.equal(status, 200);
    const verifies = domain => crypto.verify(null, Buffer.from(domain + 'credit-entitlement:v1:' + body.statement), world.publicKey, Buffer.from(body.signature, 'base64url'));
    assert.deepEqual([verifies('cadence:live:'), verifies('cadence:preview:')], [true, false]);
    // Switched off on the site, credits already bought can still be used.
    delete process.env.CADENCE_CREDITS;
    assert.equal((await ask('cadence:live:')).status, 200);
    // Without the live settings there is nothing to answer for.
    process.env.CADENCE_CREDITS_RELAY = '';
    assert.equal((await ask('cadence:live:')).status, 404);
});

const refundPro = () => event('charge.refunded', { livemode: true, refunded: true, payment_intent: 'pi_pro', amount_refunded: 2000 });

test('a refunded Pro is ended and its subscription cancelled even while the relay is away, and the relay hears it later', async t => {
    t.mock.method(console, 'error', () => {});
    subscribed(true);
    relayDown = true;
    assert.equal((await refundPro()).status, 500);
    assert.equal((await billing.getLicense(key)).status, 'revoked');
    assert.equal(world.stripe.subscriptions.sub_live.status, 'canceled');
    relayDown = false;
    assert.equal((await refundPro()).status, 200);
    const { time, signature, body, ...told } = deliveries.at(-1);
    assert.deepEqual(told, { kind: 'revoke_pro', license_id: lid });
    assert.ok(crypto.verify(null, Buffer.from('cadence:live:revoke-pro:v1:' + lid + ':' + time), world.publicKey, Buffer.from(signature, 'base64url')));
});

test('a refund among wrong credit settings is told to Stripe as not done, so the grant is taken back later', async t => {
    t.mock.method(console, 'error', () => {});
    subscribed(true);
    process.env.CADENCE_CREDITS_RELAY = 'https://other-relay.test';
    assert.equal((await refundPro()).status, 500);
    assert.deepEqual(deliveries, []);
    process.env.CADENCE_CREDITS_RELAY = RELAY;
    assert.equal((await refundPro()).status, 200);
    assert.deepEqual(deliveries.map(({ kind, license_id }) => ({ kind, license_id })), [{ kind: 'revoke_pro', license_id: lid }]);
});

test('production as it is today, without any credit setting, refunds Pro and tells no relay', async () => {
    for (const name of ['CADENCE_CREDITS', 'CADENCE_CREDITS_RELAY', 'CADENCE_CREDITS_SECRET']) delete process.env[name];
    subscribed(true);
    assert.equal((await refundPro()).status, 200);
    assert.equal(world.stripe.subscriptions.sub_live.status, 'canceled');
    assert.equal(deliveries.length, 0);
    assert.equal((await buy()).status, 404);
});
