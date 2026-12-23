import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { install, call, signedEvent } from './mocks.mjs';
import checkout from '../api/credits-checkout.js';
import webhook from '../api/stripe-webhook.js';
import billing from '../api/_billing.js';
import credits from '../api/_credits.js';

const key = 'CAD-AAAA-BBBB-CCCC-DDDD';
const lid = billing.licenseId(key);
const request_id = 'fixture_request_01';
const body = { key, kind: 'topup', consent: true, request_id };
const metadata = { product: credits.PRODUCTS.test, kind: 'topup', lid, request_id };
const pi = { customer: 'cus_test', id: 'pi_test', object: 'payment_intent', livemode: false, status: 'succeeded',
    currency: 'usd', amount_received: 1000, metadata };
const invoice = { customer: 'cus_test', id: 'in_test', object: 'invoice', livemode: false, status: 'paid',
    parent: { subscription_details: { subscription: 'sub_fixture', metadata: { ...metadata, kind: 'monthly' } } },
    currency: 'usd', amount_paid: 1000, lines: { data: [{ amount: 1000, period: { start: 1900000000, end: 1902600000 } }] } };
let world, deliveries, outage;

beforeEach(async () => {
    world = install();
    Object.assign(process.env, { CADENCE_CREDITS: 'test', VERCEL_ENV: 'preview',
        CADENCE_CREDITS_RELAY: 'https://relay.test', CADENCE_CREDITS_SECRET: 'x'.repeat(32) });
    await billing.setLicense(key, { plan: 'monthly', customer: 'cus_test', status: 'active', period_end: 2100000000 });
    deliveries = [];
    outage = false;
    const fake = global.fetch;
    global.fetch = async (url, init) => {
        if (url !== 'https://relay.test/api/credits/payment') return fake(url, init);
        const time = init.headers['x-credits-time'];
        assert.equal(init.headers['x-credits-signature'], createHmac('sha256', 'x'.repeat(32))
            .update(time + '.' + init.body).digest('hex'));
        deliveries.push(JSON.parse(init.body));
        return Response.json({ ok: !outage }, { status: outage ? 503 : 200 });
    };
});
const buy = overrides => call(checkout, { method: 'POST', body: { ...body, ...overrides } });
const event = (type, obj) => call(webhook, signedEvent(type, obj));

async function completed(kind) {
    if (kind === 'monthly') {
        // A previously completed subscription can still send refunds.
        const binding = credits.requestKey(lid, request_id);
        const id = 'cs_test_legacy';
        world.kv.set(binding, JSON.stringify({ kind, customer: 'cus_test' }));
        world.kv.set(binding + ':session', id);
        world.stripe.sessions[id] = { id, mode: 'subscription', metadata: { ...metadata, kind } };
    } else assert.equal((await buy({ kind })).status, 200);
    return Object.assign(Object.values(world.stripe.sessions)[0], {
        customer: 'cus_test', livemode: false, status: 'complete',
        payment_intent: kind === 'topup' ? pi.id : null,
        subscription: kind === 'monthly' ? 'sub_fixture' : null,
    });
}

test('explicit consent, active Pro, test credentials and preview required', async () => {
    assert.equal((await buy({ consent: false })).status, 400);
    for (const fields of [{ plan: 'trial' }, { plan: 'comp', status: 'revoked' }]) {
        await billing.setLicense(key, fields);
        assert.equal((await buy()).status, 403);
    }
    process.env.VERCEL_ENV = 'production';
    assert.equal((await buy()).status, 404);
    process.env.VERCEL_ENV = 'preview';
    process.env.STRIPE_SECRET_KEY = 'sk_live_fixture';
    assert.equal((await buy()).status, 404);
    assert.equal(world.stripe.calls.length, 0);
});

test('the offer is public, matches what is charged and granted, and is off with credits', async () => {
    const offer = await call(checkout);
    assert.equal(offer.status, 200);
    assert.deepEqual(offer.body, { kind: 'topup', price_cents: 1000, grant_micros: 6900000 });
    assert.equal(world.stripe.calls.length, 0);
    await completed('topup');
    await event('payment_intent.succeeded', pi);
    assert.equal(Object.values(world.stripe.sessions)[0].request['line_items[0][price_data][unit_amount]'], String(offer.body.price_cents));
    assert.equal(deliveries[0].grant_micros, offer.body.grant_micros);
    process.env.CADENCE_CREDITS = '';
    const off = await call(checkout);
    assert.deepEqual([off.status, off.body], [404, { error: 'disabled' }]);
});

test('only one-time top-ups can open Checkout, using an opaque license ID', async () => {
    assert.equal((await buy({ amount: 1 })).status, 200);
    assert.equal((await buy({ kind: 'monthly', request_id: 'fixture_request_02' })).status, 400);
    assert.equal((await buy({ kind: 'monthly', request_id: 'fixture_request_03' })).status, 400);
    const [one] = Object.values(world.stripe.sessions);
    assert.equal(Object.keys(world.stripe.sessions).length, 1);
    assert.equal(one.request['line_items[0][price_data][unit_amount]'], '1000');
    assert.equal(one.request['payment_intent_data[metadata][lid]'], lid);
    assert.equal(one.request['branding_settings[display_name]'], 'Cadence');
    assert.equal(one.mode, 'payment');
    assert.doesNotMatch(JSON.stringify(one.request), /recurring|subscription_data/);
    assert.ok(!JSON.stringify(world.stripe.sessions).includes(key));
    assert.equal(deliveries.length, 0);
});

test('unsigned, unpaid, wrong amount and live events cannot fund use', async () => {
    const forged = signedEvent('payment_intent.succeeded', pi);
    forged.raw += ' ';
    assert.equal((await call(webhook, forged)).status, 400);
    await event('checkout.session.completed', { ...pi, payment_status: 'unpaid' });
    await event('payment_intent.succeeded', { ...pi, livemode: true });
    assert.equal((await event('payment_intent.succeeded', { ...pi, amount_received: 1 })).status, 500);
    assert.equal(deliveries.length, 0);
});

test('relay outage returns retryable failure, same intent has stable receipt across event IDs', async () => {
    await completed('topup');
    outage = true;
    assert.equal((await event('payment_intent.succeeded', pi)).status, 500);
    outage = false;
    assert.equal((await event('payment_intent.succeeded', pi)).status, 200);
    assert.deepEqual(deliveries[0], deliveries[1]);
    assert.deepEqual(deliveries[1], { license_id: lid, payment_id: pi.id, kind: 'topup',
        expires_at: null, grant_micros: 6900000, reversed_micros: 0 });
});

test('recurring receipt uses line period, refund and dispute target the same invoice', async () => {
    await completed('monthly');
    world.stripe.payment_intents.pi_test = { ...pi, metadata: {}, invoice: invoice.id };
    world.stripe.invoices[invoice.id] = invoice;
    assert.equal((await event('invoice.paid', invoice)).status, 200);
    await event('charge.refunded', { livemode: false, payment_intent: pi.id, amount_refunded: 250 });
    await event('charge.dispute.created', { livemode: false, payment_intent: pi.id });
    assert.deepEqual(deliveries.map(d => d.payment_id), [invoice.id, invoice.id, invoice.id]);
    assert.equal(deliveries[0].expires_at, 1902600000000);
    assert.deepEqual(deliveries.map(d => d.reversed_micros), [0, 1725000, 6900000]);
    assert.equal((await billing.getLicense(key)).status, 'active');
});

// Synthetic fee assumptions only. All amounts are integer USD micros.
// The shared service cost includes the face value of any included AI grant.
function feeFixture(gross, serviceCost, inference, recurring, pooled = true) {
    const card = 300_000 + Math.ceil(gross * (recurring ? 360 : 290) / 10_000);
    const funding = Math.max(pooled ? 0 : 800_000, Math.ceil(inference * 550 / 10_000));
    const retained = gross - card - serviceCost - funding;
    return { card, funding, retained, meetsQuarter: 4 * retained >= gross };
}

test('a $10 top-up keeps 25% after Stripe when the vendors are paid directly', t => {
    // Max, 2026-12-21: $10 buys $6.90, which leaves $2.51 after Stripe's $0.59.
    // Cadence pays each vendor with its own key, so there is no reseller's funding fee.
    const gross = credits.PRICE_CENTS * 10_000, usage = credits.GRANT;
    assert.deepEqual([gross, usage], [10_000_000, 6_900_000]);
    const { card, retained: afterFunding, funding } = feeFixture(gross, usage, usage, false);
    const retained = afterFunding + funding;
    assert.deepEqual([card, retained], [590_000, 2_510_000]);
    assert.ok(4 * retained >= gross);
    // The most $10 can buy at that margin is $6.91.
    assert.ok(4 * (retained - 10_000) >= gross);
    assert.ok(4 * (retained - 10_001) < gross);
    // Through a reseller that takes 5.5%, the same top-up would fall short of 25%.
    assert.deepEqual([afterFunding, 4 * afterFunding >= gross], [2_130_500, false]);
    t.diagnostic(JSON.stringify({ gross, usage, card, retained, throughReseller: afterFunding }));
});

test('$20 Pro includes the fixture grant once inside the shared $13 cap', t => {
    const gross = 20_000_000;
    const cap = 13_000_000;
    const grant = 100_000; // Same synthetic input as tests/pro-credits.mjs. No default allowance.
    const result = feeFixture(gross, cap, grant, true);
    assert.deepEqual(result, { card: 1_020_000, funding: 5_500, retained: 5_974_500, meetsQuarter: true });
    const otherAtTarget = 13_980_000 - grant - result.funding;
    assert.equal(feeFixture(gross, otherAtTarget + grant, grant, true).retained, 5_000_000);
    assert.equal(feeFixture(gross, otherAtTarget + grant + 1, grant, true).meetsQuarter, false);
    t.diagnostic(JSON.stringify({ product: 'Pro monthly fixture', gross, cap, grant, ...result }));
});

test('$200 annual fixture cannot inherit the monthly margin at twelve full caps', t => {
    const gross = 200_000_000;
    const result = feeFixture(gross, 12 * 13_000_000, 12 * 100_000, true);
    assert.deepEqual(result, { card: 7_500_000, funding: 66_000, retained: 36_434_000, meetsQuarter: false });
    t.diagnostic(JSON.stringify({ product: 'annual sensitivity only', gross, ...result }));
});

test('legacy monthly binding cannot reopen or be converted to a top-up', async () => {
    await completed('monthly');
    assert.equal((await buy({ kind: 'monthly' })).status, 400);
    assert.equal((await buy()).status, 409);
    assert.equal(world.stripe.calls.length, 0);
});

test('top-up reuses the original session beyond Stripe retention', async t => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 19) });
    const first = await buy();
    assert.equal(first.status, 200);
    assert.equal((await buy({ kind: 'monthly' })).status, 400);
    assert.deepEqual((await buy()).body, first.body);
    const session = Object.values(world.stripe.sessions)[0];
    session.status = 'complete';
    session.payment_status = 'paid';
    t.mock.timers.tick(25 * 3600000);
    // The app tells a paid checkout from one that can no longer be paid.
    for (const [status, error] of [['complete', 'checkout_paid'], ['expired', 'checkout_expired'], ['other', 'checkout_closed']]) {
        session.status = status;
        const again = await buy();
        assert.deepEqual([again.status, again.body], [409, { error }]);
    }
    assert.equal(Object.keys(world.stripe.sessions).length, 1);
});

test('Stripe sends the person to the credits page: this test site in a preview, www otherwise', async t => {
    const env = { ...process.env };
    t.after(() => { process.env = env; });
    let n = 0;
    for (const [name, host] of [['cadence-landing-test-abc-defy.vercel.app', 'https://cadence-landing-test-abc-defy.vercel.app'],
        ['evil.example/x', 'https://www.cadencevoice.ai'], ['', 'https://www.cadencevoice.ai']]) {
        process.env.VERCEL_URL = name;
        assert.equal((await buy({ request_id: 'return-page-0123456789-' + ++n })).status, 200);
        const made = Object.values(world.stripe.sessions).at(-1);
        assert.equal(made.request.success_url, host + '/pro/credits?paid=1');
        assert.equal(made.request.cancel_url, host + '/pro/credits');
        made.status = 'complete';
    }
    assert.equal(Object.keys(world.stripe.sessions).length, 3);
});

const mac = n => ({ request_id: 'computer_request_' + n });
const pages = () => Object.values(world.stripe.sessions);

test('two computers on one license share one payment page, and both hear that it was paid', async () => {
    const one = await buy(mac(1));
    const two = await buy(mac(2));
    assert.equal(one.status, 200);
    assert.deepEqual([two.status, two.body], [200, one.body]);
    assert.equal(pages().length, 1);
    pages()[0].status = 'complete';
    for (const n of [1, 2]) assert.deepEqual((await buy(mac(n))).body, { error: 'checkout_paid' });
    // A new purchase after that is a page of its own.
    const three = await buy(mac(3));
    assert.equal(three.status, 200);
    assert.notEqual(three.body.url, one.body.url);
    assert.equal(pages().length, 2);
});

test('an expired page is replaced once, however many computers ask at the same time', async () => {
    assert.equal((await buy(mac(1))).status, 200);
    pages()[0].status = 'expired';
    const answers = await Promise.all([2, 3, 4, 5].map(n => buy(mac(n))));
    assert.equal(pages().filter(s => s.status === 'open').length, 1);
    const { url } = pages().at(-1);
    for (const a of answers) assert.ok(a.status === 200 ? a.body.url === url : a.body.error === 'checkout_in_progress');
});

test('two computers asking for the first page at the same time open one', async () => {
    const answers = await Promise.all([1, 2, 3].map(n => buy(mac(n))));
    assert.equal(pages().length, 1);
    assert.ok(answers.some(a => a.status === 200));
    for (const a of answers) assert.ok(a.status === 200 || a.body.error === 'checkout_in_progress');
});

test('a page that failed to open holds up another computer for 30 seconds, then gives way', async t => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
    world.stripe.refuse = ({ method }) => method === 'POST' && { status: 500, message: 'down' };
    assert.equal((await buy(mac(1))).status, 503);
    world.stripe.refuse = null;
    assert.deepEqual((await buy(mac(2))).body, { error: 'checkout_in_progress' });
    t.mock.timers.tick(31000);
    const two = await buy(mac(2));
    assert.equal(two.status, 200);
    // The first computer's retry gets that page, not a second one.
    assert.deepEqual((await buy(mac(1))).body, two.body);
    assert.equal(pages().length, 1);
});

test('lost session mapping recovers by metadata, unknown past 23 hours fails closed', async t => {
    t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2026, 11, 19) });
    const first = await buy();
    // The shared Checkout mock does not copy customer into a new session.
    Object.values(world.stripe.sessions)[0].customer = 'cus_test';
    const field = 'credits:test:request:' + lid + ':' + request_id + ':session';
    world.kv.delete(field);
    t.mock.timers.tick(25 * 3600000);
    assert.deepEqual((await buy()).body, first.body);
    assert.ok(world.kv.has(field));
    world.kv.delete(field);
    world.stripe.sessions = {};
    assert.equal((await buy()).body.error, 'checkout_review_required');
    assert.equal(world.stripe.calls.filter(c => c.method === 'POST').length, 1);
});


test('payment requires matching license, request, kind, customer and Checkout intent', async () => {
    const paid = obj => event('payment_intent.succeeded', obj);
    assert.equal((await paid(pi)).status, 500);
    const session = await completed('topup');
    for (const bad of [
        { customer: 'cus_other' }, { customer: null }, { id: 'pi_other' },
        { metadata: { ...metadata, request_id: 'missing_request_01' } },
        { metadata: { ...metadata, lid: '1234567890abcdef' } },
    ]) assert.equal((await paid({ ...pi, ...bad })).status, 500);
    assert.equal((await event('invoice.paid', invoice)).status, 500);
    session.customer = 'cus_other';
    assert.equal((await paid(pi)).status, 500);
    assert.equal(deliveries.length, 0);
});

test('recurring grant matches the Checkout subscription on every invoice', async () => {
    const session = await completed('monthly');
    assert.equal((await event('invoice.paid', { ...invoice, customer: 'cus_other' })).status, 500);
    session.subscription = 'sub_other';
    assert.equal((await event('invoice.paid', invoice)).status, 500);
    assert.equal(deliveries.length, 0);
    session.subscription = 'sub_fixture';
    assert.equal((await event('invoice.paid', { ...invoice, id: 'in_renewal' })).status, 200);
    assert.equal(deliveries.length, 1);
});

test('a lifetime license made by hand gets a Stripe customer with its first top-up, and keeps it', async () => {
    await billing.setLicense(key, { plan: 'comp', customer: '', subscription: '', period_end: 0, email: 'friend@example.com' });
    const pages = await Promise.all([buy(), buy({ request_id: 'another_request_01' })]);
    const [open] = Object.values(world.stripe.sessions);
    assert.ok(pages.some(p => p.body.url === open.url));
    assert.equal(Object.keys(world.stripe.sessions).length, 1);
    const [customer, ...more] = Object.values(world.stripe.customers);
    assert.equal(more.length, 0);
    assert.equal(customer.email, 'friend@example.com');
    assert.equal(open.request.customer, customer.id);
    assert.equal((await billing.getLicense(key)).customer, customer.id);
    await buy();
    assert.equal(Object.keys(world.stripe.customers).length, 1);
    // Paid: the credits go to that license.
    Object.assign(open, { customer: customer.id, livemode: false, status: 'complete', payment_intent: pi.id });
    assert.equal((await event('payment_intent.succeeded', { ...pi, customer: customer.id, metadata: open.metadata })).status, 200);
    assert.equal(deliveries.at(-1).license_id, lid);
    assert.equal(deliveries.at(-1).grant_micros, 6900000);
});
