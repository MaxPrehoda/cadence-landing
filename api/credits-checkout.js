const { SITE, allow, callerId, getLicense, kv, licenseId, normalizeKey, readJson, stripe } = require('./_billing');
const { PRODUCT, PRICE_CENTS, monthlyKey, enabled } = require('./_credits');

// Stripe may prune v1 idempotency keys after 24 hours. Keep the binding
// permanently, even for closed sessions. Recover a lost response by metadata.
async function previousSession(binding, meta, customer) {
    const [saved] = await kv([['GET', binding + ':session']]);
    if (saved) return stripe('GET', 'checkout/sessions/' + saved);
    const list = await stripe('GET', 'checkout/sessions', { customer, limit: 100 });
    const found = list.data.find(s => s.metadata?.product === PRODUCT &&
        s.metadata.lid === meta.lid && s.metadata.request_id === meta.request_id);
    if (found) await kv([['SET', binding + ':session', found.id, 'NX']]);
    return found;
}

module.exports = async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const fail = (status, error) => res.status(status).json({ error });
    if (!enabled()) return fail(404, 'disabled');
    if (req.method !== 'POST') return fail(405, 'method_not_allowed');
    if (!(await allow('credits', callerId(req), 10, 60))) return fail(429, 'rate_limited');
    const body = await readJson(req).catch(() => null);
    const key = normalizeKey(body?.key);
    const { kind, request_id, consent } = body || {};
    if (!key || consent !== true || !['monthly', 'topup'].includes(kind) ||
        typeof request_id !== 'string' || !/^[\w-]{16,128}$/.test(request_id)) return fail(400, 'invalid_checkout');
    try {
        const lic = await getLicense(key);
        if (!lic?.customer || !['monthly', 'yearly'].includes(lic.plan) ||
            lic.status !== 'active' || !(Number(lic.period_end) > Date.now() / 1000)) return fail(403, 'paid_pro_required');
        const monthly = kind === 'monthly';
        const lid = licenseId(key);
        const metadata = { product: PRODUCT, lid, kind, request_id };
        const binding = 'credits:test:request:' + lid + ':' + request_id;
        const now = Date.now();
        const [created, raw] = await kv([
            ['SET', binding, JSON.stringify({ kind, customer: lic.customer, at: now }), 'NX'],
            ['GET', binding],
        ]);
        const prior = JSON.parse(raw);
        if (prior.kind !== kind || prior.customer !== lic.customer) return fail(409, 'request_conflict');
        if (!created) {
            const session = await previousSession(binding, metadata, lic.customer);
            if (session) {
                if (session.status !== 'open' || !session.url || !/^cs_test_/.test(session.id))
                    return fail(409, 'checkout_closed');
                return res.status(200).json({ url: session.url });
            }
            // No second create beyond Stripe's deduplication window, even
            // if the first session is missing from the latest customer page.
            if (now - prior.at >= 23 * 3600000) return fail(409, 'checkout_review_required');
            if (now - prior.at < 30000) return fail(409, 'checkout_in_progress');
        }
        if (monthly) {
            const lock = monthlyKey(lid);
            const [, owner] = await kv([['SET', lock, request_id, 'NX'], ['GET', lock]]);
            if (owner !== request_id) return fail(409, 'subscription_pending_or_active');
        }
        const session = await stripe('POST', 'checkout/sessions', {
            mode: monthly ? 'subscription' : 'payment', customer: lic.customer,
            payment_method_types: ['card'], metadata,
            [monthly ? 'subscription_data' : 'payment_intent_data']: { metadata },
            line_items: [{ quantity: 1, price_data: {
                currency: 'usd', unit_amount: PRICE_CENTS,
                recurring: monthly ? { interval: 'month' } : undefined,
                product_data: { name: monthly ? 'Cadence monthly model use' : 'Cadence model use' },
            } }],
            success_url: SITE + '/?credits=return', cancel_url: SITE + '/?credits=cancel',
        }, { idempotencyKey: PRODUCT + '-' + lid + '-' + request_id });
        if (!/^cs_test_/.test(session.id) || !session.url) return fail(502, 'invalid_session');
        await kv([['SET', binding + ':session', session.id, 'NX']]);
        return res.status(200).json({ url: session.url });
    } catch {
        return fail(503, 'checkout_unavailable');
    }
};
