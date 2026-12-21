// Test purchases of Cadence service. Stripe decides whether a payment
// succeeded. The relay deduplicates by payment intent or paid invoice.
const { createHmac } = require('node:crypto');
const { stripe, kv, testMode, testStore, licenseId, subFields, signCreditRevocation } = require('./_billing');

const PRODUCT = 'cadence-credits-test-v1';
const PRICE_CENTS = 1000;
// Max, 2026-12-21: $10 buys $6.90 of model use. What is left after Stripe's fee
// is the margin, taken here once; the relay charges the vendor's price.
const GRANT = 6_900_000;
const requestKey = (lid, id) => 'credits:test:request:' + lid + ':' + id;
// The license's latest payment page: the request that owns it and when it was
// claimed, so two computers share one page (credits-checkout.js).
const openKey = lid => 'credits:test:open:' + lid;
const monthlyKey = lid => 'credits:test:monthly:' + lid;

function enabled() {
    return testMode() && testStore() !== null &&
        /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY || '') &&
        process.env.CADENCE_CREDITS_SECRET?.length >= 32 &&
        /^https:\/\/[a-z0-9.-]+$/.test(process.env.CADENCE_CREDITS_RELAY || '');
}

// A normal Pro refresh works for existing customers. Never infer a paid
// month from a grace period, trial or a successful Checkout redirect.
async function includedPro(key, lic, plan, until, status) {
    const configured = process.env.CADENCE_PRO_CREDIT_MICROS;
    if (!enabled() || !/^[1-9]\d{0,7}$/.test(configured) || status !== 'active' ||
        (plan !== 'monthly' && !(plan === 'yearly' && process.env.CADENCE_PRO_CREDIT_YEARLY === 'test')) ||
        !(until > Date.now() / 1000) || !/^sub_[\w]+$/.test(lic.subscription) ||
        !/^cus_[\w]+$/.test(lic.customer)) return;
    try {
        const [owner] = await kv([['GET', 'lic:sub:' + lic.subscription]]);
        if (owner !== key) return;
        const sub = await stripe('GET', 'subscriptions/' + lic.subscription);
        const fields = subFields(sub);
        const id = objectId(sub.latest_invoice);
        if (sub.id !== lic.subscription || sub.livemode !== false || objectId(sub.customer) !== lic.customer ||
            fields.plan !== plan || fields.status !== 'active' || fields.period_end !== until ||
            !/^in_[\w]+$/.test(id)) return;
        const invoice = await stripe('GET', 'invoices/' + id);
        const subscription = invoice.parent?.subscription_details?.subscription ?? invoice.subscription;
        const expected = plan === 'yearly' ? 20000 : 2000;
        if (invoice.currency !== 'usd' || invoice.paid_out_of_band === true ||
            invoice.amount_paid !== expected || invoice.id !== id || invoice.livemode !== false || invoice.status !== 'paid' ||
            !Number.isSafeInteger(invoice.amount_paid) || invoice.amount_paid <= 0 ||
            objectId(invoice.customer) !== lic.customer || objectId(subscription) !== sub.id ||
            !invoice.lines?.data?.some(line => line.period?.end === until && line.amount === expected &&
                Number.isSafeInteger(line.period.start) && line.period.start > 0 &&
                line.period.start <= Date.now() / 1000 &&
                objectId(line.pricing?.price_details?.price ?? line.price) === sub.items.data[0].price.id)) return;
        return Number(configured);
    } catch {
        // Credit verification cannot interrupt an ordinary paid Pro refresh.
        console.warn('[credits] subscription receipt unavailable');
    }
}

async function revokePro(key) {
    // A refund must still invalidate an already-issued grant when purchases
    // are paused. Only the preview relay may receive this signed tombstone.
    if (process.env.VERCEL_ENV !== 'preview') return;
    // Configuration can disappear after a grant. Return a retryable webhook
    // failure until the preview endpoint acknowledges the revocation.
    if (!process.env.CADENCE_CREDITS_RELAY) throw Error('missing preview relay');
    if (!/^https:\/\/[a-z0-9.-]+$/.test(process.env.CADENCE_CREDITS_RELAY)) throw Error('invalid preview relay');
    await deliver({ kind: 'revoke_pro', license_id: licenseId(key) });
}

async function deliver(receipt) {
    const body = JSON.stringify(receipt);
    const time = String(Date.now());
    const signature = receipt.kind === 'revoke_pro'
        ? signCreditRevocation(receipt.license_id, time)
        : createHmac('sha256', process.env.CADENCE_CREDITS_SECRET)
        .update(time + '.' + body).digest('hex');
    const response = await fetch(process.env.CADENCE_CREDITS_RELAY + '/api/credits/payment', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), body,
        headers: { 'content-type': 'application/json', 'x-credits-time': time, 'x-credits-signature': signature },
    });
    if (!response.ok || (await response.json()).ok !== true) throw new Error('credit delivery failed');
}

const invoiceMetadata = invoice => invoice.parent?.subscription_details?.metadata ??
    invoice.subscription_details?.metadata;

const objectId = value => typeof value === 'string' ? value : value?.id;

// Stripe signatures authenticate events. Checkout metadata alone cannot
// establish that this license bought the payment or subscription.
async function verifyPurchase(meta, payment) {
    const customer = objectId(payment.customer);
    if (!/^[a-f0-9]{16}$/.test(meta.lid) || !/^[\w-]{16,128}$/.test(meta.request_id) ||
        !['monthly', 'topup'].includes(meta.kind) || !/^cus_[\w]+$/.test(customer))
        throw new Error('invalid credit binding');
    const binding = requestKey(meta.lid, meta.request_id);
    const [raw, sessionId] = await kv([['GET', binding], ['GET', binding + ':session']]);
    const prior = raw && JSON.parse(raw);
    if (!prior || prior.customer !== customer || prior.kind !== meta.kind || !/^cs_test_[\w]+$/.test(sessionId))
        throw new Error('missing or mismatched credit purchase');
    const session = await stripe('GET', 'checkout/sessions/' + sessionId);
    const saved = session.metadata;
    const monthly = meta.kind === 'monthly';
    if (session.id !== sessionId || session.livemode !== false || objectId(session.customer) !== customer ||
        session.mode !== (monthly ? 'subscription' : 'payment') || saved?.product !== PRODUCT ||
        saved.lid !== meta.lid || saved.kind !== meta.kind || saved.request_id !== meta.request_id)
        throw new Error('credit session mismatch');
    if (payment.object === 'checkout.session') {
        if (payment.id !== sessionId || session.status !== 'expired') throw new Error('credit expiry mismatch');
        return;
    }
    const subscription = payment.object === 'subscription' ? payment.id :
        objectId(payment.parent?.subscription_details?.subscription ?? payment.subscription);
    const matches = monthly
        ? subscription && subscription === objectId(session.subscription)
        : payment.id && payment.id === objectId(session.payment_intent);
    if (!matches || session.status !== 'complete') throw new Error('credit payment mismatch');
}

// Returning true keeps credit events separate from Pro license billing.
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
            await verifyPurchase(meta, obj);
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
    await verifyPurchase(meta, payment);
    await deliver({
        license_id: meta.lid, payment_id: payment.id, kind: meta.kind,
        expires_at: monthly ? line.period.end * 1000 : null,
        grant_micros: GRANT, reversed_micros: Math.ceil(GRANT * refund / PRICE_CENTS),
    });
    return true;
}

module.exports = { includedPro, revokePro, PRODUCT, PRICE_CENTS, GRANT, monthlyKey, openKey, requestKey, enabled, creditEvent };
