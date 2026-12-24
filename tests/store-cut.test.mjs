// The store fails at every single command of a purchase, a trial and a refund,
// or its answer gets lost. Whoever asks again, as Stripe and the app do, has to
// find it whole.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { install, call, signedEvent } from './mocks.mjs';

const require = createRequire(import.meta.url);
const DAY = 86400;
const now = () => Math.floor(Date.now() / 1000);

function fresh() {
    const world = install();
    for (const k of Object.keys(require.cache)) if (k.includes('/api/')) delete require.cache[k];
    const api = (name) => require(`../api/${name}.js`);
    const lic = (key) => Object.fromEntries(world.kv.get(`lic:${key}`) || []);
    return { world, api, lic };
}

/// One run for every command at which the store can go, until none is hit.
async function atEveryCommand(run) {
    const { log, error } = console;
    console.log = console.error = () => {};
    try {
        for (const how of ['off', 'lost']) {
            for (let at = 1, hit = true; hit; at++) {
                assert.ok(at < 60);
                const w = fresh();
                hit = await run(w, (go) => cutting(w.world, at, how, go), `${how} at command ${at}`);
            }
        }
    } finally {
        console.log = log;
        console.error = error;
    }
}
async function cutting(world, at, how, go) {
    const cut = (world.cut = { at, how });
    const answer = await go();
    world.cut = null;
    return { answer, hit: !!cut.hit };
}

/// As Stripe does: again after a while, until it hears a 200.
async function delivered(world, first, send) {
    for (let r = first, n = 0; r.status !== 200; n++) {
        assert.ok(n < 4, 'Stripe would never hear a 200');
        for (const [k] of world.expires) if (k.startsWith('lic:mailing:')) world.kv.delete(k); // a minute later
        r = await send();
    }
}

function bought(world) {
    const claim = 'c'.repeat(32);
    const metadata = { product: 'cadence-pro', plan: 'yearly', license_key: 'CAD-ABCD-EFGH-JKLM-NPQR', claim, claim_by: 'someone' };
    const S = world.stripe;
    S.customers.cus_1 = { id: 'cus_1', email: 'buyer@example.com' };
    S.subscriptions.sub_1 = { id: 'sub_1', status: 'active', customer: 'cus_1', cancel_at_period_end: false, cancel_at: null, metadata, latest_invoice: 'in_1',
        items: { data: [{ current_period_end: now() + 300 * DAY, price: { id: 'price_yearly' } }] } };
    S.invoices.in_1 = { id: 'in_1', pi: 'pi_1', customer: 'cus_1', subscription: 'sub_1' };
    S.payment_intents.pi_1 = { id: 'pi_1', customer: 'cus_1', metadata: {} };
    return (S.sessions.cs_test_abcdefghijkl = { id: 'cs_test_abcdefghijkl', mode: 'subscription', status: 'complete', payment_status: 'paid', customer: 'cus_1',
        customer_details: { email: 'buyer@example.com' }, subscription: 'sub_1', metadata, created: now() });
}

test('a purchase: the license, all that leads to it, and its email', async () => {
    await atEveryCommand(async ({ world, api, lic }, cut, where) => {
        process.env.RESEND_API_KEY = 're_test';
        const session = bought(world);
        const key = session.metadata.license_key;
        const send = () => call(api('stripe-webhook'), signedEvent('checkout.session.completed', session));
        const { answer, hit } = await cut(send);
        await delivered(world, answer, send);
        assert.equal(lic(key).status, 'active', where);
        assert.equal(world.kv.get('lic:sub:sub_1'), key, `${where}: a refund finds it`);
        assert.ok(world.kv.get('lic:cust:cus_1')?.has(key), where);
        assert.ok([...world.kv].some(([k, v]) => k.startsWith('lic:email:') && v.has(key)), `${where}: "send my key again" finds it`);
        assert.equal(world.kv.get(`lic:claim:${session.metadata.claim}`), key, `${where}: the app that waits gets it`);
        assert.ok(world.emails.length >= 1, `${where}: the key is mailed`);
        assert.equal([...world.kv.keys()].filter((k) => /^lic:CAD-/.test(k)).length, 1, where);
        return hit;
    });
});

test('a trial: a Mac whose first try broke off gets its 14 days, once', async () => {
    await atEveryCommand(async ({ world, api, lic }, cut, where) => {
        const ask = () => call(api('license'), { method: 'POST', body: { trial: true, device: 'mac-0123456789' } });
        const { hit } = await cut(ask);
        const r = await ask();
        assert.equal(r.status, 200, `${where}: ${JSON.stringify(r.body)}`);
        assert.ok(Math.abs(r.body.ends_at - now() - 14 * DAY) < 5, where);
        assert.equal(lic(r.body.key).device, 'mac-0123456789');
        const again = await ask();
        assert.deepEqual([again.body.key, again.body.ends_at], [r.body.key, r.body.ends_at], where);
        assert.equal([...world.kv.keys()].filter((k) => /^lic:CAD-/.test(k)).length, 1, where);
        return hit;
    });
});

test('a refund: the license is off and the subscription ended', async () => {
    await atEveryCommand(async ({ world, api, lic }, cut, where) => {
        const session = bought(world);
        await call(api('stripe-webhook'), signedEvent('checkout.session.completed', session));
        const send = () => call(api('stripe-webhook'), signedEvent('charge.refunded', { payment_intent: 'pi_1', refunded: true, invoice: 'in_1' }));
        const { answer, hit } = await cut(send);
        await delivered(world, answer, send);
        assert.deepEqual([lic(session.metadata.license_key).status, world.stripe.subscriptions.sub_1.status], ['revoked', 'canceled'], where);
        return hit;
    });
});

test('a top-up: one page to pay on, and the credits for what was paid there', async (t) => {
    const real = Date.now();
    let clock = real;
    t.mock.method(Date, 'now', () => clock);
    await atEveryCommand(async ({ world, api, lic }, cut, where) => {
        clock = real;
        Object.assign(process.env, { CADENCE_CREDITS: 'test', VERCEL_ENV: 'preview',
            CADENCE_CREDITS_RELAY: 'https://relay.test', CADENCE_CREDITS_SECRET: 'x'.repeat(32) });
        const key = 'CAD-AAAA-BBBB-CCCC-DDDD';
        // Made by hand: its Stripe customer comes with the first top-up.
        await api('_billing').setLicense(key, { plan: 'comp', status: 'active' });
        const told = [];
        const stores = globalThis.fetch;
        globalThis.fetch = async (url, init) => {
            if (url !== 'https://relay.test/api/credits/payment') return stores(url, init);
            told.push(JSON.parse(init.body));
            return Response.json({ ok: true });
        };
        const ask = (request_id = 'fixture_request_01') =>
            call(api('credits-checkout'), { method: 'POST', body: { key, kind: 'topup', consent: true, request_id } });
        const { hit } = await cut(() => ask());
        // The person presses again, at once and half a minute later; then on another computer.
        const pages = [];
        for (const [wait, id] of [[0], [31_000], [0, 'fixture_request_02']]) {
            clock += wait;
            pages.push(await ask(id));
        }
        assert.deepEqual(pages.slice(1).map((r) => r.status), [200, 200], `${where}: ${JSON.stringify(pages.map((r) => r.body))}`);
        assert.ok(pages[0].status === 200 || pages[0].body.error === 'checkout_in_progress', `${where}: ${JSON.stringify(pages[0])}`);
        assert.equal(new Set(pages.filter((r) => r.status === 200).map((r) => r.body.url)).size, 1, `${where}: one page`);
        const [session, ...more] = Object.values(world.stripe.sessions);
        assert.deepEqual(more, [], where);
        assert.equal(Object.keys(world.stripe.customers).length, 1, where);

        const customer = lic(key).customer;
        Object.assign(session, { customer, livemode: false, status: 'complete', payment_intent: 'pi_1' });
        const pi = { id: 'pi_1', object: 'payment_intent', customer, livemode: false, status: 'succeeded', currency: 'usd', amount_received: 1000, metadata: session.metadata };
        world.stripe.payment_intents.pi_1 = pi;
        assert.equal((await call(api('stripe-webhook'), signedEvent('payment_intent.succeeded', pi))).status, 200, where);
        assert.equal((await ask()).body.error, 'checkout_paid', where);
        assert.deepEqual(told.map((d) => [d.payment_id, d.grant_micros]), [['pi_1', 6_900_000]], where);
        return hit;
    });
});

test('a paid or refunded top-up: the relay hears of it once Stripe has a 200', async () => {
    for (const [type, back] of [['payment_intent.succeeded', 0], ['charge.refunded', 6_900_000], ['charge.dispute.created', 6_900_000]]) {
        await atEveryCommand(async ({ world, api }, cut, where) => {
            Object.assign(process.env, { CADENCE_CREDITS: 'test', VERCEL_ENV: 'preview',
                CADENCE_CREDITS_RELAY: 'https://relay.test', CADENCE_CREDITS_SECRET: 'x'.repeat(32) });
            const key = 'CAD-AAAA-BBBB-CCCC-DDDD';
            await api('_billing').setLicense(key, { plan: 'monthly', customer: 'cus_1', status: 'active', period_end: 2_100_000_000 });
            const told = [];
            const stores = globalThis.fetch;
            globalThis.fetch = async (url, init) => {
                if (url !== 'https://relay.test/api/credits/payment') return stores(url, init);
                told.push(JSON.parse(init.body));
                return Response.json({ ok: true });
            };
            assert.equal((await call(api('credits-checkout'), { method: 'POST', body: { key, kind: 'topup', consent: true, request_id: 'fixture_request_01' } })).status, 200);
            const [session] = Object.values(world.stripe.sessions);
            Object.assign(session, { customer: 'cus_1', livemode: false, status: 'complete', payment_intent: 'pi_1' });
            const pi = { id: 'pi_1', object: 'payment_intent', customer: 'cus_1', livemode: false, status: 'succeeded', currency: 'usd', amount_received: 1000, metadata: session.metadata };
            world.stripe.payment_intents.pi_1 = pi;
            const about = back ? { payment_intent: 'pi_1', livemode: false, amount_refunded: 1000, refunded: true } : pi;
            const send = () => call(api('stripe-webhook'), signedEvent(type, about));
            const { answer, hit } = await cut(send);
            await delivered(world, answer, send);
            assert.ok(told.length >= 1 && told.every((d) => d.payment_id === 'pi_1' && d.reversed_micros === back), `${type}, ${where}: ${JSON.stringify(told)}`);
            assert.equal(Object.fromEntries(world.kv.get(`lic:${key}`)).status, 'active', where);
            return hit;
        });
    }
});
