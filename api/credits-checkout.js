const { SITE, allow, callerId, creditRefusal, getLicense, kv, licenseId, normalizeKey, readJson, readRaw, setLicense, stripe } = require('./_billing');
const { authentic, licenseFor } = require('./_entitlement');
const { product, isPage, PRICE_CENTS, GRANT, openKey, requestKey, enabled } = require('./_credits');

// Where Stripe sends the person afterwards. A test site is not www, so it
// sends them to itself.
const returnPage = () => (process.env.VERCEL_ENV === 'preview' && /^[a-z0-9-]+\.vercel\.app$/.test(process.env.VERCEL_URL || '')
    ? 'https://' + process.env.VERCEL_URL : SITE) + '/pro/credits';

// Stripe may prune v1 idempotency keys after 24 hours. Keep the binding
// permanently, even for closed sessions. Recover a lost response by metadata.
async function previousSession(binding, meta, customer) {
    const [saved] = await kv([['GET', binding + ':session']]);
    if (saved) return stripe('GET', 'checkout/sessions/' + saved);
    const list = await stripe('GET', 'checkout/sessions', { customer, limit: 100 });
    const found = list.data.find(s => s.metadata?.product === product() &&
        s.metadata.lid === meta.lid && s.metadata.request_id === meta.request_id);
    if (found) await kv([['SET', binding + ':session', found.id, 'NX']]);
    return found;
}

// Who buys. A Mac sends its license key. For a phone, which has none, the
// relay asks and signs, with the license id of that phone's pass.
async function buyer(req) {
    if (!req.headers['x-credits-signature']) {
        const body = await readJson(req).catch(() => null);
        const key = normalizeKey(body?.key);
        return { body, key, by: callerId(req) };
    }
    const raw = await readRaw(req, 4096).catch(() => null);
    if (raw === null || !authentic(req.headers, raw, 'credits-checkout')) return { status: 401, error: 'unauthorized' };
    let body = null;
    try { body = JSON.parse(raw); } catch { /* refused below */ }
    if (!/^[a-f0-9]{16}$/.test(body?.license_id || '')) return { body: null };
    const known = await licenseFor(body.license_id);
    return known ? { body, key: known.key, by: body.license_id } : { status: 403, error: 'paid_pro_required' };
}

// A lifetime license made by hand has no Stripe customer, and a top-up needs
// one. Two requests at once get the same one from Stripe.
async function customerFor(key, lic) {
    if (lic.customer) return lic.customer;
    const lid = licenseId(key);
    const { id } = await stripe('POST', 'customers', { ...(lic.email && { email: lic.email }), metadata: { product: 'cadence-pro', lid } },
        { idempotencyKey: 'cadence-customer-' + lid });
    await setLicense(key, { customer: id });
    return id;
}

const payable = s => s?.status === 'open' && s.url && s.mode === 'payment' && isPage(s.id);
const REPLACE = "if redis.call('get',KEYS[1]) == ARGV[1] then redis.call('set',KEYS[1],ARGV[2]) return 1 end return 0";

// A license has one payment page at a time, whichever computer asks: two open
// pages could both be paid. Answers { session } with the page that is already
// open, { wait } while another request may still be opening one, or {} when
// this request may open its own.
async function claimPage(lid, request_id, now) {
    const open = openKey(lid);
    const mine = request_id + ' ' + now;
    const [first, held] = await kv([['SET', open, mine, 'NX'], ['GET', open]]);
    if (first) return {};
    const [holder, at] = held.split(' ');
    if (holder !== request_id) {
        const theirs = requestKey(lid, holder);
        const [raw] = await kv([['GET', theirs]]);
        const session = raw && await previousSession(theirs, { lid, request_id: holder }, JSON.parse(raw).customer);
        if (payable(session)) return { session };
        if (!session && now - at < 30000) return { wait: true };
    }
    const [taken] = await kv([['EVAL', REPLACE, 1, open, held, mine]]);
    return taken === 1 ? {} : { wait: true };
}

module.exports = async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const fail = (status, error) => res.status(status).json({ error });
    const refused = await creditRefusal().catch(() => 'store_unavailable');
    if (refused) {
        console.error('[credits] refused to start:', refused);
        return res.status(503).json({ error: 'credits_refused', reason: refused });
    }
    if (!enabled()) return fail(404, 'disabled');
    // What a top-up costs and buys, so the app never types a price of its own.
    if (req.method === 'GET')
        return res.status(200).json({ kind: 'topup', price_cents: PRICE_CENTS, grant_micros: GRANT });
    if (req.method !== 'POST') return fail(405, 'method_not_allowed');
    const { body, key, by, status, error } = await buyer(req).catch(() => ({ status: 503, error: 'checkout_unavailable' }));
    if (error) return fail(status, error);
    if (!(await allow('credits', by, 10, 60))) return fail(429, 'rate_limited');
    const { kind, request_id, consent } = body || {};
    if (!key || consent !== true || kind !== 'topup' ||
        typeof request_id !== 'string' || !/^[\w-]{16,128}$/.test(request_id)) return fail(400, 'invalid_checkout');
    try {
        const lic = await getLicense(key);
        const lifetime = lic?.plan === 'comp' && lic.status !== 'revoked';
        if (!lifetime && (!lic?.customer || !['monthly', 'yearly'].includes(lic.plan) ||
            lic.status !== 'active' || !(Number(lic.period_end) > Date.now() / 1000))) return fail(403, 'paid_pro_required');
        const customer = await customerFor(key, lic);
        const lid = licenseId(key);
        const metadata = { product: product(), lid, kind, request_id };
        const binding = requestKey(lid, request_id);
        const now = Date.now();
        const [created, raw] = await kv([
            ['SET', binding, JSON.stringify({ kind, customer, at: now }), 'NX'],
            ['GET', binding],
        ]);
        const prior = JSON.parse(raw);
        if (prior.kind !== kind || prior.customer !== customer) return fail(409, 'request_conflict');
        if (!created) {
            const session = await previousSession(binding, metadata, customer);
            if (session) {
                if (session.mode !== 'payment' || session.metadata?.kind !== 'topup' || !isPage(session.id))
                    return fail(409, 'checkout_closed');
                // Paid: the credits are on their way, so the app waits for them.
                // Expired: nothing can be paid there now, so it may start another.
                if (session.status === 'complete') return fail(409, 'checkout_paid');
                if (session.status === 'expired') return fail(409, 'checkout_expired');
                if (session.status !== 'open' || !session.url) return fail(409, 'checkout_closed');
                return res.status(200).json({ url: session.url });
            }
            // No second create beyond Stripe's deduplication window, even
            // if the first session is missing from the latest customer page.
            if (now - prior.at >= 23 * 3600000) return fail(409, 'checkout_review_required');
            if (now - prior.at < 30000) return fail(409, 'checkout_in_progress');
        }
        const page = await claimPage(lid, request_id, now);
        if (page.wait) return fail(409, 'checkout_in_progress');
        if (page.session) {
            // This request now stands for that page, so asking again after it
            // was paid says so instead of opening another.
            await kv([['SET', binding + ':session', page.session.id, 'NX']]);
            return res.status(200).json({ url: page.session.url });
        }
        const session = await stripe('POST', 'checkout/sessions', {
            mode: 'payment', customer,
            payment_method_types: ['card'], metadata,
            payment_intent_data: { metadata },
            line_items: [{ quantity: 1, price_data: {
                currency: 'usd', unit_amount: PRICE_CENTS,
                product_data: { name: 'Extra AI usage for Cadence' },
            } }],
            success_url: returnPage() + '?paid=1', cancel_url: returnPage(),
            // As in checkout.js: Cadence's name and icon, not the shared account's.
            branding_settings: { display_name: 'Cadence', icon: { type: 'url', url: `${SITE}/icon.png` } },
        }, { idempotencyKey: product() + '-' + lid + '-' + request_id, version: process.env.CADENCE_STRIPE_API_VERSION || undefined });
        if (!isPage(session.id) || !session.url) return fail(502, 'invalid_session');
        await kv([['SET', binding + ':session', session.id, 'NX']]);
        return res.status(200).json({ url: session.url });
    } catch {
        return fail(503, 'checkout_unavailable');
    }
};
