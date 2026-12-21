import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { install, call } from './mocks.mjs';

// A preview inherits the live store's settings. Test credits must never
// read or write it, whatever is missing or pasted wrong.
const require = createRequire(import.meta.url);
const key = 'CAD-AAAA-BBBB-CCCC-DDDD';
const body = { key, kind: 'topup', consent: true, request_id: 'fixture_request_01' };
let world, billing, checkout, waitlist;

beforeEach(() => {
    world = install();
    for (const k of Object.keys(require.cache)) if (k.includes('/api/')) delete require.cache[k];
    for (const name of ['KV_URL', 'REDIS_URL', 'UPSTASH_REDIS_REST_URL']) delete process.env[name];
    Object.assign(process.env, { CADENCE_CREDITS: 'test', VERCEL_ENV: 'preview',
        CADENCE_CREDITS_RELAY: 'https://relay.test', CADENCE_CREDITS_SECRET: 'x'.repeat(32) });
    billing = require('../api/_billing.js');
    checkout = require('../api/credits-checkout.js');
    waitlist = require('../api/waitlist.js');
});

const paid = () => billing.setLicense(key, { plan: 'monthly', customer: 'cus_test', status: 'active', period_end: 2100000000 });

test('a test purchase only ever talks to the test store', async () => {
    await paid();
    assert.equal((await call(checkout, { method: 'POST', body })).status, 200);
    assert.ok(world.stores.length > 2);
    assert.deepEqual([...new Set(world.stores)], ['test-kv.test']);
});

test('without a separate store test mode is off and touches nothing', async () => {
    const cases = [
        { CADENCE_TEST_KV_URL: '' }, { CADENCE_TEST_KV_TOKEN: '' }, { CADENCE_TEST_KV_URL: 'not a url' },
        { CADENCE_TEST_KV_URL: 'https://kv.test/' },
        { KV_REST_API_URL: '', KV_URL: 'rediss://default:t@test-kv.test:6379' },
        { KV_REST_API_URL: '', REDIS_URL: 'rediss://default:t@test-kv.test:6379' },
    ];
    for (const change of cases) {
        const saved = { ...process.env };
        Object.assign(process.env, change);
        assert.equal((await call(checkout, { method: 'POST', body })).status, 404, JSON.stringify(change));
        await assert.rejects(billing.getLicense(key), /test store not configured/);
        for (const name of Object.keys(process.env)) if (!(name in saved)) delete process.env[name];
        Object.assign(process.env, saved);
    }
    assert.deepEqual(world.stores, []);
});

test('a database without the test marker is refused before any other command', async () => {
    process.env.CADENCE_TEST_KV_URL = 'https://unmarked-kv.test';
    await assert.rejects(paid(), /not a test store/);
    await assert.rejects(paid(), /not a test store/);
    assert.equal(world.kv.size, 0);
    assert.deepEqual(world.stores, ['unmarked-kv.test', 'unmarked-kv.test']);
});

test('the waitlist is closed in test mode, and production keeps the live store', async () => {
    assert.equal((await call(waitlist, { method: 'POST', body: { email: 'a@example.com' } })).status, 503);
    assert.deepEqual(world.stores, []);
    process.env.VERCEL_ENV = 'production';
    await paid();
    assert.equal((await call(checkout, { method: 'POST', body })).status, 404);
    assert.deepEqual([...new Set(world.stores)], ['kv.test']);
});
