// Stripe delivers events more than once, late and in any order, also at the
// same moment. The license has to come out the same.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { install, call, signedEvent } from './mocks.mjs';

const require = createRequire(import.meta.url);
const DAY = 86400;
const now = () => Math.floor(Date.now() / 1000);
const KEY = 'CAD-ABCD-EFGH-JKLM-NPQR';

const orders = (all) => (all.length < 2 ? [all] : all.flatMap((x, i) => orders(all.toSpliced(i, 1)).map((rest) => [x, ...rest])));

/// Every order, one after the other and at the same moment, each a second time.
async function inEveryOrder(names, before, look) {
    const { log, error } = console;
    console.log = console.error = () => {};
    try {
        for (const order of orders(names)) for (const together of [false, true]) {
            const world = install();
            process.env.RESEND_API_KEY = 're_test';
            for (const k of Object.keys(require.cache)) if (k.includes('/api/')) delete require.cache[k];
            const S = world.stripe;
            const metadata = { product: 'cadence-pro', plan: 'monthly', license_key: KEY };
            const sub = (S.subscriptions.sub_1 = { id: 'sub_1', status: 'active', customer: 'cus_1', cancel_at_period_end: false, cancel_at: null, metadata, latest_invoice: 'in_1',
                items: { data: [{ current_period_end: now() + 30 * DAY, price: { id: 'price_monthly' } }] } });
            S.customers.cus_1 = { id: 'cus_1', email: 'buyer@example.com' };
            S.invoices.in_1 = { id: 'in_1', pi: 'pi_1', customer: 'cus_1', subscription: 'sub_1' };
            S.payment_intents.pi_1 = { id: 'pi_1', customer: 'cus_1', metadata: {} };
            const session = (S.sessions.cs_test_abcdefghijkl = { id: 'cs_test_abcdefghijkl', mode: 'subscription', status: 'complete', payment_status: 'paid', customer: 'cus_1',
                customer_details: { email: 'buyer@example.com' }, subscription: 'sub_1', metadata, created: now() });
            const stale = structuredClone(sub);
            const events = {
                paid: ['checkout.session.completed', session],
                created: ['customer.subscription.created', stale],
                updated: ['customer.subscription.updated', stale],
                deleted: ['customer.subscription.deleted', stale],
                refunded: ['charge.refunded', { payment_intent: 'pi_1', refunded: true, invoice: 'in_1' }],
            };
            const deliver = (name) => call(require('../api/stripe-webhook.js'), signedEvent(...events[name]));
            const send = async (name) => {
                for (let n = 0; (await deliver(name)).status !== 200; n++) assert.ok(n < 4, name);
            };
            await before(send, sub, { world, deliver });
            const where = `${order.join(', ')}${together ? ' at once' : ''}`;
            for (let twice = 0; twice < 2; twice++) {
                if (together) await Promise.all(order.map(send));
                else for (const name of order) await send(name);
            }
            const keys = [...world.kv.keys()].filter((k) => /^lic:CAD-/.test(k));
            assert.deepEqual(keys, [`lic:${KEY}`], where);
            await look({ world, sub, where, lic: Object.fromEntries(world.kv.get(keys[0])), ask: () => call(require('../api/license.js'), { method: 'POST', body: { key: KEY } }) });
        }
    } finally {
        console.log = log;
        console.error = error;
    }
}

test('a purchase: one license, on, and one email', async () => {
    await inEveryOrder(['paid', 'created', 'updated'], () => {}, async ({ world, where, ask }) => {
        assert.equal((await ask()).status, 200, where);
        assert.equal(world.emails.length, 1, where);
    });
});

test('a subscription that ended while older news of it was on the way: off', async () => {
    const before = async (send, sub) => {
        await send('paid');
        sub.status = 'canceled';
    };
    await inEveryOrder(['paid', 'updated', 'deleted'], before, async ({ where, lic, ask }) => {
        assert.deepEqual([lic.status, (await ask()).status], ['canceled', 402], where);
    });
});

test('a refund beside other news of the subscription: off, and nothing is charged again', async () => {
    await inEveryOrder(['refunded', 'updated', 'deleted'], (send) => send('paid'), async ({ sub, where, ask }) => {
        assert.deepEqual([sub.status, (await ask()).status], ['canceled', 402], where);
    });
});

// The webhook was away for hours: Stripe delivers what it missed in any order, and the refund only once.
test('a refund that comes before its purchase: off, and nothing is charged again', async () => {
    await inEveryOrder(['paid', 'created', 'updated'], (send) => send('refunded'), async ({ sub, where, ask }) => {
        assert.deepEqual([sub.status, (await ask()).status], ['canceled', 402], where);
    });
});

// Nothing else turns this one off: a cancel that didn't get through has to be asked for again.
test('a refund before its purchase is delivered again until its subscription has ended', async () => {
    const before = async (send, sub, { world, deliver }) => {
        for (const status of [500, 429, 403]) {
            world.stripe.refuse = ({ method }) => method === 'DELETE' && { status, message: 'no' };
            assert.equal((await deliver('refunded')).status, 500, `the cancel answers ${status}`);
            assert.equal(sub.status, 'active');
        }
        world.stripe.refuse = null;
        assert.equal((await deliver('refunded')).status, 200);
        const cancels = () => world.stripe.calls.filter((c) => c.method === 'DELETE').length;
        const asked = cancels();
        assert.equal((await deliver('refunded')).status, 200, 'it has ended already');
        assert.equal(cancels(), asked);
    };
    await inEveryOrder(['paid', 'created'], before, async ({ sub, where, ask }) => {
        assert.deepEqual([sub.status, (await ask()).status], ['canceled', 402], where);
    });
});

test('a refund whose subscription this key may not read is no reason to deliver it for days', async () => {
    const before = async (send, sub, { world, deliver }) => {
        const answer = (status) => (world.stripe.refuse = ({ method, path }) => method === 'GET' && path.startsWith('subscriptions/') && { status, message: 'no' });
        for (const status of [401, 403, 404]) {
            answer(status);
            assert.equal((await deliver('refunded')).status, 200, `${status}`);
        }
        answer(500);
        assert.equal((await deliver('refunded')).status, 500);
        world.stripe.refuse = null;
    };
    await inEveryOrder(['paid'], before, async ({ sub }) => assert.equal(sub.status, 'active'));
});

test('a refund before its purchase ends nothing else: another product, an earlier payment, a part of it', async () => {
    const others = {
        'another product': (sub) => { sub.metadata = { product: 'spore' }; },
        'no product': (sub) => { sub.metadata = {}; },
        'an earlier payment': (sub) => { sub.latest_invoice = 'in_2'; },
    };
    for (const [what, change] of Object.entries(others)) {
        const before = async (send, sub) => {
            const own = { ...sub };
            change(sub);
            await send('refunded');
            assert.equal(sub.status, 'active', what);
            Object.assign(sub, own);
        };
        await inEveryOrder(['paid'], before, async ({ sub, ask }) => {
            assert.deepEqual([sub.status, (await ask()).status], ['active', 200], what);
        });
    }
});
