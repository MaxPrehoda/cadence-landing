import test from 'node:test';
import assert from 'node:assert/strict';
import { verify } from 'node:crypto';
import { call, install } from './mocks.mjs';
import billing from '../api/_billing.js';
import checkout from '../api/checkout.js';
import license from '../api/license.js';

const key = 'CAD-AAAA-BBBB-CCCC-DDDD';
const customer = 'cus_preview';
const subscription = 'sub_preview';
const grant = 100000;

// Signed preview claims only. No invoice variant here defines a new policy.
async function fixture(t, plan, cents) {
    const world = install();
    Object.assign(process.env, {
        VERCEL_ENV: 'preview', CADENCE_CREDITS: 'test',
        CADENCE_CREDITS_RELAY: 'https://relay.test', CADENCE_CREDITS_SECRET: 'x'.repeat(32),
        CADENCE_PRO_CREDIT_MICROS: String(grant),
    });
    delete process.env.CADENCE_PRO_CREDIT_YEARLY;
    const start = Math.floor(Date.now() / 1000) - 60;
    const end = start + (plan === 'monthly' ? 31 : 365) * 86400;
    const price = { id: 'price_' + plan };
    await billing.kv([['SET', 'lic:sub:' + subscription, key]]);
    await billing.setLicense(key, { customer, subscription, plan, status: 'active', period_end: end });
    world.stripe.subscriptions[subscription] = {
        id: subscription, customer, status: 'active', livemode: false, current_period_end: end,
        items: { data: [{ price }] }, latest_invoice: 'in_preview',
    };
    t.after(() => assert.ok(world.stripe.calls.every(c => c.method === 'GET')));
    return async ({ paid = cents, line = cents, discount = 0, tax = 0 } = {}) => {
        world.stripe.invoices.in_preview = {
            id: 'in_preview', status: 'paid', currency: 'usd', livemode: false, customer,
            parent: { subscription_details: { subscription } }, amount_paid: paid,
            total_discount_amounts: discount ? [{ amount: discount }] : [],
            total_taxes: tax ? [{ amount: tax }] : [],
            lines: { data: [{ amount: line, pricing: { price_details: { price: price.id } },
                period: { start, end } }] },
        };
        const response = await call(license, { method: 'POST', body: { key } });
        assert.equal(response.status, 200);
        const [payload, signature] = response.body.token.split('.');
        assert.ok(verify(null, Buffer.from(payload), world.publicKey, Buffer.from(signature, 'base64url')));
        const claims = JSON.parse(Buffer.from(payload, 'base64url'));
        assert.equal(claims.lid, billing.licenseId(key));
        assert.equal(claims.plan, plan);
        assert.equal(claims.paid, end);
        return claims;
    };
}

for (const [plan, cents] of [['monthly', 2000], ['yearly', 20000]]) {
    test(plan + ' preview Checkout accepts promotion codes with automatic tax toggled', async () => {
        const world = install();
        process.env.VERCEL_ENV = 'preview';
        for (const automatic of [false, true]) {
            process.env.CADENCE_STRIPE_TAX = automatic ? '1' : '0';
            const result = await call(checkout, { query: { plan } });
            assert.equal(result.status, 303);
            const session = Object.values(world.stripe.sessions).at(-1);
            assert.equal(result.location, session.url);
            assert.equal(session.request['line_items[0][price]'], 'price_' + plan);
            assert.equal(session.request.allow_promotion_codes, 'true');
            assert.equal(session.request['automatic_tax[enabled]'], automatic ? 'true' : undefined);
        }
    });

    test(plan + ' preview invoice deltas preserve paid Pro and omit the allowance', async t => {
        const refresh = await fixture(t, plan, cents);
        if (plan === 'yearly') {
            assert.equal(Object.hasOwn(await refresh(), 'ai_micros'), false);
            process.env.CADENCE_PRO_CREDIT_YEARLY = 'test';
        }
        assert.equal((await refresh()).ai_micros, grant);
        for (const [name, variant] of [
            ['discount', { paid: cents - 1, discount: 1 }],
            ['exclusive tax', { paid: cents + 1, tax: 1 }],
            ['discounted line', { line: cents - 1, paid: cents - 1, discount: 1 }],
            ['adjusted line with unchanged total', { line: cents - 1, tax: 1 }],
            ['fully discounted', { paid: 0, discount: cents }],
        ]) {
            const claims = await refresh(variant);
            assert.equal(Object.hasOwn(claims, 'ai_micros'), false, name);
            t.diagnostic(JSON.stringify({ plan, name, paid: variant.paid ?? cents, line: variant.line ?? cents,
                paidPro: true, allowancePresent: Object.hasOwn(claims, 'ai_micros') }));
        }
        assert.equal((await refresh()).ai_micros, grant);
        process.env.CADENCE_CREDITS = 'off';
        assert.equal(Object.hasOwn(await refresh(), 'ai_micros'), false);
    });

    test(plan + ' exact amounts with offsetting discount and tax exercise the current amount check', async t => {
        const refresh = await fixture(t, plan, cents);
        if (plan === 'yearly') process.env.CADENCE_PRO_CREDIT_YEARLY = 'test';
        // Characterize the existing equality check. Tax and discount metadata
        // alone do not determine eligibility in this preview.
        assert.equal((await refresh({ discount: 1, tax: 1 })).ai_micros, grant);
        process.env.VERCEL_ENV = 'production';
        assert.equal(Object.hasOwn(await refresh({ discount: 1, tax: 1 }), 'ai_micros'), false);
    });
}
