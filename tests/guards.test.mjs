// What must be refused or left alone, each asked for once: somebody else's
// signature, another product's payments on the shared Stripe account, a store
// that answers with an error, a form that is sent too often.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { install, call, signedEvent, WEBHOOK_SECRET } from './mocks.mjs';

const require = createRequire(import.meta.url);
const now = () => Math.floor(Date.now() / 1000);

let world, route, billing;
beforeEach(() => {
    world = install();
    for (const k of Object.keys(require.cache)) if (k.includes('/api/')) delete require.cache[k];
    route = (name) => require(`../api/${name}.js`);
    billing = route('_billing');
});
const quietly = async (go) => {
    const { log, error } = console;
    console.log = console.error = () => {};
    try { return await go(); } finally { Object.assign(console, { log, error }); }
};
const event = (type, object) => quietly(() => call(route('stripe-webhook'), signedEvent(type, object)));
const post = (name, body, ip = '203.0.113.7') => quietly(() => call(route(name), { method: 'POST', body, headers: { 'x-forwarded-for': ip } }));
/// A license as the site made it for a subscription.
async function sold(fields = {}) {
    const key = billing.newKey();
    await billing.setLicense(key, { plan: 'monthly', status: 'active', customer: 'cus_ours', subscription: 'sub_ours', period_end: now() + 86400, ...fields });
    world.kv.set('lic:sub:sub_ours', key);
    return key;
}

test('an event counts only with a fresh signature made with our secret', async () => {
    const raw = JSON.stringify({ id: 'evt_1', type: 'nothing.of.ours', data: { object: {} } });
    const sent = (t, secret) => quietly(() => call(route('stripe-webhook'), {
        method: 'POST', raw,
        headers: { 'stripe-signature': `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}` },
    }));
    assert.equal((await sent(now(), WEBHOOK_SECRET)).status, 200);
    assert.equal((await sent(now() - 301, WEBHOOK_SECRET)).status, 400, 'one that was caught and is sent again later');
    assert.equal((await sent(now() + 301, WEBHOOK_SECRET)).status, 400);
    assert.equal((await sent(now(), 'whsec_other')).status, 400);
    process.env.STRIPE_WEBHOOK_SECRET = '';
    assert.equal((await sent(now(), '')).status, 400, 'without a secret of ours nobody else has the right one');
});

test("another product's subscriptions and payments on the same Stripe account are left alone", async () => {
    const S = world.stripe;
    const key = await sold();
    S.subscriptions.sub_theirs = { id: 'sub_theirs', status: 'active', customer: 'cus_ours', metadata: { product: 'spore' }, items: { data: [] } };
    S.sessions.cs_test_theirs = { id: 'cs_test_theirs', object: 'checkout.session', mode: 'subscription', status: 'complete', payment_status: 'paid', customer: 'cus_ours', subscription: 'sub_theirs', metadata: { product: 'spore', plan: 'monthly' } };
    S.payment_intents.pi_theirs = { id: 'pi_theirs', customer: 'cus_ours', metadata: { product: 'spore' } };
    S.invoices.in_ours = { id: 'in_ours', customer: 'cus_ours', pi: 'pi_theirs', subscription: 'sub_ours' };
    const before = JSON.stringify([...world.kv].map(([k, v]) => [k, v instanceof Map || v instanceof Set ? [...v] : v]));
    for (const [type, object] of [
        ['checkout.session.completed', S.sessions.cs_test_theirs],
        ['checkout.session.async_payment_failed', S.sessions.cs_test_theirs],
        ['customer.subscription.updated', S.subscriptions.sub_theirs],
        ['charge.dispute.closed', { id: 'dp_1', payment_intent: 'pi_theirs', status: 'lost' }],
        ['charge.dispute.closed', { id: 'dp_2', payment_intent: null, status: 'lost' }],
    ]) assert.equal((await event(type, object)).status, 200, type);
    assert.equal(S.subscriptions.sub_theirs.status, 'active', 'nobody ended it');
    assert.equal((await billing.getLicense(key)).status, 'active');
    assert.equal(JSON.stringify([...world.kv].map(([k, v]) => [k, v instanceof Map || v instanceof Set ? [...v] : v])), before);
});

test('a store that answers with an error is a failure, so Stripe sends the event again', async () => {
    const key = await sold();
    world.stripe.subscriptions.sub_ours = { id: 'sub_ours', status: 'canceled', customer: 'cus_ours', metadata: { product: 'cadence-pro' }, items: { data: [{ current_period_end: now(), price: { id: 'price_monthly' } }] } };
    const whole = globalThis.fetch;
    // One command of a batch goes wrong, and the answer is a 200 all the same.
    globalThis.fetch = async (url, init) => {
        if (new URL(String(url)).host === 'kv.test' && JSON.parse(init.body).some(([cmd]) => cmd === 'HSET'))
            return new Response(JSON.stringify(JSON.parse(init.body).map(() => ({ error: 'READONLY' }))), { status: 200 });
        return whole(url, init);
    };
    assert.equal((await event('customer.subscription.deleted', { id: 'sub_ours' })).status, 500);
    globalThis.fetch = whole;
    assert.equal((await event('customer.subscription.deleted', { id: 'sub_ours' })).status, 200);
    assert.equal((await billing.getLicense(key)).status, 'canceled');
    delete process.env.KV_REST_API_URL;
    assert.equal((await event('customer.subscription.deleted', { id: 'sub_ours' })).status, 500, 'nor is one that is missing');
});

test('while another computer takes a seat, nobody gets one past the limit', async () => {
    process.env.CADENCE_MAX_DEVICES = '1';
    const key = await sold();
    world.kv.set(`lic:devlock:${key}`, '1');
    const answer = await post('license', { key, device: 'a'.repeat(32) });
    assert.equal(answer.status, 503);
    assert.equal(world.kv.get(`lic:dev:${key}`), undefined);
    world.kv.delete(`lic:devlock:${key}`);
    assert.equal((await post('license', { key, device: 'a'.repeat(32) })).status, 200);
    assert.equal((await post('license', { key, device: 'b'.repeat(32) })).status, 409);
});

test('six trials an hour from one address, and the seventh waits', async () => {
    const asked = [];
    for (let i = 0; i < 7; i++) asked.push((await post('license', { trial: true, device: String(i).repeat(32) })).status);
    assert.deepEqual(asked, [200, 200, 200, 200, 200, 200, 429]);
    assert.equal((await post('license', { trial: true, device: '8'.repeat(32) }, '198.51.100.9')).status, 200);
});

test('the page of a subscription opens only for a key that has one', async () => {
    const key = await sold();
    assert.equal((await post('portal', { key })).body.url, 'https://billing.stripe.test/session');
    assert.equal((await post('portal', { key: 'nonsense' })).status, 422);
    const other = key.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A'));
    assert.equal((await post('portal', { key: other })).status, 404);
    await billing.setLicense(key, { customer: '' });
    assert.equal((await post('portal', { key })).status, 404, 'one given as a present has nothing to pay');
    assert.equal(world.stripe.calls.filter((c) => c.path === 'billing_portal/sessions').length, 1);
});

test('the Mac link goes to an address that is one, twice a day, and five times an hour from one visitor', async () => {
    const send = (email, ip, more) => post('send-link', { email, ...more }, ip);
    assert.equal((await send('a@example.com')).status, 503, 'nothing to send with');
    assert.deepEqual((await call(route('send-link'))).body, { enabled: false });
    process.env.RESEND_API_KEY = 're_x';
    assert.deepEqual((await call(route('send-link'))).body, { enabled: true });
    assert.equal((await call(route('send-link'), { method: 'POST', raw: 'null' })).status, 400);
    for (const wrong of ['', 'a', 'a@b', 'a b@example.com', `${'x'.repeat(60)}@${'y'.repeat(200)}.com`]) assert.equal((await send(wrong)).status, 422, wrong);
    assert.equal((await send('a@example.com', undefined, { company: 'Robots' })).status, 200);
    assert.equal(world.emails.length, 0);
    world.emailFails = true;
    assert.equal((await send('b@example.com', '198.51.100.1')).status, 502);
    world.emailFails = false;
    for (let i = 0; i < 3; i++) assert.equal((await send(' A@Example.com ', `198.51.100.${10 + i}`)).status, 200);
    assert.deepEqual(world.emails.map((m) => m.to), ['a@example.com', 'a@example.com'], 'the third is not sent, and nobody is told');
    const asked = [];
    for (let i = 0; i < 6; i++) asked.push((await send(`c${i}@example.com`, '198.51.100.77')).status);
    assert.deepEqual(asked, [200, 200, 200, 200, 200, 429]);
});

test('the waiting list keeps an address once, tells nobody who is on it, and says so when the store failed', async () => {
    const join = (body) => post('waitlist', body);
    assert.deepEqual((await join({ email: ' A@Example.com ' })).body, { ok: true });
    assert.deepEqual((await join({ email: 'a@example.com' })).body, { ok: true });
    assert.equal((await join({ email: 'robot@example.com', company: 'Robots' })).status, 200);
    assert.equal((await join({ email: 'a@b' })).status, 422);
    assert.deepEqual([...world.kv.get('waitlist:iphone')], ['a@example.com']);
    world.kvDown = true;
    assert.equal((await join({ email: 'b@example.com' })).status, 502);
});

test('one visitor joins the waiting list twenty times an hour at most', async () => {
    const from = (ip, n) => call(route('waitlist'), { method: 'POST', body: { email: `p${n}@example.com` }, headers: { 'x-forwarded-for': ip } });
    const said = [];
    for (let n = 0; n < 21; n++) said.push((await from('198.51.100.5', n)).status);
    assert.deepEqual([said.filter((s) => s === 200).length, said.at(-1)], [20, 429]);
    assert.equal(world.kv.get('waitlist:iphone').size, 20);
    assert.equal((await from('198.51.100.6', 99)).status, 200);
});

test('one visitor cannot use up what Stripe answers with made-up Checkouts', async () => {
    const look = (ip) => call(route('license'), { query: { session_id: 'cs_live_madeupmadeup' }, headers: { 'x-forwarded-for': ip } });
    const yes = (ip) => call(route('license'), { method: 'POST', body: { session_id: 'cs_live_madeupmadeup', release_to_app: true }, headers: { 'x-forwarded-for': ip } });
    for (let n = 0; n < 90; n++) assert.equal((await look('198.51.100.5')).status, 404);
    const asked = world.stripe.calls.length;
    assert.deepEqual([(await look('198.51.100.5')).status, (await yes('198.51.100.5')).status], [429, 429]);
    assert.equal(world.stripe.calls.length, asked);
    assert.equal((await look('198.51.100.6')).status, 404);
});

test('usage counts take the names on the list and no others', async () => {
    for (const name of ['constructor', 'toString', '__proto__', 'nothing', 7, null]) {
        assert.equal((await call(route('telemetry'), { method: 'POST', body: { name } })).status, 422, String(name));
    }
});
