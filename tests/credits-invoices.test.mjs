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

// The rule for Pro's included credits (api/_credits.js), read from signed claims.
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
    return async ({ paid = cents, line = cents, discount = 0, tax = 0, credit = 0, at = 'both', inside, change, before = [] } = {}) => {
        for (const id of Object.keys(world.stripe.invoices)) delete world.stripe.invoices[id];
        before.forEach((status, i) => { world.stripe.invoices['in_before' + i] = { id: 'in_before' + i, customer, status, total: 20000 }; });
        world.stripe.invoices.in_preview = {
            id: 'in_preview', status: 'paid', currency: 'usd', livemode: false, customer,
            parent: { subscription_details: { subscription } }, amount_paid: paid, total: cents - discount + tax - credit,
            total_discount_amounts: discount && at !== 'line' ? [{ amount: discount }] : [],
            total_taxes: tax ? [{ amount: tax }] : [],
            lines: { data: [
                ...(credit ? [{ amount: -credit, pricing: { price_details: { price: 'price_plus_' + plan } }, period: { start, end } }] : []),
                { amount: line, discount_amounts: discount && at !== 'invoice' ? [{ amount: discount }] : [], ...inside,
                    pricing: { price_details: { price: price.id } }, period: { start, end } },
            ] },
        };
        if (change) {
            const sub = world.stripe.subscriptions[subscription];
            delete sub.current_period_end;
            Object.assign(sub.items.data[0], { current_period_start: change.start, current_period_end: change.end });
            Object.assign(world.stripe.invoices.in_preview, { amount_paid: change.paid, total: change.lines.reduce((n, l) => n + l.amount - (l.discount_amounts?.[0]?.amount ?? 0), 0), lines: { data: change.lines } });
            await billing.setLicense(key, { period_end: change.end });
        }
        const response = await call(license, { method: 'POST', body: { key } });
        assert.equal(response.status, 200);
        const [payload, signature] = response.body.token.split('.');
        assert.ok(verify(null, Buffer.from(payload), world.publicKey, Buffer.from(signature, 'base64url')));
        const claims = JSON.parse(Buffer.from(payload, 'base64url'));
        assert.equal(claims.lid, billing.licenseId(key));
        assert.equal(claims.plan, plan);
        assert.equal(claims.paid, change?.end ?? end);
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

    test(plan + ' Pro includes credits by what was paid before tax', async t => {
        const refresh = await fixture(t, plan, cents);
        if (plan === 'yearly') {
            assert.equal(Object.hasOwn(await refresh(), 'ai_micros'), false);
            process.env.CADENCE_PRO_CREDIT_YEARLY = 'test';
        }
        const half = cents / 2, tax = cents * 0.08;
        for (const [name, variant, included] of [
            ['full price', {}, true],
            ['sales tax on top', { paid: cents + tax, tax }, true],
            ['20% off', { paid: cents * 0.8, discount: cents * 0.2 }, true],
            ['20% off and tax', { paid: cents * 0.8 + tax, discount: cents * 0.2, tax }, true],
            ['exactly the least', { paid: half, discount: half }, true],
            ['a cent below it', { paid: half - 1, discount: half + 1 }, false],
            ['a cent below it, lifted over it by tax', { paid: half - 1 + tax, discount: half + 1, tax }, false],
            ['100% off', { paid: 0, discount: cents }, false],
            // The price is set to include tax: the coupon leaves the least, but tax is in it.
            ['tax inside the price', { inside: { taxes: [{ amount: tax, tax_behavior: 'inclusive' }] } }, true],
            ['tax inside the least', { paid: half, discount: half, inside: { taxes: [{ amount: tax / 2, tax_behavior: 'inclusive' }] } }, false],
            ['tax inside the least, older shape', { paid: half, discount: half, inside: { tax_amounts: [{ amount: tax / 2, inclusive: true }] } }, false],
            ['tax on top of the least, named on the line', { paid: half + tax / 2, discount: half, tax: tax / 2, inside: { taxes: [{ amount: tax / 2, tax_behavior: 'exclusive' }] } }, true],
            ['paid from credit of an earlier plan', { paid: 0, before: ['paid', 'draft'] }, true],
            ['paid from credit of a renewal that failed', { paid: 0, before: ['paid', 'open'] }, false],
            ['partly paid from it', { paid: half, before: ['open'] }, false],
            ['paid from credit of a renewal written off', { paid: 0, before: ['uncollectible'] }, false],
            ['paid from credit of a renewal voided', { paid: 0, before: ['void'] }, false],
            ['credit of a renewal that failed, on the invoice', { credit: 500, paid: cents - 500, before: ['open'] }, false],
            // Paid by card in full, nothing rests on credit.
            ['paid in full after an older invoice was voided', { before: ['void'] }, true],
            ['100% off, with credit of an earlier plan left', { paid: 0, discount: cents, credit: 500 }, false],
        ]) {
            // Stripe names the discount on the line, on the invoice, or on both.
            for (const at of ['line', 'invoice', 'both'])
                assert.equal((await refresh({ ...variant, at })).ai_micros, included ? grant : undefined, name + ', ' + at);
        }
        process.env.CADENCE_CREDITS = 'off';
        assert.equal(Object.hasOwn(await refresh(), 'ai_micros'), false);
        Object.assign(process.env, { CADENCE_CREDITS: 'test', VERCEL_ENV: 'production' });
        assert.equal(Object.hasOwn(await refresh(), 'ai_micros'), false);
    });
}

// A change to Pro inside a running period, billed at once: Stripe takes back what
// is unused of the old plan and bills Pro for the rest of the period.
const DAY = 86400;
for (const [name, { plan = 'monthly', days, left, old, off = 0, balance = 0, notYet }, included] of [
    ['Plus to Pro in the middle of the month', { days: 30, left: 15, old: 500 }, true],
    ['the same, 20% off', { days: 30, left: 15, old: 400, off: 0.2 }, true],
    ['the same, 100% off', { days: 30, left: 15, old: 0, off: 1 }, false],
    ['the same, with the difference paid from the balance', { days: 30, left: 15, old: 500, balance: 750 }, true],
    ['Plus to Pro, the difference waiting for the next invoice', { days: 30, left: 15, old: 500, notYet: true }, false],
    // 5 days: $4.17 for Plus so far and $3.33 for Pro are not a month of $10.
    ['Plus to Pro for the last five days', { days: 30, left: 5, old: 500 }, false],
    ['yearly Plus to yearly Pro after half a year', { plan: 'yearly', days: 360, left: 180, old: 5000 }, true],
    ['the same, 60% off', { plan: 'yearly', days: 360, left: 180, old: 2000, off: 0.6 }, false],
    ['yearly Plus to yearly Pro two months before the end', { plan: 'yearly', days: 360, left: 60, old: 5000 }, true],
    ['yearly Plus to yearly Pro on the last day', { plan: 'yearly', days: 360, left: 1, old: 5000 }, false],
]) for (const itemized of [false, true]) test(name + (itemized ? ', discounts named on the lines' : ''), async t => {
    const refresh = await fixture(t, plan, 0);
    process.env.CADENCE_PRO_CREDIT_YEARLY = 'test';
    const now = Math.floor(Date.now() / 1000) - 60, end = now + left * DAY, start = end - days * DAY;
    const share = left / days, list = (plan === 'yearly' ? 20000 : 2000) * share;
    const line = (price, gross, cut) => ({ period: { start: now, end }, price: { id: price },
        amount: Math.round(itemized ? gross : gross - cut), discount_amounts: itemized && cut ? [{ amount: Math.round(cut) }] : [] });
    const paid = Math.round(list * (1 - off) - old * share);
    const lines = notYet
        ? [{ amount: old, price: { id: 'price_plus_' + plan }, period: { start, end } }]
        : [line('price_plus_' + plan, -old * share, 0), line('price_' + plan, list, list * off)];
    assert.equal((await refresh({ change: { start, end, lines, paid: Math.max(0, paid - balance) } })).ai_micros, included ? grant : undefined);
});
