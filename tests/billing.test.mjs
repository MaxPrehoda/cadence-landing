// Cadence Pro billing, end to end against in-memory Stripe, Upstash and email.
// Run:  node --test tests/
// No network: any call the mocks don't know fails the test.

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { install, call, signedEvent } from './mocks.mjs';

const require = createRequire(import.meta.url);
const load = (name) => require(`../api/${name}.js`);

let world;
let checkout, webhook, license, resendKey;
let ipCounter = 0;

beforeEach(() => {
    world = install();
    // Fresh modules: checkout.js remembers whether Stripe took the invoice field.
    for (const k of Object.keys(require.cache)) if (k.includes('/api/')) delete require.cache[k];
    checkout = load('checkout');
    webhook = load('stripe-webhook');
    license = load('license');
    resendKey = load('resend-key');
});

// ---- a buyer ------------------------------------------------------------

const freshIp = () => `198.51.100.${++ipCounter % 250}.${ipCounter}`;

async function openCheckout(plan, { claim, ip = freshIp(), headers = {} } = {}) {
    const r = await call(checkout, { query: { plan, claim }, headers: { 'x-forwarded-for': ip, ...headers } });
    const id = r.location?.startsWith('https://checkout.stripe.test/') ? r.location.split('/').pop() : null;
    return { r, session: id ? world.stripe.sessions[id] : null };
}

// What Stripe does when the buyer pays in Checkout.
function pay(session, { email = 'Buyer@Example.com', payment = 'paid', price } = {}) {
    const S = world.stripe;
    const n = crypto.randomBytes(5).toString('hex');
    session.status = 'complete';
    session.payment_status = payment;
    session.customer = `cus_${n}`;
    session.customer_details = { email };
    S.customers[session.customer] = { id: session.customer, email };
    if (session.mode === 'subscription') {
        session.subscription = `sub_${n}`;
        S.subscriptions[session.subscription] = {
            id: session.subscription,
            status: 'active',
            customer: session.customer,
            cancel_at_period_end: false,
            cancel_at: null,
            metadata: session.metadata,
            items: { data: [{ current_period_end: now() + 30 * 86400, price: { id: price || `price_${session.metadata.plan}` } }] },
        };
    } else if (payment !== 'no_payment_required') {
        session.payment_intent = `pi_${n}`;
        S.payment_intents[session.payment_intent] = { id: session.payment_intent, customer: session.customer, metadata: session.metadata };
    }
    return session;
}

const now = () => Math.floor(Date.now() / 1000);
const event = (type, object) => call(webhook, signedEvent(type, object));
const activate = (key, extra = {}) => call(license, { method: 'POST', body: { key, ...extra } });
const welcome = (session, ip = '203.0.113.7') => call(license, { query: { session_id: session.id }, headers: { 'x-forwarded-for': ip } });
const stripeDown = () => (world.stripe.refuse = () => ({ status: 500, message: 'down' }));
const stripeUp = () => (world.stripe.refuse = null);
const captureLogs = async (fn) => {
    const seen = [];
    const { log, error } = console;
    console.log = console.error = (...a) => seen.push(a.join(' '));
    try { await fn(); } finally { console.log = log; console.error = error; }
    return seen.join('\n');
};
const lic = (key) => Object.fromEntries(world.kv.get(`lic:${key}`) || []);

async function buy(plan, opts = {}) {
    const { session } = await openCheckout(plan, opts);
    pay(session, opts);
    const r = await event('checkout.session.completed', session);
    assert.equal(r.status, opts.webhook || 200);
    return { session, key: session.metadata.license_key };
}

function verifyToken(token) {
    const [payload, sig] = token.split('.');
    assert.ok(crypto.verify(null, Buffer.from(payload), world.publicKey, Buffer.from(sig, 'base64url')), 'token signature');
    return JSON.parse(Buffer.from(payload, 'base64url').toString());
}

// ---- 1. the key is emailed, once ------------------------------------------

test('a purchase makes one license and sends one email, however often Stripe and the page ask', async () => {
    process.env.RESEND_API_KEY = 're_test';
    const { session } = await openCheckout('yearly', { claim: 'a'.repeat(32), ip: '192.0.2.50' });
    pay(session);
    const key = session.metadata.license_key;

    // The webhook (delivered three times) and the welcome page, all at once.
    const results = await Promise.all([
        event('checkout.session.completed', session),
        event('checkout.session.completed', session),
        welcome(session),
        event('checkout.session.completed', session),
    ]);
    assert.deepEqual(results.map((r) => r.status), [200, 200, 200, 200]);
    await event('checkout.session.completed', session);
    const page = await welcome(session);

    assert.equal(page.body.key, key);
    assert.equal(page.body.emailed, true);
    assert.equal(page.body.email, 'buyer@example.com');
    assert.equal(world.emails.length, 1, 'exactly one purchase email');
    const mail = world.emails[0];
    assert.equal(mail.to, 'buyer@example.com');
    assert.ok(mail.text.includes(key) && mail.html.includes(key), 'email carries the key');
    assert.match(mail.text, /Settings → Pro/);
    assert.match(mail.text, /billing\.stripe\.com/);
    assert.equal(mail.headers['Idempotency-Key'], `cadence-purchase-${key}`);
    assert.doesNotMatch(mail.text, /iPhone app/i, 'no iPhone section without a TestFlight link');

    assert.equal(lic(key).plan, 'yearly');
    assert.equal(world.stripe.customers[session.customer].key_field, key, 'later invoices print the key');
    const claim = await call(license, { query: { claim: 'a'.repeat(32) }, headers: { 'x-forwarded-for': '192.0.2.50' } });
    assert.equal(claim.body.key, key);
});

test('email trouble never costs the buyer their license; it is sent on the next chance', async () => {
    process.env.RESEND_API_KEY = 're_test';
    world.emailFails = true;
    const { session, key } = await buy('monthly', { webhook: 500 });
    assert.equal(lic(key).status, 'active');
    assert.equal(world.emails.length, 0);
    assert.equal((await activate(key)).status, 200);

    world.emailFails = false;
    const page = await welcome(session);
    assert.equal(page.body.emailed, true);
    assert.equal(world.emails.length, 1);
});

test('a purchase email that fails is retried: Stripe is asked to deliver again until it goes', async () => {
    process.env.RESEND_API_KEY = 're_test';
    world.emailFails = true;
    const { session, key } = await buy('monthly', { webhook: 500 });
    assert.equal((await event('checkout.session.completed', session)).status, 500, 'still failing: ask again');
    assert.equal(lic(key).status, 'active', 'the license is there all along');

    world.emailFails = false;
    assert.equal((await event('checkout.session.completed', session)).status, 200);
    assert.equal(world.emails.length, 1);
    assert.equal((await event('checkout.session.completed', session)).status, 200);
    assert.equal(world.emails.length, 1, 'and only once');
});

test('Stripe is asked again too when it was the welcome page whose email failed', async () => {
    process.env.RESEND_API_KEY = 're_test';
    const { session } = await openCheckout('monthly');
    pay(session);
    for (const fails of [true, false]) {
        // The page is sending when the webhook comes.
        let answer;
        world.emailHold = new Promise((r) => (answer = r));
        const page = welcome(session);
        while (![...world.kv.keys()].some((k) => k.startsWith('lic:mailing:'))) await new Promise((r) => setTimeout(r, 5));
        const hook = event('checkout.session.completed', session);
        await new Promise((r) => setTimeout(r, 50));
        world.emailFails = fails;
        answer();
        assert.equal((await page).body.emailed, !fails);
        assert.equal((await hook).status, fails ? 500 : 200);
        world.emailHold = null;
    }
    assert.equal(world.emails.length, 1);
});

test('an email that never goes stops asking Stripe after 8 tries', async () => {
    process.env.RESEND_API_KEY = 're_test';
    world.emailFails = true;
    const { session } = await buy('monthly', { webhook: 500 });
    const statuses = [];
    for (let i = 0; i < 8; i++) statuses.push((await event('checkout.session.completed', session)).status);
    assert.deepEqual(statuses.slice(0, 6), [500, 500, 500, 500, 500, 500]);
    assert.equal(statuses.at(-1), 200);
});

test('with no email provider the webhook does not ask for retries', async () => {
    const { session } = await buy('monthly');
    assert.equal((await event('checkout.session.completed', session)).status, 200);
});

test('with no email provider chosen nothing is sent and nothing breaks', async () => {
    const { session, key } = await buy('monthly');
    const page = await welcome(session);
    assert.equal(page.status, 200);
    assert.equal(page.body.emailed, false);
    assert.equal(world.emails.length, 0);
    assert.equal(lic(key).emailed, undefined);
});

test('Mailgun works as the other adapter', async () => {
    process.env.MAILGUN_API_KEY = 'key-x';
    process.env.MAILGUN_DOMAIN = 'mg.cadencevoice.ai';
    const { key } = await buy('plus_monthly');
    assert.equal(world.emails.length, 1);
    assert.equal(world.emails[0].provider, 'mailgun');
    assert.ok(world.emails[0].text.includes(key));
    assert.equal(world.emails[0].subject, 'Your Cadence Plus license key');
    assert.match(world.emails[0].text, /Cadence Plus, monthly/);
    assert.doesNotMatch(world.emails[0].text, /buying Cadence Pro|turn Pro on/i);
});

// ---- 2. the first invoice carries the key ---------------------------------

test('a subscription Checkout asks Stripe to print the key on its invoices, the first included', async () => {
    const { session } = await openCheckout('monthly');
    assert.equal(session.request['subscription_data[invoice_settings][custom_fields][0][name]'], 'License key');
    assert.equal(session.request['subscription_data[invoice_settings][custom_fields][0][value]'], session.metadata.license_key);
    assert.equal(session.request['subscription_data[metadata][license_key]'], session.metadata.license_key);
});

test('an account whose Stripe version lacks that field still gets a Checkout', async () => {
    world.stripe.refuse = ({ path, params }) =>
        path === 'checkout/sessions' && [...params.keys()].some((k) => k.includes('invoice_settings'))
            ? { message: 'Received unknown parameter: subscription_data[invoice_settings][custom_fields]', code: 'parameter_unknown', param: 'subscription_data[invoice_settings][custom_fields]' }
            : null;
    const a = await openCheckout('monthly');
    assert.ok(a.session, 'fell back to a Checkout without the field');
    assert.equal(a.session.request['subscription_data[invoice_settings][custom_fields][0][value]'], undefined);
    const before = world.stripe.calls.length;
    const b = await openCheckout('yearly');
    assert.ok(b.session);
    assert.equal(world.stripe.calls.length - before, 1, "doesn't ask again once refused");
});

// ---- 3. plan follows the subscription --------------------------------------

test('switching monthly to yearly in the portal updates the license, even from a stale event', async () => {
    const { session, key } = await buy('monthly');
    const sub = world.stripe.subscriptions[session.subscription];
    const stale = structuredClone(sub);

    sub.items.data[0].price.id = 'price_yearly';
    sub.items.data[0].current_period_end = now() + 365 * 86400;
    // Stripe delivers the old copy last.
    await event('customer.subscription.updated', sub);
    await event('customer.subscription.updated', stale);

    assert.equal(lic(key).plan, 'yearly');
    const r = await activate(key);
    assert.equal(r.body.plan, 'yearly');
    assert.equal(verifyToken(r.body.token).plan, 'yearly');
    assert.equal(r.body.renews, sub.items.data[0].current_period_end);
    assert.equal(r.body.cancel_at_period_end, false);
    assert.equal(r.body.ends_at, null);
});

test('a missed webhook is caught at the next license check', async () => {
    const { session, key } = await buy('monthly');
    const sub = world.stripe.subscriptions[session.subscription];
    world.kv.get(`lic:${key}`).set('period_end', String(now() - 60)); // the stored period ran out
    sub.items.data[0].price.id = 'price_yearly';
    sub.items.data[0].current_period_end = now() + 365 * 86400;
    const r = await activate(key);
    assert.equal(r.status, 200);
    assert.equal(r.body.plan, 'yearly');
    assert.equal(lic(key).plan, 'yearly');
});

test('cancelling at period end keeps Pro and says when it ends', async () => {
    const { session, key } = await buy('yearly');
    const sub = world.stripe.subscriptions[session.subscription];
    sub.cancel_at_period_end = true;
    await event('customer.subscription.updated', sub);
    const r = await activate(key);
    assert.equal(r.status, 200);
    assert.equal(r.body.cancel_at_period_end, true);
    assert.equal(r.body.ends_at, sub.items.data[0].current_period_end);

    sub.status = 'canceled';
    await event('customer.subscription.deleted', sub);
    const after = await activate(key);
    assert.equal(after.status, 402);
    assert.deepEqual(after.body, { error: 'not_paid', plan: 'yearly', reason: 'canceled' });
});

// ---- 4. Plus and Pro --------------------------------------------------------

test('Plus is bought like Pro, at its own price, and its token says Plus', async () => {
    for (const plan of ['plus_monthly', 'plus_yearly']) {
        const { session, key } = await buy(plan);
        assert.equal(session.request['line_items[0][price]'], `price_${plan}`);
        assert.equal(session.request.mode, 'subscription');
        const r = await activate(key);
        assert.equal(r.status, 200);
        assert.equal(r.body.plan, plan);
        assert.equal(verifyToken(r.body.token).plan, plan, 'the relay reads the plan from here');
    }
});

test('moving up to Pro in the portal, and back down, keeps the key and changes the token', async () => {
    const { session, key } = await buy('plus_monthly');
    const sub = world.stripe.subscriptions[session.subscription];
    for (const plan of ['monthly', 'plus_yearly', 'yearly', 'plus_monthly']) {
        sub.items.data[0].price.id = `price_${plan}`;
        await event('customer.subscription.updated', sub);
        const r = await activate(key);
        assert.equal(r.status, 200);
        assert.equal(verifyToken(r.body.token).plan, plan);
    }
});

test('founding seats are gone: the button in older copies of Cadence lands on pricing', async () => {
    const before = world.stripe.calls.length;
    const { r, session } = await openCheckout('lifetime', { claim: 'c'.repeat(32) });
    assert.equal(session, null);
    assert.match(r.location, /\/pricing$/);
    assert.equal(world.stripe.calls.length, before);
});

test('a founding Checkout already open when the seats were withdrawn still gives Pro for good', async () => {
    const { session } = await openCheckout('monthly');
    Object.assign(session, { mode: 'payment' });
    session.metadata = { ...session.metadata, plan: 'lifetime' };
    pay(session, { payment: 'unpaid' });
    const key = session.metadata.license_key;
    await event('checkout.session.completed', session);
    assert.equal((await activate(key)).status, 404, 'a bank payment still clearing gives nothing yet');
    session.payment_status = 'paid';
    await event('checkout.session.async_payment_succeeded', session);
    const r = await activate(key);
    assert.equal(r.status, 200);
    assert.equal(verifyToken(r.body.token).plan, 'comp');
    // Refunded: it ends with its payment. A part of it changes nothing.
    world.stripe.payment_intents.pi_life = { id: 'pi_life', metadata: session.metadata };
    await event('charge.refunded', { id: 'ch_life', payment_intent: 'pi_life', refunded: false, amount_refunded: 100 });
    assert.equal((await activate(key)).status, 200);
    assert.equal((await event('charge.refunded', { id: 'ch_life', payment_intent: 'pi_life', refunded: true })).status, 200);
    assert.deepEqual((await activate(key)).body, { error: 'not_paid', plan: 'comp', reason: 'refunded' });
});

test('Plus is not for sale until its price is set', async () => {
    delete process.env.CADENCE_PRICE_PLUS_MONTHLY;
    assert.match((await openCheckout('plus_monthly')).r.location, /\/pricing$/);
    assert.ok((await openCheckout('monthly')).session, 'Pro still is');
});

// ---- 5. disputes -------------------------------------------------------------

test('an opened dispute changes nothing; a lost one revokes the license and stops the subscription', async () => {
    const { session, key } = await buy('monthly');
    const sub = world.stripe.subscriptions[session.subscription];
    invoiceFor(session, 'sub');
    const dispute = { id: 'du_1', payment_intent: 'pi_sub', reason: 'fraudulent', status: 'needs_response' };

    assert.equal((await event('charge.dispute.created', dispute)).status, 200);
    assert.equal((await activate(key)).status, 200);

    await event('charge.dispute.closed', { ...dispute, status: 'won' });
    assert.equal((await activate(key)).status, 200, 'a won dispute keeps Pro');

    await event('charge.dispute.closed', { ...dispute, status: 'lost' });
    await event('charge.dispute.closed', { ...dispute, status: 'lost' });
    assert.equal(lic(key).status, 'revoked');
    assert.equal(sub.status, 'canceled', 'no more charges for a dead license');
    const r = await activate(key);
    assert.equal(r.status, 402);
    assert.equal(r.body.reason, 'disputed');

    // The cancellation's own event must not bring the license back or relabel it.
    await event('customer.subscription.deleted', sub);
    sub.status = 'active';
    await event('customer.subscription.updated', sub);
    assert.equal(lic(key).status, 'revoked');
    assert.equal((await activate(key)).body.reason, 'disputed');
});

test("disputes and refunds on Spore's own payments are ignored", async () => {
    world.stripe.payment_intents.pi_spore = { id: 'pi_spore', customer: 'cus_spore', metadata: { product: 'spore' } };
    world.stripe.customers.cus_spore = { id: 'cus_spore', email: 's@example.com' };
    assert.equal((await event('charge.dispute.closed', { id: 'du_3', payment_intent: 'pi_spore', status: 'lost' })).status, 200);
    assert.equal((await event('charge.refunded', { id: 'ch_s', payment_intent: 'pi_spore', refunded: true })).status, 200);
    assert.equal((await event('customer.subscription.updated', { id: 'sub_spore', status: 'active', metadata: {} })).status, 200);
});

// ---- 6. device seats ---------------------------------------------------------

test('device seats are off unless a cap is set', async () => {
    const { key } = await buy('yearly');
    for (const d of ['mac-aaaaaaaa', 'mac-bbbbbbbb', 'mac-cccccccc', 'mac-dddddddd']) {
        const r = await activate(key, { device: d });
        assert.equal(r.status, 200);
        assert.equal(r.body.devices, undefined);
    }
    assert.equal(world.kv.get(`lic:dev:${key}`), undefined, 'nothing about Macs is stored');
    assert.deepEqual((await activate(key, { device: 'mac-aaaaaaaa', release: true })).body, { released: false });
});

test('with a cap, the third Mac is told why, and freeing a seat lets it in', async () => {
    process.env.CADENCE_MAX_DEVICES = '2';
    const { key } = await buy('yearly');
    assert.deepEqual((await activate(key, { device: 'mac-aaaaaaaa', device_name: "Max's MacBook Pro" })).body.devices, { used: 1, max: 2 });
    assert.deepEqual((await activate(key, { device: 'mac-bbbbbbbb', device_name: 'Studio' })).body.devices, { used: 2, max: 2 });
    assert.equal((await activate(key, { device: 'mac-aaaaaaaa' })).status, 200, 'a known Mac keeps refreshing');

    const third = await activate(key, { device: 'mac-cccccccc' });
    assert.equal(third.status, 409);
    assert.equal(third.body.error, 'device_limit');
    assert.equal(third.body.max, 2);
    assert.match(third.body.message, /already on 2 Macs/);
    assert.deepEqual(third.body.devices.map((d) => d.name).sort(), ["Max's MacBook Pro", 'Studio']);
    assert.ok(third.body.devices.every((d) => d.id && d.last_seen > 0));

    assert.equal((await activate(key)).status, 200, 'the 0.9.0 app, which sends no device id, is never refused');

    assert.deepEqual((await activate(key, { device: 'mac-bbbbbbbb', release: true })).body, { released: true });
    assert.equal((await activate(key, { device: 'mac-cccccccc' })).status, 200);
    assert.equal((await activate(key, { device: 'mac-bbbbbbbb' })).status, 409);
});

test('a Mac not seen for a month gives its seat up', async () => {
    process.env.CADENCE_MAX_DEVICES = '1';
    const { key } = await buy('yearly');
    await activate(key, { device: 'mac-aaaaaaaa' });
    assert.equal((await activate(key, { device: 'mac-bbbbbbbb' })).status, 409);
    world.kv.get(`lic:dev:${key}`).set('mac-aaaaaaaa', JSON.stringify({ n: '', t: now() - 31 * 86400, c: 1 }));
    assert.equal((await activate(key, { device: 'mac-bbbbbbbb' })).status, 200);
});

test('Macs racing for the last seats: exactly as many win as there are seats', async () => {
    process.env.CADENCE_MAX_DEVICES = '1';
    const one = await buy('yearly');
    const rs = await Promise.all(['mac-aaaaaaaa', 'mac-bbbbbbbb', 'mac-cccccccc'].map((d) => activate(one.key, { device: d })));
    assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409, 409]);
    assert.equal(world.kv.get(`lic:dev:${one.key}`).size, 1);

    process.env.CADENCE_MAX_DEVICES = '2';
    const two = await buy('yearly');
    const rs2 = await Promise.all(['mac-aaaaaaaa', 'mac-bbbbbbbb', 'mac-cccccccc', 'mac-dddddddd'].map((d) => activate(two.key, { device: d })));
    assert.deepEqual(rs2.map((r) => r.status).sort(), [200, 200, 409, 409]);
    assert.equal(world.kv.get(`lic:dev:${two.key}`).size, 2);
    assert.equal(world.kv.get(`lic:devlock:${two.key}`), undefined, 'nothing left locked');
});

test('a junk device id is treated as none', async () => {
    process.env.CADENCE_MAX_DEVICES = '1';
    const { key } = await buy('yearly');
    assert.equal((await activate(key, { device: { $gt: '' } })).status, 200);
    assert.equal((await activate(key, { device: 'x' })).status, 200);
    assert.equal(world.kv.get(`lic:dev:${key}`), undefined);
});

// ---- 7. sales tax --------------------------------------------------------------

test('Stripe Tax is asked for only when switched on', async () => {
    const off = await openCheckout('monthly');
    assert.equal(off.session.request['automatic_tax[enabled]'], undefined);
    process.env.CADENCE_STRIPE_TAX = '1';
    const sub = await openCheckout('monthly');
    const plus = await openCheckout('plus_yearly');
    assert.equal(sub.session.request['automatic_tax[enabled]'], 'true');
    assert.equal(plus.session.request['automatic_tax[enabled]'], 'true');
});

// ---- 8. iPhone -----------------------------------------------------------------

test('the iPhone step appears only when a TestFlight link is set', async () => {
    process.env.RESEND_API_KEY = 're_test';
    process.env.CADENCE_TESTFLIGHT_URL = 'https://testflight.apple.com/join/AbCdEf';
    const { session, key } = await buy('yearly');
    assert.equal((await welcome(session)).body.iphone_url, 'https://testflight.apple.com/join/AbCdEf');
    assert.equal((await activate(key)).body.iphone_url, 'https://testflight.apple.com/join/AbCdEf');
    assert.match(world.emails[0].text, /iPhone app/i);
    assert.ok(world.emails[0].html.includes('https://testflight.apple.com/join/AbCdEf'));

    process.env.CADENCE_TESTFLIGHT_URL = 'javascript:alert(1)';
    assert.equal((await welcome(session)).body.iphone_url, undefined, 'only an https link is passed on');
    delete process.env.CADENCE_TESTFLIGHT_URL;
    assert.equal((await activate(key)).body.iphone_url, undefined);
});

// ---- 9. the clumsy and the hostile ----------------------------------------------

test('a subscription whose first bank payment bounces is ended, not left running unpaid', async () => {
    const { session } = await openCheckout('monthly');
    pay(session, { payment: 'unpaid' });
    await event('checkout.session.completed', session);
    const key = session.metadata.license_key;
    assert.equal((await activate(key)).status, 200, 'Pro while the bank works on it');
    await event('checkout.session.async_payment_failed', session);
    const sub = world.stripe.subscriptions[session.subscription];
    assert.equal(sub.status, 'canceled');
    await event('customer.subscription.deleted', sub);
    assert.equal((await activate(key)).status, 402);
});

test('a promo code that takes the price to $0 still gets a license', async () => {
    const { session } = await openCheckout('plus_monthly');
    pay(session, { payment: 'no_payment_required' });
    await event('checkout.session.completed', session);
    assert.equal((await activate(session.metadata.license_key)).status, 200);
});

test('an unfinished or expired Checkout never yields a key', async () => {
    const { session } = await openCheckout('yearly');
    assert.equal((await welcome(session)).status, 404);
    session.status = 'expired';
    assert.equal((await welcome(session)).status, 404);
    assert.equal((await call(license, { query: { session_id: 'cs_test_doesnotexist00' } })).status, 404);
    assert.equal((await call(license, { query: { session_id: "x' OR 1=1" } })).status, 400);
    assert.equal((await call(license, { query: { claim: 'b'.repeat(32) } })).status, 404);
});

test('a session someone else made on the shared account is not a Cadence purchase', async () => {
    world.stripe.sessions.cs_test_sporesession00 = { id: 'cs_test_sporesession00', mode: 'payment', status: 'complete', payment_status: 'paid', metadata: { product: 'spore', license_key: 'CAD-AAAA-BBBB-CCCC-DDDD', plan: 'monthly' } };
    assert.equal((await call(license, { query: { session_id: 'cs_test_sporesession00' } })).status, 404);
    assert.equal((await event('checkout.session.completed', world.stripe.sessions.cs_test_sporesession00)).status, 200);
    assert.equal(world.kv.get('lic:CAD-AAAA-BBBB-CCCC-DDDD'), undefined);
});

test('a license half-written by a crash is finished on the next delivery', async () => {
    const { session } = await openCheckout('yearly');
    pay(session);
    const key = session.metadata.license_key;
    world.kv.set(`lic:session:${session.id}`, key); // claimed, then the function died
    await event('checkout.session.completed', session);
    assert.equal(lic(key).plan, 'yearly');
    assert.equal((await activate(key)).status, 200);
});

test('a subscription whose checkout event never arrived is picked up from its own event', async () => {
    const { session } = await openCheckout('monthly');
    pay(session);
    const sub = world.stripe.subscriptions[session.subscription];
    await event('customer.subscription.updated', sub);
    assert.equal((await activate(session.metadata.license_key)).status, 200);
});

test('the webhook refuses anything not signed by Stripe', async () => {
    const good = signedEvent('checkout.session.completed', { id: 'cs_test_x', metadata: {} });
    assert.equal((await call(webhook, { ...good, headers: {} })).status, 400);
    assert.equal((await call(webhook, { ...good, headers: { 'stripe-signature': 't=1,v1=00' } })).status, 400);
    assert.equal((await call(webhook, { ...good, headers: { 'stripe-signature': `t=${now()},v1=${'é'.repeat(64)}` } })).status, 400);
    assert.equal((await call(webhook, { ...good, raw: good.raw + ' ' })).status, 400);
    assert.equal((await call(webhook, good)).status, 200);
    assert.equal((await call(webhook, { method: 'GET' })).status, 405);
});

test('when the store is down the webhook asks Stripe to try again', async () => {
    const { session } = await openCheckout('yearly');
    pay(session);
    world.kvDown = true;
    assert.equal((await event('checkout.session.completed', session)).status, 500);
    world.kvDown = false;
    assert.equal((await event('checkout.session.completed', session)).status, 200);
    assert.equal((await activate(session.metadata.license_key)).status, 200);
});

test('bots and floods do not open Checkouts', async () => {
    const before = world.stripe.calls.length;
    const bot = await openCheckout('yearly', { headers: { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' } });
    assert.match(bot.r.location, /\/pricing$/);
    const unfurl = await openCheckout('plus_monthly', { headers: { 'user-agent': 'Slackbot-LinkExpanding 1.0' } });
    assert.match(unfurl.r.location, /\/pricing$/);
    for (const ua of ['WhatsApp/2.23.20.0 A', 'TelegramBot (like TwitterBot)', 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)']) {
        assert.match((await openCheckout('yearly', { headers: { 'user-agent': ua } })).r.location, /\/pricing$/);
    }
    assert.equal(world.stripe.calls.length, before);
    // A person in a chat app's in-app browser is a buyer.
    for (const ua of ['Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36 Discord-Android/230013', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Telegram-iOS']) {
        assert.ok((await openCheckout('yearly', { headers: { 'user-agent': ua } })).session);
    }

    let opened = 0;
    let slowed = 0;
    for (let i = 0; i < 20; i++) {
        const r = await openCheckout('monthly', { ip: '192.0.2.50' });
        if (r.session) opened++;
        else if (/checkout=slow/.test(r.r.location)) slowed++;
    }
    assert.equal(opened, 12);
    assert.equal(slowed, 8);
    assert.ok((await openCheckout('monthly', { ip: '192.0.2.51' })).session, 'other visitors are unaffected');
});

test('unknown plans, wrong methods and junk bodies get plain answers', async () => {
    assert.match((await openCheckout('enterprise')).r.location, /\/pricing$/);
    assert.equal((await call(checkout, { method: 'POST', query: { plan: 'yearly' } })).status, 405);
    assert.equal((await activate('cad-zzzz')).status, 422);
    assert.equal((await activate('CAD-AAAA-BBBB-CCCC-DDDD')).status, 404);
    assert.equal((await call(license, { method: 'POST', body: 'not json' })).status, 400);
    assert.equal((await call(license, { method: 'POST', body: 'null' })).status, 400);
    assert.equal((await call(license, { method: 'DELETE' })).status, 405);
});

test('a pasted key with spaces and lowercase works', async () => {
    const { key } = await buy('yearly');
    assert.equal((await activate(`  ${key.toLowerCase()} `)).status, 200);
});

test('the token is signed and names the plan and the buyer', async () => {
    const { key } = await buy('monthly');
    const claims = verifyToken((await activate(key)).body.token);
    assert.equal(claims.plan, 'monthly');
    assert.equal(claims.email, 'buyer@example.com');
});

// A subscription with two days left in its period, in the given state.
async function twoDaysLeft(change = () => {}) {
    const { session, key } = await buy('monthly');
    const sub = world.stripe.subscriptions[session.subscription];
    sub.items.data[0].current_period_end = now() + 2 * 86400;
    change(sub);
    await event('customer.subscription.updated', sub);
    return { key, sub };
}
const tokenDays = async (key) => (verifyToken((await activate(key)).body.token).exp - now()) / 86400;
const near = (days, want) => Math.abs(days - want) < 0.01;

test('a subscription set to renew gets the full 14-day token across its renewal date', async () => {
    const { key } = await twoDaysLeft();
    assert.ok(near(await tokenDays(key), 14));
});

test('a cancelled subscription gets a token that stops at the paid period plus the grace', async () => {
    const atPeriodEnd = await twoDaysLeft((sub) => (sub.cancel_at_period_end = true));
    assert.ok(near(await tokenDays(atPeriodEnd.key), 5));
    const onADate = await twoDaysLeft((sub) => (sub.cancel_at = now() + 2 * 86400));
    assert.ok(near(await tokenDays(onADate.key), 5));
});

test('a subscription behind on payment keeps the capped token', async () => {
    const { key } = await twoDaysLeft((sub) => (sub.status = 'past_due'));
    assert.ok(near(await tokenDays(key), 5));
});

test('a period that ran out while Stripe cannot be reached keeps the capped token', async () => {
    const { key, sub } = await twoDaysLeft();
    world.kv.get(`lic:${key}`).set('period_end', String(now() - 86400));
    delete world.stripe.subscriptions[sub.id];
    const r = await activate(key);
    assert.equal(r.status, 200);
    assert.ok(near((verifyToken(r.body.token).exp - now()) / 86400, 2));
});

test('a renewal Stripe already took is seen at the next check and the token runs 14 days again', async () => {
    const { key, sub } = await twoDaysLeft();
    world.kv.get(`lic:${key}`).set('period_end', String(now() - 86400));
    sub.items.data[0].current_period_end = now() + 30 * 86400;
    assert.ok(near(await tokenDays(key), 14));
});

// ---- what the relay's monthly budget goes by ----------------------------------------

const claimsOf = async (key) => verifyToken((await activate(key)).body.token);
const utc = (s) => Date.parse(`${s}T09:00:00Z`) / 1000;

test('the token says how far a subscription is paid, and when the key was made', async () => {
    const { key, sub } = await twoDaysLeft();
    const claims = await claimsOf(key);
    assert.equal(claims.paid, sub.items.data[0].current_period_end);
    assert.ok(Math.abs(claims.since - now()) < 5);
    const cancelled = await twoDaysLeft((s) => (s.cancel_at_period_end = true));
    assert.equal((await claimsOf(cancelled.key)).paid, cancelled.sub.items.data[0].current_period_end, 'cancelled, but paid to the end');
});

test('a renewal whose payment is late is not paid for: the date stays where it was', async () => {
    for (const [plan, end, was] of [
        ['monthly', '2027-03-31', '2027-02-28'],
        ['monthly', '2027-02-14', '2027-01-14'],
        ['yearly', '2028-02-29', '2027-02-28'],
        ['plus_monthly', '2027-01-09', '2026-12-09'],
    ]) {
        const { session, key } = await buy(plan);
        const sub = world.stripe.subscriptions[session.subscription];
        sub.status = 'past_due';
        sub.items.data[0].current_period_end = utc(end);
        await event('customer.subscription.updated', sub);
        assert.equal((await claimsOf(key)).paid, utc(was), `${plan} ${end}`);
    }
});

test('keys with nothing to pay carry the day they were made and no paid date', async () => {
    const { key } = await buy('monthly');
    world.kv.get(`lic:${key}`).set('plan', 'comp').set('created', '2026-10-30T10:00:00.000Z').delete('issued');
    const comp = await claimsOf(key);
    assert.equal(comp.paid, undefined);
    assert.equal(comp.since, Date.parse('2026-10-30T10:00:00.000Z') / 1000);
    const trial = await call(license, { method: 'POST', body: { trial: true, device: 'a'.repeat(32) }, headers: { 'x-forwarded-for': freshIp() } });
    const claims = verifyToken(trial.body.token);
    assert.equal(claims.paid, undefined);
    assert.equal(claims.since, claims.iat);
});

// ---- review S1: Stripe unreachable is not "not paid" ------------------------------

test('Stripe unreachable long past the renewal date: the answer is "try later", never "not paid"', async () => {
    const { key } = await buy('monthly');
    world.kv.get(`lic:${key}`).set('period_end', String(now() - 10 * 86400)); // well past the 3 days of grace
    stripeDown();
    const r = await activate(key);
    assert.equal(r.status, 503);
    assert.deepEqual(r.body, { error: 'unavailable' });
    assert.equal(lic(key).status, 'active', 'nothing was written');

    stripeUp(); // Stripe is back and the subscription had renewed all along
    const back = await activate(key);
    assert.equal(back.status, 200);
    assert.ok(verifyToken(back.body.token).exp > now());
});

test('Stripe unreachable with a late card payment on file: still "try later"', async () => {
    const { key } = await buy('monthly');
    world.kv.get(`lic:${key}`).set('status', 'past_due').set('period_end', String(now() - 10 * 86400));
    stripeDown();
    assert.equal((await activate(key)).status, 503);
});

test('Stripe unreachable inside the grace period: Pro stays on from what is stored', async () => {
    const { key } = await buy('monthly');
    world.kv.get(`lic:${key}`).set('period_end', String(now() - 86400));
    stripeDown();
    assert.equal((await activate(key)).status, 200);
});

test('Stripe unreachable for a subscription already known to have ended: it stays ended', async () => {
    const { session, key } = await buy('monthly');
    const sub = world.stripe.subscriptions[session.subscription];
    sub.status = 'canceled';
    await event('customer.subscription.deleted', sub);
    stripeDown();
    const r = await activate(key);
    assert.equal(r.status, 402);
    assert.equal(r.body.reason, 'canceled');
});

test('Stripe reachable and the subscription really has lapsed: that is "not paid"', async () => {
    const { session, key } = await buy('monthly');
    world.kv.get(`lic:${key}`).set('period_end', String(now() - 10 * 86400));
    const sub = world.stripe.subscriptions[session.subscription];
    sub.status = 'canceled';
    assert.equal((await activate(key)).status, 402);
});

// ---- review S2: a refunded subscription payment -------------------------------

// The invoice and charge Stripe makes for a subscription period.
function invoiceFor(session, id) {
    const S = world.stripe;
    const sub = S.subscriptions[session.subscription];
    const pi = `pi_${id}`;
    S.invoices[`in_${id}`] = { id: `in_${id}`, pi, parent: { subscription_details: { subscription: sub.id } } };
    S.payment_intents[pi] = { id: pi, customer: sub.customer, metadata: {} };
    sub.latest_invoice = `in_${id}`;
    return { id: `ch_${id}`, payment_intent: pi, refunded: true, amount_refunded: 1500 };
}

test('refunding the current subscription payment in full turns Pro off and ends the subscription', async () => {
    const { session, key } = await buy('monthly');
    const charge = invoiceFor(session, 'one');
    for (let i = 0; i < 2; i++) assert.equal((await event('charge.refunded', charge)).status, 200);
    const r = await activate(key);
    assert.equal(r.status, 402);
    assert.deepEqual(r.body, { error: 'not_paid', plan: 'monthly', reason: 'refunded' });
    assert.equal(world.stripe.subscriptions[session.subscription].status, 'canceled', 'not charged again');
    assert.equal(world.stripe.calls.filter((c) => c.method === 'DELETE').length, 1);
});

test('a partial refund of a subscription payment changes nothing', async () => {
    const { session, key } = await buy('monthly');
    const charge = { ...invoiceFor(session, 'one'), refunded: false };
    await event('charge.refunded', charge);
    assert.equal((await activate(key)).status, 200);
    assert.equal(world.stripe.subscriptions[session.subscription].status, 'active');
});

test('refunding an older subscription payment leaves the current paid period alone', async () => {
    const { session, key } = await buy('monthly');
    const old = invoiceFor(session, 'old');
    invoiceFor(session, 'new'); // a later period has been paid since
    await event('charge.refunded', old);
    assert.equal((await activate(key)).status, 200);
    assert.equal(world.stripe.subscriptions[session.subscription].status, 'active');
});

test('a refunded subscription payment on an older Stripe version (invoice named on the charge) works too', async () => {
    const { session, key } = await buy('yearly');
    const charge = invoiceFor(session, 'one');
    world.stripe.invoices.in_one = { id: 'in_one', subscription: session.subscription };
    await event('charge.refunded', { ...charge, invoice: 'in_one' });
    assert.equal((await activate(key)).status, 402);
});

test("a refund of one of Spore's own subscription payments is ignored", async () => {
    const { key } = await buy('monthly');
    world.stripe.subscriptions.sub_spore = { id: 'sub_spore', status: 'active', latest_invoice: 'in_spore', items: { data: [] } };
    world.stripe.invoices.in_spore = { id: 'in_spore', pi: 'pi_spore', subscription: 'sub_spore' };
    world.stripe.payment_intents.pi_spore = { id: 'pi_spore', metadata: {} };
    assert.equal((await event('charge.refunded', { id: 'ch_s', payment_intent: 'pi_spore', refunded: true })).status, 200);
    assert.equal(world.stripe.subscriptions.sub_spore.status, 'active');
    assert.equal((await activate(key)).status, 200);
});

test('a Stripe key that cannot read invoices: refunds are acknowledged, not failed for days', async () => {
    const { session, key } = await buy('monthly');
    const charge = invoiceFor(session, 'one');
    world.stripe.refuse = ({ path }) => (/^invoice/.test(path) ? { status: 403, message: 'permission' } : null);
    assert.equal((await event('charge.refunded', charge)).status, 200);
    assert.equal((await event('charge.refunded', { id: 'ch_s', payment_intent: charge.payment_intent, refunded: true })).status, 200);
    assert.equal((await activate(key)).status, 200, 'nothing was changed');
    world.stripe.refuse = ({ path }) => (/^invoice/.test(path) ? { status: 500, message: 'down' } : null);
    assert.equal((await event('charge.refunded', charge)).status, 500, 'a passing outage is retried');
});

// ---- review S6: a claim only hands the key to whoever opened the Checkout ---------

const CLAIM = 'c'.repeat(32);
const pollClaim = (ip) => call(license, { query: { claim: CLAIM }, headers: { 'x-forwarded-for': ip } });
const confirmApp = (session) => call(license, { method: 'POST', body: { session_id: session.id, release_to_app: true } });

test('the app that opened Checkout picks its key up by itself, as 0.9.0 does', async () => {
    const { session, key } = await buy('yearly', { claim: CLAIM, ip: '192.0.2.10' });
    const r = await pollClaim('192.0.2.10');
    assert.equal(r.status, 200);
    assert.deepEqual(r.body, { key });
    assert.equal((await welcome(session)).body.app, 'on');
});

test('a link prepared by someone else does not hand them the key the buyer paid for', async () => {
    // The stranger made the claim and sent the buyer the link; the buyer opens it and pays.
    const { session, key } = await buy('yearly', { claim: CLAIM, ip: '192.0.2.10' });
    for (let i = 0; i < 3; i++) {
        const r = await pollClaim('198.51.100.99');
        assert.equal(r.status, 404);
        assert.deepEqual(r.body, { error: 'not_yet' });
    }
    assert.equal((await call(license, { query: { claim: CLAIM }, headers: { 'x-forwarded-for': '' } })).status, 404, 'no address is not a match');
    const page = await welcome(session);
    assert.equal(page.body.key, key, 'the buyer still gets it');
    assert.equal(page.body.app, 'ask', 'and is asked whether that app is theirs');
});

test('an app on another address (VPN, private relay) gets the key once the buyer says yes', async () => {
    const { session, key } = await buy('yearly', { claim: CLAIM, ip: '192.0.2.10' });
    assert.equal((await pollClaim('198.51.100.99')).status, 404);
    assert.equal((await welcome(session)).body.app, 'ask');
    assert.deepEqual((await confirmApp(session)).body, { ok: true });
    assert.deepEqual((await pollClaim('198.51.100.99')).body, { key });
    assert.equal((await welcome(session)).body.app, 'on');
});

test('saying yes needs a real, paid Cadence session with a claim', async () => {
    assert.equal((await call(license, { method: 'POST', body: { session_id: 'cs_test_nosuchsession', release_to_app: true } })).status, 404);
    assert.equal((await call(license, { method: 'POST', body: { session_id: 'nonsense', release_to_app: true } })).status, 400);
    const unpaid = await openCheckout('yearly', { claim: CLAIM });
    assert.equal((await confirmApp(unpaid.session)).status, 404);
    const noClaim = await buy('yearly');
    assert.equal((await confirmApp(noClaim.session)).status, 404);
});

test('a Checkout opened before claims were bound still hands its key over', async () => {
    const { session } = await openCheckout('yearly', { claim: CLAIM });
    delete session.metadata.claim_by; // what the live site made before this change
    pay(session);
    await event('checkout.session.completed', session);
    assert.equal((await pollClaim('198.51.100.99')).status, 200);
});

test('a purchase from the website, with no app waiting, says nothing about an app', async () => {
    const { session } = await buy('yearly');
    assert.equal('app' in (await welcome(session)).body, false);
});

// ---- review S7: session ids --------------------------------------------------

test('the welcome link shows the key for a day from its first showing, then never again', async () => {
    const { session, key } = await buy('yearly', { claim: CLAIM });
    assert.equal((await welcome(session)).body.key, key);
    assert.equal((await welcome(session)).body.key, key, 'a reload inside the day is fine');
    world.kv.get(`lic:${key}`).set('shown', String(now() - 86400 - 5));
    const late = await welcome(session);
    assert.equal(late.status, 410);
    assert.deepEqual(late.body, { error: 'expired' });
    assert.equal((await confirmApp(session)).status, 410, 'and cannot release it to an app either');
    assert.equal((await activate(key)).status, 200, 'the license itself is untouched');
});

test('a welcome link never opened stops working two weeks after the license was made', async () => {
    const { session, key } = await buy('yearly');
    world.kv.get(`lic:${key}`).set('issued', String(now() - 15 * 86400));
    assert.equal((await welcome(session)).status, 410);
});

test('a license made before this change (no issue time) goes by its creation date', async () => {
    const { session, key } = await buy('yearly');
    const h = world.kv.get(`lic:${key}`);
    h.delete('issued');
    h.set('created', new Date(Date.now() - 30 * 86400e3).toISOString());
    assert.equal((await welcome(session)).status, 410);
    h.set('created', new Date().toISOString());
    h.delete('shown');
    assert.equal((await welcome(session)).status, 200);
});

test('checkout session ids are never written to the logs', async () => {
    const ids = [];
    const logs = await captureLogs(async () => {
        const a = await buy('yearly');
        const b = await openCheckout('plus_monthly');
        pay(b.session, { payment: 'unpaid' });
        await event('checkout.session.completed', b.session);
        await event('checkout.session.async_payment_failed', b.session);
        const c = await openCheckout('plus_monthly');
        c.session.status = 'expired';
        await event('checkout.session.expired', c.session);
        await welcome(a.session);
        ids.push(a.session.id, b.session.id, c.session.id);
    });
    assert.ok(logs.length > 0);
    for (const id of ids) assert.equal(logs.includes(id), false);
    assert.doesNotMatch(logs, /cs_test_/);
});

// ---- send my key again -----------------------------------------------------------

test('"send my key again" answers the same for buyers and strangers, and mails only buyers', async () => {
    process.env.RESEND_API_KEY = 're_test';
    const { key } = await buy('yearly', { email: 'pat@example.com' });
    world.emails.length = 0;

    const known = await call(resendKey, { method: 'POST', body: { email: ' Pat@Example.com ' } });
    const stranger = await call(resendKey, { method: 'POST', body: { email: 'nobody@example.com' } });
    assert.deepEqual([known.status, known.body], [200, { ok: true }]);
    assert.deepEqual([stranger.status, stranger.body], [known.status, known.body]);
    assert.equal(world.emails.length, 1);
    assert.equal(world.emails[0].to, 'pat@example.com');
    assert.ok(world.emails[0].text.includes(key));

    assert.equal((await call(resendKey, { method: 'POST', body: { email: 'nope' } })).status, 422);
    assert.deepEqual((await call(resendKey, { method: 'POST', body: { email: 'pat@example.com', company: 'Acme' } })).body, { ok: true });
    assert.equal(world.emails.length, 1, 'the honeypot sends nothing');
});

test('"send my key again" while the email service is down uses up none of the three a day', async () => {
    process.env.RESEND_API_KEY = 're_test';
    await buy('yearly', { email: 'pat@example.com' });
    world.emails.length = 0;
    const again = () => call(resendKey, { method: 'POST', body: { email: 'pat@example.com' }, headers: { 'x-forwarded-for': `192.0.2.${++at}` } });
    let at = 100;
    world.emailFails = true;
    for (const said of await Promise.all([again(), again(), again()])) assert.deepEqual(said.body, { ok: true });
    world.emailFails = false;
    await Promise.all([again(), again(), again(), again()]);
    assert.equal(world.emails.length, 3);
});

test('"send my key again" finds a license bought before the email index existed', async () => {
    process.env.RESEND_API_KEY = 're_test';
    const old = 'CAD-AAAA-BBBB-CCCC-DDDD';
    world.kv.set(`lic:${old}`, new Map(Object.entries({ email: 'early@example.com', plan: 'monthly', status: 'active', customer: 'cus_early' })));
    world.stripe.customers.cus_early = { id: 'cus_early', email: 'early@example.com' };
    world.stripe.sessions.cs_test_early0000000 = { id: 'cs_test_early0000000', customer: 'cus_early', metadata: { product: 'cadence-pro', plan: 'monthly', license_key: old } };
    await call(resendKey, { method: 'POST', body: { email: 'early@example.com' } });
    assert.equal(world.emails.length, 1);
    assert.ok(world.emails[0].text.includes(old));
    assert.ok(world.kv.get(`lic:cust:cus_early`).has(old), 'remembered for next time');
});

test('"send my key again" is limited per visitor and per address, and off without a provider', async () => {
    assert.deepEqual((await call(resendKey, { method: 'GET' })).body, { enabled: false });
    assert.equal((await call(resendKey, { method: 'POST', body: { email: 'pat@example.com' } })).status, 503);

    process.env.RESEND_API_KEY = 're_test';
    assert.deepEqual((await call(resendKey, { method: 'GET' })).body, { enabled: true });
    await buy('yearly', { email: 'pat@example.com' });
    world.emails.length = 0;
    const statuses = [];
    for (let i = 0; i < 4; i++) {
        statuses.push((await call(resendKey, { method: 'POST', body: { email: 'pat@example.com' }, headers: { 'x-forwarded-for': `192.0.2.${100 + i}` } })).status);
    }
    assert.deepEqual(statuses, [200, 200, 200, 200]);
    assert.equal(world.emails.length, 3, 'at most three emails a day to one address');

    const flood = [];
    for (let i = 0; i < 7; i++) flood.push((await call(resendKey, { method: 'POST', body: { email: `x${i}@example.com` }, headers: { 'x-forwarded-for': '192.0.2.200' } })).status);
    assert.deepEqual(flood, [200, 200, 200, 200, 200, 429, 429]);
});

// ---- containment: activation must never alter the account store -----------

const mac = (n) => ({ id: String(n).repeat(32), name: 'Fixture' });
const phone = (c) => c.repeat(64);

test('same checkout email, phone claims and copied computer ids cannot enroll or discover an account', async () => {
    const email = 'owner@example.invalid';
    const owner = await buy('monthly', { email });
    const other = await buy('yearly', { email: email.toUpperCase() });
    const separate = await buy('monthly', { email: 'another@example.invalid' });
    const hash = crypto.createHash('sha256').update(email).digest('hex');
    world.kv.set('acct:h:e:' + hash, 'legacy');
    world.kv.set('acct:h:p:' + phone('a'), 'legacy');
    world.kv.set('acct:legacy:secret', 'b'.repeat(64));
    world.kv.set('acct:legacy:macs', new Map([[mac(1).id, JSON.stringify({ n: 'Existing', t: now() })]]));
    const accounts = () => structuredClone([...world.kv].filter(([k]) => k.startsWith('acct:')));
    const before = accounts();
    for (const [key, computer] of [[other.key, mac(2)], [separate.key, mac(1)], [owner.key, mac(1)]]) {
        const claims = { computer, phones: [phone('a')] };
        const granted = await activate(key, claims);
        assert.equal(granted.status, 200);
        assert.ok(granted.body.token);
        assert.equal(granted.body.account, undefined);
        const roster = await activate(key, { ...claims, roster: true });
        assert.deepEqual(roster.body, { account: null });
        assert.deepEqual(accounts(), before);
    }
});

test('paid renewal works without an account lookup, including a client without a computer id', async () => {
    const { key } = await buy('monthly');
    const real = globalThis.fetch;
    let touched = false;
    globalThis.fetch = async (url, init) => {
        if (init?.body?.includes?.('acct:')) touched = true;
        return real(url, init);
    };
    try {
        const r = await activate(key, {});
        assert.equal(r.status, 200);
        assert.ok(r.body.token);
        assert.equal(touched, false);
        assert.equal(r.body.account, undefined);
    } finally { globalThis.fetch = real; }
});

// ---- the free trial -------------------------------------------------------

const DEVICE = 'mac-0123456789abcdef0123456789abcdef';
const OTHER = 'mac-ffffffffffffffffffffffffffffffff';
const startTrial = (device = DEVICE, extra = {}) =>
    call(license, { method: 'POST', body: { trial: true, device, device_name: 'Studio', ...extra }, headers: { 'x-forwarded-for': freshIp() } });

test('a Mac gets 14 days of Pro with no card, and only once', async () => {
    const logs = await captureLogs(async () => {
        const first = await startTrial();
        assert.equal(first.status, 200);
        assert.equal(first.body.plan, 'trial');
        assert.match(first.body.key, /^CAD(-[A-Z2-9]{4}){4}$/);
        const claims = verifyToken(first.body.token);
        assert.equal(claims.plan, 'trial');
        // The token ends when the trial does: no grace on top.
        assert.equal(claims.exp, first.body.ends_at);
        assert.ok(Math.abs(first.body.ends_at - (now() + 14 * 86400)) < 5, '14 days from now');
        assert.equal(first.body.email, '');
        assert.equal(first.body.account, undefined, 'no email, so no account by one');

        // Asking again (a reinstall, a second click) is the same trial, not a new one.
        const again = await startTrial();
        assert.equal(again.status, 200);
        assert.equal(again.body.key, first.body.key);
        assert.equal(again.body.ends_at, first.body.ends_at);

        // The key refreshes like any license, from that Mac.
        const refreshed = await activate(first.body.key, { device: DEVICE });
        assert.equal(refreshed.status, 200);
        assert.equal(refreshed.body.plan, 'trial');
        assert.equal(verifyToken(refreshed.body.token).exp, first.body.ends_at);
    });
    assert.equal(logs.match(/\[funnel\] trial_started/g)?.length, 1, 'counted once');
    // Nothing went to Stripe and nobody was emailed.
    assert.equal(Object.keys(world.stripe.sessions).length, 0);
    assert.equal(world.emails.length, 0);
});

test('a trial that is over stays over on that Mac, and a trial key does nothing on another Mac', async () => {
    const first = await startTrial();
    const other = await activate(first.body.key, { device: 'mac-ffffffffffffffffffffffffffffffff' });
    assert.equal(other.status, 402);
    assert.equal(other.body.reason, 'trial_other_mac');

    world.kv.get(`lic:${first.body.key}`).set('period_end', String(now() - 60));
    const over = await startTrial();
    assert.equal(over.status, 402);
    assert.deepEqual({ plan: over.body.plan, reason: over.body.reason }, { plan: 'trial', reason: 'trial_ended' });
    const refresh = await activate(first.body.key, { device: DEVICE });
    assert.equal(refresh.status, 402);
    assert.equal(refresh.body.reason, 'trial_ended');

    // Another Mac still has its own.
    const second = await startTrial('mac-ffffffffffffffffffffffffffffffff');
    assert.equal(second.status, 200);
    assert.notEqual(second.body.key, first.body.key);
});

test('a trial needs to say which Mac it is for', async () => {
    assert.equal((await call(license, { method: 'POST', body: { trial: true } })).status, 422);
    assert.equal((await call(license, { method: 'POST', body: { trial: true, device: 'x' } })).status, 422);
});

test('buying during a trial gives a paid license of its own', async () => {
    const trial = await startTrial();
    const { key } = await buy('yearly', { email: 'sam@example.com' });
    assert.notEqual(key, trial.body.key);
    const paid = await activate(key, { device: DEVICE });
    assert.equal(paid.status, 200);
    assert.equal(paid.body.plan, 'yearly');
});

const idOf = (key) => crypto.createHash('sha256').update(key).digest('hex').slice(0, 16);
const afterOf = async (key, device) => {
    const r = await activate(key, device ? { device } : {});
    assert.equal(r.status, 200);
    return verifyToken(r.body.token).after;
};

test('the first license bought after a trial and used on its Mac names that trial, for good', async () => {
    const trial = await startTrial();
    assert.equal(verifyToken(trial.body.token).after, undefined);
    const { key } = await buy('yearly', { email: 'sam@example.com' });
    assert.equal(await afterOf(key), undefined, 'nobody said which Mac');
    assert.equal(await afterOf(key, OTHER), undefined, 'another Mac');
    assert.equal(await afterOf(key, DEVICE), idOf(trial.body.key));
    assert.equal(await afterOf(key, OTHER), idOf(trial.body.key), 'on every Mac of that license from now on');
    // Whoever gets the Mac later is someone else.
    const next = await buy('monthly', { email: 'else@example.com' });
    assert.equal(await afterOf(next.key, DEVICE), undefined);
    assert.equal(await afterOf(key, DEVICE), idOf(trial.body.key));
    // The trial's own token never names anything, and it is still that Mac's.
    assert.equal(await afterOf(trial.body.key, DEVICE), undefined);
});

test('a license bought long after the trial ended does not name it, and leaves it to nobody else either', async () => {
    const trial = await startTrial();
    const ended = (days) => world.kv.get(`lic:${trial.body.key}`).set('period_end', String(now() - days * 86400));
    const { key } = await buy('yearly', { email: 'new@example.com' });
    ended(61);
    assert.equal(await afterOf(key, DEVICE), undefined);
    assert.equal(world.kv.has(`trial:next:${trial.body.key}`), false);
    ended(59);
    assert.equal(await afterOf(key, DEVICE), idOf(trial.body.key));
});

test('a license bought before the trial does not name it, and a second Mac\'s trial does not replace the first', async () => {
    const { key } = await buy('yearly', { email: 'sam@example.com' });
    world.kv.get(`lic:${key}`).set('issued', String(now() - 86400));
    const trial = await startTrial();
    assert.equal(await afterOf(key, DEVICE), undefined);
    const later = await buy('yearly', { email: 'lee@example.com' });
    assert.equal(await afterOf(later.key, DEVICE), idOf(trial.body.key));
    await startTrial(OTHER);
    assert.equal(await afterOf(later.key, OTHER), idOf(trial.body.key));
});


test('a customer match alone cannot revoke a Pro license on a lost dispute', async () => {
    const { session, key } = await buy('monthly');
    world.stripe.payment_intents.pi_unknown = { id: 'pi_unknown', customer: session.customer, metadata: {} };
    await event('charge.dispute.closed', { payment_intent: 'pi_unknown', status: 'lost' });
    assert.equal(lic(key).status, 'active');
    assert.equal(world.stripe.subscriptions[session.subscription].status, 'active');
});

test('disabled credits request redelivery without cancelling Pro for top-up or monthly disputes', async () => {
    const { session, key } = await buy('monthly');
    delete process.env.CADENCE_CREDITS;
    const product = load('_credits').PRODUCTS.test;
    const lid = load('_billing').licenseId(key);
    const pi = { id: 'pi_credit', object: 'payment_intent', customer: session.customer, livemode: false };
    world.stripe.payment_intents.pi_credit = { ...pi, metadata: { product, lid, kind: 'topup' } };
    const dispute = { id: 'du_credit', status: 'lost', payment_intent: pi.id, livemode: false };
    assert.equal((await event('charge.dispute.closed', dispute)).status, 500);
    world.stripe.payment_intents.pi_credit = { ...pi, metadata: {} };
    world.stripe.invoices.in_credit = { id: 'in_credit', object: 'invoice', pi: pi.id, livemode: false,
        parent: { subscription_details: { metadata: { product, lid, kind: 'monthly' } } } };
    assert.equal((await event('charge.dispute.closed', dispute)).status, 500);
    assert.equal(lic(key).status, 'active');
    assert.equal(world.stripe.subscriptions[session.subscription].status, 'active');
    assert.equal(world.stripe.calls.filter(c => c.method === 'DELETE').length, 0);
});
