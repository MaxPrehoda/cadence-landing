// A Pro add-on and a new Pro subscription can both be called "monthly".
// A misdirected credit purchase must never open a subscription Checkout.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { install, call } from './mocks.mjs';

function setup() {
    const world = install();
    const checkout = createRequire(import.meta.url)('../api/checkout.js');
    return { world, checkout };
}

for (const kind of ['monthly', 'topup']) {
    test(`reject a ${kind} credit purchase at the license endpoint`, async () => {
        const { world, checkout } = setup();
        const query = { plan: 'monthly', kind };
        const result = await call(checkout, { query });
        assert.equal(result.status, 400);
        assert.equal(result.location, undefined);
        assert.deepEqual(world.stripe.calls, []);
    });
}

test('a credit POST cannot create a new license', async () => {
    const { world, checkout } = setup();
    const result = await call(checkout, {
        method: 'POST', query: { plan: 'monthly' },
        body: { kind: 'topup', consent: true, request_id: 'test_purchase_123' },
    });
    assert.equal(result.status, 405);
    assert.deepEqual(world.stripe.calls, []);
});
