// The relay's entitlement check, off until credits are on (_creditmode.js).
//
//   POST /api/credit-entitlement  { license_id, nonce, action }
//        headers x-credits-time, x-credits-signature
//        (HMAC, with cadence:live: in production, of "cadence:preview:credit-entitlement-query:v1:" + time + "." + body)
//     -> 200 { statement, signature }  the signed answer: active, and revoked for a refund or dispute
//        404 unknown license id; 401 bad or stale signature; 503 status unknown
const { creditRefusal, readRaw } = require('./_billing');
const { authentic, enabled, query, statementFor } = require('./_entitlement');

module.exports = async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    if (!enabled()) return res.status(404).json({ error: 'not_found' });
    const refused = await creditRefusal().catch(() => 'store_unavailable');
    if (refused) return res.status(503).json({ error: 'credits_refused', reason: refused });
    if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
    let raw;
    try { raw = await readRaw(req, 1024); } catch { return res.status(413).json({ error: 'too_large' }); }
    if (!authentic(req.headers, raw)) return res.status(401).json({ error: 'unauthorized' });
    const input = query(raw);
    if (!input) return res.status(400).json({ error: 'invalid_request' });
    try {
        const answer = await statementFor(input);
        return answer ? res.status(200).json(answer) : res.status(404).json({ error: 'unknown_license' });
    } catch (e) {
        // Stripe or the store could not confirm the current state. Never guess.
        console.error('[entitlement]', e.message);
        return res.status(503).json({ error: 'entitlement_unavailable' });
    }
};
