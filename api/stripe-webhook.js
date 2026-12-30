// POST /api/stripe-webhook  <- Stripe events for Cadence Plus and Pro
//
// The endpoint lives on Spore's Stripe account next to Spore's own, so it
// sees every event there and ignores anything that isn't Cadence's
// (metadata.product, or a subscription/customer with a Cadence license).
//
// Events it acts on (the list is chosen in Stripe, on the endpoint):
//   checkout.session.completed, checkout.session.async_payment_succeeded,
//   checkout.session.async_payment_failed, checkout.session.expired,
//   customer.subscription.created / updated / deleted / paused / resumed,
//   charge.refunded, charge.dispute.created, charge.dispute.closed
//
// Stripe delivers events more than once and out of order. Every handler
// re-reads the object from Stripe instead of trusting the event's copy and
// only makes changes that are safe to repeat.

const {
    PAID,
    stripe,
    verifyWebhook,
    subFields,
    kv,
    getLicense,
    setLicense,
    normalizeKey,
    revokeLicense,
    licenseFromSession,
    sendPurchaseEmail,
    purchaseEmailOwed,
    readRaw,
} = require('./_billing');

async function fulfil(sessionId) {
    // Read it back: the event copy may predate payment settling.
    const session = await stripe('GET', `checkout/sessions/${sessionId}`);
    const key = await licenseFromSession(session);
    if (key) {
        // A send that failed is retried by having Stripe deliver again (it
        // keeps trying, further apart, for days). The license is already safe.
        if (!(await sendPurchaseEmail(key)) && (await purchaseEmailOwed(key))) {
            throw new Error('purchase email not sent yet; asking Stripe to deliver again');
        }
    }
    return key;
}

async function cancelSubscription(id, why) {
    try {
        await stripe('DELETE', `subscriptions/${id}`);
        console.log('[stripe-webhook] canceled subscription', id, why);
    } catch (e) {
        // Already canceled is fine; anything else needs a person.
        console.error('[stripe-webhook] could not cancel subscription', id, why, e.message);
    }
}

// Ends a license that was refunded or lost to a dispute, and its subscription
// with it. The relay may be away when it is told; Stripe then delivers again,
// but nobody is charged for another month in the meantime.
async function endLicense(key, reason, subscription, why) {
    try {
        return await revokeLicense(key, reason);
    } finally {
        if (subscription) await cancelSubscription(subscription, why);
    }
}

// The invoice a charge paid. Older Stripe versions name it on the charge
// or payment intent; newer ones only through invoice payments.
async function invoiceForPayment(charge, pi) {
    const direct = charge.invoice || pi.invoice;
    if (direct) return typeof direct === 'string' ? direct : direct.id;
    const list = await stripe('GET', 'invoice_payments', {
        payment: { type: 'payment_intent', payment_intent: pi.id },
        limit: 1,
    });
    const inv = list.data?.[0]?.invoice;
    return inv ? (typeof inv === 'string' ? inv : inv.id) : null;
}

async function subscriptionForPayment(charge, pi) {
    const invoiceId = await invoiceForPayment(charge, pi);
    if (!invoiceId) return null;
    const inv = await stripe('GET', `invoices/${invoiceId}`);
    const sub = inv.subscription || inv.parent?.subscription_details?.subscription;
    return sub ? (typeof sub === 'string' ? sub : sub.id) : null;
}

// A customer can pay for several unrelated products. A dispute may
// affect only the license named by this payment or its billed subscription.
async function keysForPayment(dispute) {
    if (!dispute.payment_intent) return [];
    const pi = await stripe('GET', `payment_intents/${dispute.payment_intent}`);
    if (pi.metadata?.product === 'cadence-pro') {
        const key = normalizeKey(pi.metadata.license_key);
        const [exists] = key ? await kv([['EXISTS', `lic:${key}`]]) : [0];
        return exists ? [key] : [];
    }
    if (pi.metadata?.product) return [];
    const subId = await subscriptionForPayment(dispute, pi);
    const [key] = subId ? await kv([['GET', `lic:sub:${subId}`]]) : [null];
    return key ? [key] : [];
}

module.exports = async function handler(req, res) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'method_not_allowed' });
    }
    let raw;
    try {
        raw = await readRaw(req, 512 * 1024);
    } catch {
        return res.status(400).json({ error: 'bad_request' });
    }
    if (!verifyWebhook(raw, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET)) {
        return res.status(400).json({ error: 'bad_signature' });
    }
    let event;
    try {
        event = JSON.parse(raw);
    } catch {
        return res.status(400).json({ error: 'bad_request' });
    }
    const obj = event.data?.object || {};

    try {
        if (await require('./_storecheck').recordCheck(event)) return res.status(200).json({received:true});
        if (await require('./_credits').creditEvent(event.type, obj, invoiceForPayment)) {
            return res.status(200).json({ received: true });
        }
        switch (event.type) {
            case 'checkout.session.completed':
            case 'checkout.session.async_payment_succeeded': {
                if (obj.metadata?.product !== 'cadence-pro') break;
                const key = await fulfil(obj.id);
                // No session id in the logs: for a day it can fetch the key.
                console.log('[stripe-webhook] license', key ? 'ready' : 'waiting for payment', obj.metadata.plan);
                console.log('[funnel] purchased', obj.metadata.plan, obj.metadata.claim ? 'app' : 'site');
                break;
            }
            case 'checkout.session.async_payment_failed': {
                // A bank debit or similar that bounced after Checkout finished.
                if (obj.metadata?.product !== 'cadence-pro') break;
                if (obj.subscription) {
                    // Stripe leaves such a subscription active with its
                    // first invoice void. It was never paid for: end it.
                    await cancelSubscription(obj.subscription, 'first payment failed');
                }
                console.log('[stripe-webhook] payment failed after checkout', obj.metadata.plan);
                break;
            }
            case 'checkout.session.expired': {
                if (obj.metadata?.product !== 'cadence-pro') break;
                // Opened and left. Whether an email was typed says how far
                // they got; the address itself is never logged.
                console.log('[funnel] checkout_left', obj.metadata.plan, obj.metadata.claim ? 'app' : 'site', obj.customer_details?.email ? 'email_typed' : 'no_email');
                break;
            }
            case 'customer.subscription.created':
            case 'customer.subscription.updated':
            case 'customer.subscription.deleted':
            case 'customer.subscription.paused':
            case 'customer.subscription.resumed': {
                const [key] = await kv([['GET', `lic:sub:${obj.id}`]]);
                if (!key) {
                    // A Cadence subscription with no license yet: the
                    // checkout event was missed or hasn't arrived. Make it.
                    if (obj.metadata?.product !== 'cadence-pro' || !PAID.has(obj.status)) break;
                    const list = await stripe('GET', 'checkout/sessions', { subscription: obj.id, limit: 1 });
                    if (list.data?.[0]) await fulfil(list.data[0].id);
                    break;
                }
                const lic = await getLicense(key);
                if (!lic || lic.status === 'revoked') break;
                // Events arrive out of order; Stripe's current copy is the truth.
                const sub = await stripe('GET', `subscriptions/${obj.id}`);
                const fields = subFields(sub);
                await setLicense(key, fields);
                console.log('[stripe-webhook] subscription', obj.id, fields.status, fields.plan || lic.plan);
                break;
            }
            case 'charge.refunded': {
                // Only a payment refunded in full; a partial refund changes nothing.
                if (!obj.payment_intent || !obj.refunded) break;
                const pi = await stripe('GET', `payment_intents/${obj.payment_intent}`);
                // A lifetime license, paid once: it ends with its payment.
                if (pi.metadata?.product === 'cadence-pro' && pi.metadata.plan === 'lifetime') {
                    for (const key of await keysForPayment(obj)) {
                        if (await revokeLicense(key, 'refunded')) console.log('[stripe-webhook] refunded lifetime license turned off');
                    }
                    break;
                }
                // A subscription payment: the plan goes off when the payment for
                // the period now running is refunded in full, and the
                // subscription is ended so it isn't charged again. Refunding
                // an older payment leaves the current, paid period alone.
                let subId;
                try {
                    subId = await subscriptionForPayment(obj, pi);
                } catch (e) {
                    // The Stripe key can't read invoices (or the invoice is
                    // gone). Failing here would make Stripe redeliver every
                    // refund on the account, Spore's included, for days.
                    if (![401, 403, 404].includes(e.status)) throw e;
                    console.error('[stripe-webhook] cannot tell which subscription a refund belongs to:', e.message);
                    break;
                }
                const [key] = subId ? await kv([['GET', `lic:sub:${subId}`]]) : [null];
                if (!subId) break;
                let sub;
                try {
                    sub = await stripe('GET', `subscriptions/${subId}`);
                } catch (e) {
                    // As above: without a license it may well be Spore's.
                    if (key || ![401, 403, 404].includes(e.status)) throw e;
                    console.error('[stripe-webhook] cannot read the subscription a refund belongs to:', e.message);
                    break;
                }
                // No license yet: its purchase hasn't arrived. Ended now, the
                // subscription makes one that is off. Not one of Spore's.
                if (!key && sub.metadata?.product !== 'cadence-pro') break;
                const latest = typeof sub.latest_invoice === 'string' ? sub.latest_invoice : sub.latest_invoice?.id;
                // A prior delivery may have revoked locally and then lost the
                // relay response. Finish that revocation even after renewal.
                const revoked = key && (await getLicense(key))?.status === 'revoked';
                if (!revoked && latest && latest !== (await invoiceForPayment(obj, pi))) {
                    console.log('[stripe-webhook] refund of an earlier subscription payment; license left on');
                    break;
                }
                if (!key) {
                    // Nothing else turns this one off: if it fails, Stripe has
                    // to deliver the refund again. 404: it has ended meanwhile.
                    if (sub.status !== 'canceled') {
                        await stripe('DELETE', `subscriptions/${subId}`).catch((e) => { if (e.status !== 404) throw e; });
                        console.log('[stripe-webhook] canceled subscription', subId, 'payment refunded before its purchase arrived');
                    }
                    break;
                }
                if (await endLicense(key, 'refunded', sub.status !== 'canceled' && subId, 'payment refunded')) {
                    console.log('[stripe-webhook] refunded subscription turned off');
                }
                break;
            }
            case 'charge.dispute.created': {
                const keys = await keysForPayment(obj);
                if (keys.length) {
                    console.error('[stripe-webhook] DISPUTE OPENED on a Cadence Pro payment', obj.id, obj.reason, 'answer it in Stripe');
                }
                break;
            }
            case 'charge.dispute.closed': {
                const keys = await keysForPayment(obj);
                if (!keys.length) break;
                console.log('[stripe-webhook] dispute closed', obj.id, obj.status);
                if (obj.status !== 'lost') break;
                for (const key of keys) {
                    // Don't keep charging for a license that no longer works.
                    await endLicense(key, 'disputed', (await getLicense(key))?.subscription, 'dispute lost');
                }
                break;
            }
            default:
                break;
        }
    } catch (e) {
        console.error('[stripe-webhook]', event.type, e.message);
        return res.status(500).json({ error: 'handler_failed' });
    }
    return res.status(200).json({ received: true });
};
