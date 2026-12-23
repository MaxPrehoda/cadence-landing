// Purchases of model credits, test or live (_creditmode.js). Stripe decides whether a payment
// succeeded. The relay deduplicates by payment intent or paid invoice.
const { createHmac } = require('node:crypto');
const { creditMode } = require('./_creditmode');
const { stripe, kv, testStore, creditRefusal, licenseId, subFields, signCreditRevocation } = require('./_billing');

// Test and live never share a product, a store key or a Stripe page.
const PRODUCTS = { test: 'cadence-credits-test-v1', live: 'cadence-credits-v1' };
const ledger = () => creditMode().ledger ?? 'test';
const product = () => PRODUCTS[ledger()];
const isCredits = meta => Object.values(PRODUCTS).includes(meta?.product);
const isLive = () => ledger() === 'live';
const isPage = id => (isLive() ? /^cs_live_[\w]+$/ : /^cs_test_[\w]+$/).test(id);
const PRICE_CENTS = 1000;
// Max, 2026-12-21: $10 buys $6.90 of model use. What is left after Stripe's fee
// is the margin, taken here once; the relay charges the vendor's price.
const GRANT = 6_900_000;
const requestKey = (lid, id) => 'credits:' + ledger() + ':request:' + lid + ':' + id;
// The license's latest payment page: the request that owns it and when it was
// claimed, so two computers share one page (credits-checkout.js).
const openKey = lid => 'credits:' + ledger() + ':open:' + lid;
const monthlyKey = lid => 'credits:' + ledger() + ':monthly:' + lid;

// Whether a purchase already made may be finished here: delivered or taken back.
function ready() {
    if (creditMode().ledger !== 'test') return creditMode().ledger === 'live';
    return testStore() !== null &&
        /^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY || '') &&
        process.env.CADENCE_CREDITS_SECRET?.length >= 32 &&
        /^https:\/\/[a-z0-9.-]+$/.test(process.env.CADENCE_CREDITS_RELAY || '');
}

// Whether anything new may start: a payment page or a month's credits.
const enabled = () => creditMode().open && ready();

// Pro includes credits when what was paid for it, before tax, is at least this
// much a month. A year needs ten times as much, as its price is ten months'.
// Decided by Max on December 21, 2026. The terms and the app say the same numbers.
const PRO_MIN_CENTS = 1000;

const sum = (list, of) => (list ?? []).reduce((n, item) => n + of(item), 0);
const discounted = line => sum(line.discount_amounts, d => Math.abs(d.amount));
// Tax that is part of the price, in Stripe's newer and older shape. Tax on top is in no line's amount.
const taxInside = line => line.taxes ? sum(line.taxes, t => t.tax_behavior === 'inclusive' ? Math.abs(t.amount) : 0)
    : sum(line.tax_amounts, t => t.inclusive ? Math.abs(t.amount) : 0);

// Whether this paid invoice paid enough for Pro, before sales tax.
// Credit from a plan change, on the invoice or on the customer's balance, was
// paid earlier, so the price of Pro counts and not what the card was charged.
// Stripe takes a coupon off the line, or prorates from the lowered price.
function paidEnough(invoice, line, plan, from, until) {
    const lines = invoice.lines.data;
    const spread = sum(invoice.total_discount_amounts, d => d.amount) - sum(lines, discounted);
    const pro = line.amount - discounted(line) - taxInside(line) - Math.max(0, spread);
    const least = plan === 'yearly' ? 10 * PRO_MIN_CENTS : PRO_MIN_CENTS;
    const { start } = line.period;
    if (!(from < start)) return pro >= least;
    // Changed to Pro inside a period: Pro's line is for the rest of it. One
    // month's credits need one month's money, so when less than a month is
    // left, what the earlier plan cost up to the change counts as well.
    const month = plan === 'yearly' ? (until - from) / 12 : until - from;
    const rest = until - start;
    const unused = sum(lines.filter(l => l.amount < 0 && l.period?.end === until), l => Math.max(0, -l.amount - discounted(l) - taxInside(l)));
    const before = unused / rest * Math.max(0, month - rest);
    return Math.round(pro + before) >= Math.floor(least * Math.max(rest, month) / (until - from));
}

// Stripe also gives credit for the rest of a period nobody paid for: a renewal
// fails, the plan is changed, and the new invoice is "paid" from that credit.
// So credit counts only for a customer without an unpaid invoice. One written
// off or voided was not paid either.
async function creditWasPaid(invoice, customer) {
    if (invoice.amount_paid === invoice.total && !invoice.lines.data.some(l => l.amount < 0)) return true;
    const { data } = await stripe('GET', 'invoices', { customer, limit: 100 });
    return data.every(i => i.status === 'paid' || i.status === 'draft' || i.total === 0);
}

// A normal Pro refresh works for existing customers. Never infer a paid
// month from a grace period, trial or a successful Checkout redirect.
async function includedPro(key, lic, plan, until, status) {
    const configured = process.env.CADENCE_PRO_CREDIT_MICROS;
    if (!enabled() || !/^[1-9]\d{0,7}$/.test(configured) || status !== 'active' ||
        (plan !== 'comp' && ((plan !== 'monthly' && !(plan === 'yearly' && process.env.CADENCE_PRO_CREDIT_YEARLY === ledger())) ||
        !(until > Date.now() / 1000) || !/^sub_[\w]+$/.test(lic.subscription) ||
        !/^cus_[\w]+$/.test(lic.customer)))) return;
    try {
        if (await creditRefusal()) return;
        // A lifetime license has no invoice to check. The relay counts its
        // months from the day it was made and grants each one once.
        if (plan === 'comp') return Number(configured);
        const [owner] = await kv([['GET', 'lic:sub:' + lic.subscription]]);
        if (owner !== key) return;
        const sub = await stripe('GET', 'subscriptions/' + lic.subscription);
        const fields = subFields(sub);
        const id = objectId(sub.latest_invoice);
        if (sub.id !== lic.subscription || sub.livemode !== isLive() || objectId(sub.customer) !== lic.customer ||
            fields.plan !== plan || fields.status !== 'active' || fields.period_end !== until ||
            !/^in_[\w]+$/.test(id)) return;
        const invoice = await stripe('GET', 'invoices/' + id);
        const subscription = invoice.parent?.subscription_details?.subscription ?? invoice.subscription;
        const item = sub.items.data[0];
        const line = invoice.lines?.data?.find(l => l.period?.end === until && l.amount > 0 &&
            objectId(l.pricing?.price_details?.price ?? l.price) === item.price.id);
        if (invoice.currency !== 'usd' || invoice.paid_out_of_band === true || invoice.id !== id ||
            invoice.livemode !== isLive() || invoice.status !== 'paid' ||
            objectId(invoice.customer) !== lic.customer || objectId(subscription) !== sub.id ||
            !line || !Number.isSafeInteger(line.amount) || !Number.isSafeInteger(line.period.start) ||
            line.period.start <= 0 || line.period.start > Date.now() / 1000 ||
            !paidEnough(invoice, line, plan, item.current_period_start ?? sub.current_period_start, until) ||
            !(await creditWasPaid(invoice, lic.customer))) return;
        return Number(configured);
    } catch {
        // Credit verification cannot interrupt an ordinary paid Pro refresh.
        console.warn('[credits] subscription receipt unavailable');
    }
}

async function revokePro(key) {
    // A refund must still invalidate an already-issued grant when purchases
    // are paused.
    if (process.env.VERCEL_ENV === 'production') {
        // A site that never sold credits has nothing to take back. One that is
        // switched on among wrong settings fails, so Stripe delivers again.
        const { ledger, refused } = creditMode();
        if (refused) throw Error('credits refused: ' + refused);
        if (ledger !== 'live') return;
    } else if (process.env.VERCEL_ENV !== 'preview') return;
    // Configuration can disappear after a grant. Return a retryable webhook
    // failure until the relay acknowledges the revocation.
    if (!process.env.CADENCE_CREDITS_RELAY) throw Error('missing credits relay');
    if (!/^https:\/\/[a-z0-9.-]+$/.test(process.env.CADENCE_CREDITS_RELAY)) throw Error('invalid credits relay');
    await deliver({ kind: 'revoke_pro', license_id: licenseId(key) });
}

// A live delivery says that it is live, so the live relay refuses a test one even
// if both were given the same secret by mistake.
const paymentDomain = () => (isLive() ? 'cadence:live:credit-payment:v1:' : '');

async function deliver(receipt) {
    const body = JSON.stringify(receipt);
    const time = String(Date.now());
    const signature = receipt.kind === 'revoke_pro'
        ? signCreditRevocation(receipt.license_id, time)
        : createHmac('sha256', process.env.CADENCE_CREDITS_SECRET)
        .update(paymentDomain() + time + '.' + body).digest('hex');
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
        !(meta.kind === 'topup' || (meta.kind === 'monthly' && !isLive())) || !/^cus_[\w]+$/.test(customer))
        throw new Error('invalid credit binding');
    const binding = requestKey(meta.lid, meta.request_id);
    const [raw, sessionId] = await kv([['GET', binding], ['GET', binding + ':session']]);
    const prior = raw && JSON.parse(raw);
    if (!prior || prior.customer !== customer || prior.kind !== meta.kind || !isPage(sessionId))
        throw new Error('missing or mismatched credit purchase');
    const session = await stripe('GET', 'checkout/sessions/' + sessionId);
    const saved = session.metadata;
    const monthly = meta.kind === 'monthly';
    if (session.id !== sessionId || session.livemode !== isLive() || objectId(session.customer) !== customer ||
        session.mode !== (monthly ? 'subscription' : 'payment') || saved?.product !== product() ||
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
    async function requireDelivery(meta) {
        if (!ready() || meta.product !== product() || obj.livemode !== isLive() || await creditRefusal())
            throw new Error('credit delivery disabled');
    }
    let payment = obj;
    let refund = 0;
    if (type === 'checkout.session.expired' || type === 'customer.subscription.deleted') {
        const meta = obj.metadata;
        if (!isCredits(meta)) return false;
        await requireDelivery(meta);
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
        if (!isCredits(pi.metadata)) {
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
    if (!isCredits(meta)) return false;
    await requireDelivery(meta);
    const line = monthly && payment.lines?.data?.[0];
    const valid = monthly
        ? payment.status === 'paid' && payment.amount_paid === PRICE_CENTS && !payment.paid_out_of_band &&
          payment.lines?.data?.length === 1 && !payment.lines.has_more && line.amount === PRICE_CENTS &&
          Number.isSafeInteger(line.period?.end) && line.period.end > line.period.start && /^in_/.test(payment.id)
        : payment.object === 'payment_intent' && payment.status === 'succeeded' &&
          payment.amount_received === PRICE_CENTS && /^pi_/.test(payment.id);
    if (!valid || payment.livemode !== isLive() || payment.currency !== 'usd' ||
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

module.exports = { includedPro, PRO_MIN_CENTS, revokePro, PRODUCTS, product, isPage, PRICE_CENTS, GRANT, monthlyKey, openKey, requestKey, enabled, creditEvent };
