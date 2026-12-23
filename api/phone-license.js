// What a license has paid for, for the relay to act on when a phone asks with
// every Mac off. The phone has no license key; its pass at the relay names
// the license (cadence-relay lib/phone-license.js).
//
//   POST /api/phone-license  { license_id }
//        headers x-credits-time, x-credits-signature, as for api/credit-entitlement.js,
//        with "phone-license:v1:" in what is signed
//     -> 200 { token }  what the Mac app gets from /api/license, this month's credits included
//        402 not a paid Pro; 404 unknown license id; 401 bad or stale signature; 503 status unknown
const { creditRefusal, liveStatus, readRaw, tokenFor } = require('./_billing');
const { includedPro } = require('./_credits');
const { authentic, enabled, licenseFor, maySpend } = require('./_entitlement');

module.exports = async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    const fail = (status, error) => res.status(status).json({ error });
    if (!enabled()) return fail(404, 'not_found');
    if (await creditRefusal().catch(() => 'store_unavailable')) return fail(503, 'credits_refused');
    if (req.method !== 'POST') return fail(405, 'method_not_allowed');
    const raw = await readRaw(req, 1024).catch(() => null);
    if (raw === null) return fail(413, 'too_large');
    if (!authentic(req.headers, raw, 'phone-license')) return fail(401, 'unauthorized');
    let license_id;
    try { ({ license_id } = JSON.parse(raw)); } catch { /* refused below */ }
    if (!/^[a-f0-9]{16}$/.test(license_id || '')) return fail(400, 'invalid_request');
    try {
        const known = await licenseFor(license_id);
        if (!known) return fail(404, 'unknown_license');
        const { key, lic } = known;
        const live = await liveStatus(key, lic);
        if (!maySpend(lic, live)) return fail(402, 'paid_pro_required');
        const { until, plan, status, renewing } = live;
        const included = await includedPro(key, lic, plan, until, status);
        return res.status(200).json({ token: tokenFor(key, lic, until, plan, renewing, status, included) });
    } catch (e) {
        // Stripe or the store could not confirm the current state. Never guess.
        console.error('[phone-license]', e.message);
        return fail(503, 'entitlement_unavailable');
    }
};
