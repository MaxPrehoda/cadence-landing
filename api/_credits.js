// Test purchases of Cadence service. Stripe decides whether a payment
// succeeded. The relay deduplicates by payment intent or paid invoice.
const { createHmac } = require('node:crypto');
const { stripe, kv } = require('./_billing');

const PRODUCT = 'cadence-credits-test-v1';
const PRICE_CENTS = 1000;
const GRANT = 6_400_000;
const monthlyKey = lid => 'credits:test:monthly:' + lid;

function enabled() {
    return process.env.CADENCE_CREDITS === 'test' && process.env.VERCEL_ENV !== 'production' &&
        /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY || '') &&
        process.env.CADENCE_CREDITS_SECRET?.length >= 32 &&
        /^https:\/\/[a-z0-9.-]+$/.test(process.env.CADENCE_CREDITS_RELAY || '');
}

async function deliver(receipt) {
    const body = JSON.stringify(receipt);
    const time = String(Date.now());
    const signature = createHmac('sha256', process.env.CADENCE_CREDITS_SECRET)
        .update(time + '.' + body).digest('hex');
    const response = await fetch(process.env.CADENCE_CREDITS_RELAY + '/api/credits/payment', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), body,
        headers: { 'content-type': 'application/json', 'x-credits-time': time, 'x-credits-signature': signature },
    });
    if (!response.ok || (await response.json()).ok !== true) throw new Error('credit delivery failed');
}

const invoiceMetadata = invoice => invoice.parent?.subscription_details?.metadata ??
    invoice.subscription_details?.metadata;

// Returning true skips the Pro refund/dispute path, which can otherwise
// revoke every license associated with the same Stripe customer.
async function creditEvent(type, obj, invoiceForPayment) {
    // Routing is independent of availability. Never let a disabled credit
    // event enter the Pro handler or acknowledge it before it can be applied.
    function requireDelivery() {
        if (!enabled() || obj.livemode !== false) throw new Error('credit delivery disabled');
    }
    let payment = obj;
    let refund = 0;
    if (type === 'checkout.session.expired' || type === 'customer.subscription.deleted') {
        const meta = obj.metadata;
        if (meta?.product !== PRODUCT) return false;
        requireDelivery();
        if (meta.kind === 'monthly') {
            // A delayed cancellation must never unlock a newer subscription.
            await kv([['EVAL', "if redis.call('get',KEYS[1]) == ARGV[1] then return redis.call('del',KEYS[1]) end return 0",
                1, monthlyKey(meta.lid), meta.request_id]]);
        }
        return true;
    }
    if (['charge.refunded', 'charge.dispute.created', 'charge.dispute.closed'].includes(type)) {
        if (!obj.payment_intent) return false;
        const pi = await stripe('GET', 'payment_intents/' + obj.payment_intent);
        payment = pi;
        if (pi.metadata?.product !== PRODUCT) {
            // Only test-mode purchases can be ours. The legacy live refund
            // handler has its own policy for restricted invoice permissions.
            if (obj.livemode !== false && pi.livemode !== false) return false;
            const invoice = await invoiceForPayment(obj, pi);
            if (!invoice) return false;
            payment = await stripe('GET', 'invoices/' + invoice);
        }
        // A won dispute needs manual review before restoration. Never
        // regrant on a delayed success or out-of-order dispute event.
        refund = type === 'charge.refunded' ? obj.amount_refunded : PRICE_CENTS;
    } else if (!['payment_intent.succeeded', 'invoice.paid'].includes(type)) return false;

    const monthly = payment.object === 'invoice' || Boolean(invoiceMetadata(payment));
    const meta = monthly ? invoiceMetadata(payment) : payment.metadata;
    if (meta?.product !== PRODUCT) return false;
    requireDelivery();
    const line = monthly && payment.lines?.data?.[0];
    const valid = monthly
        ? payment.status === 'paid' && payment.amount_paid === PRICE_CENTS && !payment.paid_out_of_band &&
          payment.lines?.data?.length === 1 && !payment.lines.has_more && line.amount === PRICE_CENTS &&
          Number.isSafeInteger(line.period?.end) && line.period.end > line.period.start && /^in_/.test(payment.id)
        : payment.object === 'payment_intent' && payment.status === 'succeeded' &&
          payment.amount_received === PRICE_CENTS && /^pi_/.test(payment.id);
    if (!valid || payment.livemode !== false || payment.currency !== 'usd' ||
        meta.kind !== (monthly ? 'monthly' : 'topup') || !/^[a-f0-9]{16}$/.test(meta.lid) ||
        !Number.isInteger(refund) || refund < 0 || refund > PRICE_CENTS) throw new Error('invalid credit payment');
    await deliver({
        license_id: meta.lid, payment_id: payment.id, kind: meta.kind,
        expires_at: monthly ? line.period.end * 1000 : null,
        grant_micros: GRANT, reversed_micros: Math.ceil(GRANT * refund / PRICE_CENTS),
    });
    return true;
}

module.exports = { PRODUCT, PRICE_CENTS, GRANT, monthlyKey, enabled, creditEvent };
