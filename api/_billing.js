// Shared plumbing for Cadence Plus and Pro billing: Stripe (Spore's account, a
// Cadence-only restricted key), the license store in Upstash, and signed
// license tokens. Files starting with "_" are not deployed as functions.
//
// A license key (CAD-XXXX-XXXX-XXXX-XXXX) is what a buyer keeps. The Mac
// app trades it at /api/license for a short-lived token signed with
// Ed25519; the app and the relay check that signature with the public key
// below, so neither needs to call us to know someone has Pro. The plan is in
// the token: the relay, the cloud and Cadence Drive are refused to Plus
// (cadence-relay/lib/license.js), which covers what runs on the person's own
// machines.
//
// Upstash keys:
//   lic:<key>             hash  email, plan, customer, subscription, status, period_end, cancel_at,
//                               created, session, emailed, revoked_reason
//   lic:session:<id>      the key bought in that Checkout session
//   lic:sub:<id>          the key a subscription belongs to
//   lic:cust:<id>         set of keys a Stripe customer bought
//   lic:email:<sha256>    set of keys bought with an email address ("send my key again")
//   lic:claim:<nonce>     the key for an app that opened Checkout with ?claim= (1 day)
//   lic:dev:<key>         hash  device id -> { n: name, t: last seen, c: first seen } (device seats)
//   rl:<name>:<id>        request counters for rate limits
//   trial:dev:<device>    the trial key a Mac was given (kept for good: one trial per Mac)

const crypto = require('crypto');
const mailer = require('./_email');

const PLANS = {
    plus_monthly: { env: 'CADENCE_PRICE_PLUS_MONTHLY', tier: 'Plus' },
    plus_yearly: { env: 'CADENCE_PRICE_PLUS_YEARLY', tier: 'Plus' },
    monthly: { env: 'CADENCE_PRICE_MONTHLY', tier: 'Pro' },
    yearly: { env: 'CADENCE_PRICE_YEARLY', tier: 'Pro' },
};
// "Plus" or "Pro": what to call the plan to a person. Trials and comps are Pro.
const tierOf = (plan) => PLANS[plan]?.tier || 'Pro';
const SITE = 'https://www.cadencevoice.ai';
const DAY = 24 * 3600;
// Statuses that still count as paid. past_due keeps Pro while Stripe retries the card.
const PAID = new Set(['active', 'trialing', 'past_due']);

// ---------------------------------------------------------------------------
// Stripe over plain fetch (the site has no build step and one dependency)
// ---------------------------------------------------------------------------

function form(obj, prefix, out = []) {
    for (const [k, v] of Object.entries(obj)) {
        if (v === undefined || v === null) continue;
        const key = prefix ? `${prefix}[${k}]` : k;
        if (typeof v === 'object') form(v, key, out);
        else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
    }
    return out.join('&');
}

async function stripe(method, path, params, opts = {}) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw Object.assign(new Error('stripe not configured'), { status: 503 });
    const body = params && method !== 'GET' ? form(params) : undefined;
    const qs = params && method === 'GET' ? `?${form(params)}` : '';
    const headers = {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/x-www-form-urlencoded',
    };
    if (opts.version) headers['Stripe-Version'] = opts.version;
    if (opts.idempotencyKey) headers['Idempotency-Key'] = opts.idempotencyKey;
    const r = await fetch(`https://api.stripe.com/v1/${path}${qs}`, {
        method,
        headers,
        body,
        signal: AbortSignal.timeout(20000),
    });
    const data = await r.json();
    if (!r.ok) {
        throw Object.assign(new Error(data.error?.message || `stripe ${r.status}`), {
            status: r.status,
            code: data.error?.code,
            param: data.error?.param,
        });
    }
    return data;
}

// Stripe-Signature: t=<ts>,v1=<hmac> over "<ts>.<raw body>".
function verifyWebhook(raw, header, secret) {
    const parts = Object.fromEntries(
        String(header || '')
            .split(',')
            .map((p) => p.split('='))
            .filter((p) => p.length === 2),
    );
    const t = Number(parts.t);
    if (!t || !parts.v1 || !secret) return false;
    if (Math.abs(Date.now() / 1000 - t) > 300) return false;
    const want = crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex');
    const sigs = String(header)
        .split(',')
        .filter((p) => p.startsWith('v1='))
        .map((p) => p.slice(3));
    return sigs.some((s) => {
        const a = Buffer.from(s);
        const b = Buffer.from(want);
        return a.length === b.length && crypto.timingSafeEqual(a, b);
    });
}

// API versions since 2025-03-31 moved the period end onto the items.
function periodEnd(sub) {
    return Number(sub.current_period_end || sub.items?.data?.[0]?.current_period_end || 0);
}

// Which plan a subscription is on now, from its price. Unknown prices
// (a price since replaced) return null and the stored plan stays.
function planFromSub(sub) {
    const price = sub.items?.data?.[0]?.price?.id || sub.items?.data?.[0]?.plan?.id;
    if (!price) return null;
    for (const [plan, spec] of Object.entries(PLANS)) {
        if (process.env[spec.env] === price) return plan;
    }
    return null;
}

// What a license remembers about its subscription. cancel_at is when Pro
// stops because the buyer cancelled (0 when it just renews).
function subFields(sub) {
    const end = periodEnd(sub);
    const fields = {
        status: sub.status,
        period_end: end,
        cancel_at: sub.cancel_at_period_end ? end : Number(sub.cancel_at || 0),
    };
    const plan = planFromSub(sub);
    if (plan) fields.plan = plan;
    return fields;
}

// ---------------------------------------------------------------------------
// Upstash
// ---------------------------------------------------------------------------

async function kv(commands) {
    const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) throw Object.assign(new Error('store not configured'), { status: 503 });
    const r = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(commands),
    });
    if (!r.ok) throw new Error(`upstash ${r.status}`);
    const out = await r.json();
    for (const o of out) if (o.error) throw new Error(o.error);
    return out.map((o) => o.result);
}

function hashToObject(flat) {
    if (!flat || flat.length === 0) return null;
    const o = {};
    for (let i = 0; i < flat.length; i += 2) o[flat[i]] = flat[i + 1];
    return o;
}

async function getLicense(key) {
    const [flat] = await kv([['HGETALL', `lic:${key}`]]);
    return hashToObject(flat);
}

async function setLicense(key, fields) {
    const flat = Object.entries(fields).flatMap(([k, v]) => [k, String(v ?? '')]);
    await kv([['HSET', `lic:${key}`, ...flat]]);
}

// ---------------------------------------------------------------------------
// Keys and tokens
// ---------------------------------------------------------------------------

const KEY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const KEY_RE = /^CAD(-[A-HJ-NP-Z2-9]{4}){4}$/;

function newKey() {
    const bytes = crypto.randomBytes(16);
    const chars = [...bytes].map((b) => KEY_ALPHABET[b % KEY_ALPHABET.length]).join('');
    return `CAD-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}-${chars.slice(12, 16)}`;
}

function normalizeKey(raw) {
    const k = String(raw || '').trim().toUpperCase();
    return KEY_RE.test(k) ? k : null;
}

// Short public id for a license: the relay meters cloud hours by it.
function licenseId(key) {
    return crypto.createHash('sha256').update(key).digest('hex').slice(0, 16);
}

const b64url = (buf) => Buffer.from(buf).toString('base64url');

function signToken(claims) {
    const der = Buffer.from(process.env.CADENCE_LICENSE_SIGNING_KEY || '', 'base64');
    if (der.length === 0) throw Object.assign(new Error('signing key not configured'), { status: 503 });
    const priv = crypto.createPrivateKey({ key: der, format: 'der', type: 'pkcs8' });
    const payload = b64url(JSON.stringify(claims));
    const sig = crypto.sign(null, Buffer.from(payload), priv);
    return `${payload}.${b64url(sig)}`;
}

// Why a license isn't paid, for the app to say something true about it.
function notPaidReason(lic, status) {
    if (status === 'revoked') return lic.revoked_reason || 'refunded';
    if (status === 'incomplete' || status === 'incomplete_expired') return 'incomplete';
    if (status === 'past_due' || status === 'unpaid') return status;
    return 'canceled';
}

// Is this license paid right now? Subscriptions whose stored period has
// ended are checked against Stripe, so a missed webhook never locks anyone
// out. A revoked license (refund, lost dispute) stays revoked whatever
// Stripe says about its subscription.
async function liveStatus(key, lic) {
    if (lic.status === 'revoked') return { paid: false, plan: lic.plan, reason: notPaidReason(lic, 'revoked') };
    if (lic.plan === 'trial') {
        // Nothing in Stripe: it is on until its 14 days are up, with no grace.
        const end = Number(lic.period_end || 0);
        return end > Math.floor(Date.now() / 1000)
            ? { paid: true, until: end, plan: 'trial', status: 'trialing', ends: end, renewing: false }
            : { paid: false, plan: 'trial', reason: 'trial_ended' };
    }
    if (lic.plan === 'comp') {
        return { paid: true, until: null, plan: lic.plan, status: 'active', ends: null };
    }
    const now = Math.floor(Date.now() / 1000);
    let status = lic.status;
    let end = Number(lic.period_end || 0);
    let plan = lic.plan;
    let cancelAt = Number(lic.cancel_at || 0);
    let lookupFailed = false;
    if (lic.subscription && (end < now || !PAID.has(status))) {
        try {
            const sub = await stripe('GET', `subscriptions/${lic.subscription}`);
            const fields = subFields(sub);
            status = fields.status;
            end = fields.period_end;
            cancelAt = fields.cancel_at;
            plan = fields.plan || plan;
            await setLicense(key, fields);
        } catch (e) {
            console.error('[billing] subscription check', e.message);
            lookupFailed = true;
        }
    }
    // Stripe couldn't be asked and the last thing known is "paid": that is
    // not a "no". The caller answers 503 and the app keeps what it has.
    if (lookupFailed && PAID.has(status) && end + 3 * DAY <= now) {
        throw Object.assign(new Error('subscription status unknown: Stripe unreachable'), { status: 503 });
    }
    if (PAID.has(status) && end + 3 * DAY > now) {
        // Set to renew: paid up, inside its period and not cancelled. A late
        // payment (past_due) or a stale period (Stripe unreachable) is not.
        const renewing = (status === 'active' || status === 'trialing') && !cancelAt && end > now;
        return { paid: true, until: end, plan, status, ends: cancelAt || null, renewing };
    }
    return { paid: false, plan, reason: notPaidReason(lic, status) };
}

// The token a paid license gets: good for 14 days (the app refreshes every
// few hours). A subscription set to renew gets the full 14 days, so a Mac
// asleep across the renewal date doesn't lock its phone out. One that is
// cancelled or behind on payment never gets past the paid period plus three
// days of grace.
//
// `paid` and `since` are for the relay, which gives each license a monthly
// budget for what our servers do (cadence-relay/lib/budget.js): how far the
// person has paid, so a new month opens only with a payment, and when the key
// was made, for the plans that have nothing to pay.
function tokenFor(key, lic, until, plan, renewing, status) {
    const now = Math.floor(Date.now() / 1000);
    let exp = now + 14 * DAY;
    // A trial stops when it says it does; a late payment gets three days.
    if (until && !renewing) exp = Math.min(exp, until + ((plan || lic.plan) === 'trial' ? 0 : 3 * DAY));
    const claims = { v: 1, lid: licenseId(key), email: lic.email, plan: plan || lic.plan, iat: now, exp };
    const since = Number(lic.issued) || Math.floor(Date.parse(lic.created) / 1000) || 0;
    if (since) claims.since = since;
    const paid = paidThrough(claims.plan, until, status || lic.status);
    if (paid) claims.paid = paid;
    return signToken(claims);
}

// How far a subscription is paid. Stripe moves the period on when it tries
// the card, not when the card goes through: while a payment is late, what is
// paid for ended one period earlier.
function paidThrough(plan, until, status) {
    if (!PLANS[plan] || !until) return 0;
    if (status === 'active' || status === 'trialing') return until;
    return monthsBefore(until, /yearly$/.test(plan) ? 12 : 1);
}

function monthsBefore(seconds, n) {
    const d = new Date(seconds * 1000);
    const day = d.getUTCDate();
    d.setUTCDate(1);
    d.setUTCMonth(d.getUTCMonth() - n);
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(day, last));
    return Math.floor(d.getTime() / 1000);
}

// ---------------------------------------------------------------------------
// The free trial
//
// 14 days of Pro for one Mac, once, with no card and no Checkout. It is an
// ordinary license (plan 'trial') that ends by itself, so the app and the
// relay treat it like any other, and nothing about it is in Stripe. The Mac
// is known by the device id the app already sends for seats, which survives
// reinstalling Cadence; asking again gives the same trial back, running or
// over. It has no email, so it joins no account by one.
// ---------------------------------------------------------------------------

const TRIAL_DAYS = 14;

// -> { key, started } : `started` only for the request that began it.
async function startTrial(device) {
    const fresh = newKey();
    const now = Math.floor(Date.now() / 1000);
    const [made] = await kv([['SET', `trial:dev:${device}`, fresh, 'NX']]);
    if (made) {
        await setLicense(fresh, {
            plan: 'trial',
            status: 'trialing',
            email: '',
            created: new Date(now * 1000).toISOString(),
            issued: now,
            period_end: now + TRIAL_DAYS * DAY,
            device,
        });
        return { key: fresh, started: true };
    }
    const [key] = await kv([['GET', `trial:dev:${device}`]]);
    return { key: normalizeKey(key), started: false };
}

// Ends a license for good: 'refunded' or 'disputed'. Safe to repeat.
async function revokeLicense(key, reason) {
    const lic = await getLicense(key);
    if (!lic) return null;
    if (lic.status !== 'revoked') {
        await setLicense(key, { status: 'revoked', revoked_reason: reason, revoked_at: new Date().toISOString() });
    }
    return lic;
}

// ---------------------------------------------------------------------------
// Finding licenses by who bought them
// ---------------------------------------------------------------------------

const emailId = (email) => crypto.createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex');

// Licenses made before lic:cust existed are found through the customer's
// Checkout sessions, then remembered.
async function keysForCustomer(customer) {
    if (!customer) return [];
    const [known] = await kv([['SMEMBERS', `lic:cust:${customer}`]]);
    if (known && known.length) return known;
    const list = await stripe('GET', 'checkout/sessions', { customer, limit: 20 });
    const keys = [];
    for (const s of list.data || []) {
        const key = s.metadata?.product === 'cadence-pro' && normalizeKey(s.metadata.license_key);
        if (!key || keys.includes(key)) continue;
        const [exists] = await kv([['EXISTS', `lic:${key}`]]);
        if (exists) keys.push(key);
    }
    if (keys.length) await kv([['SADD', `lic:cust:${customer}`, ...keys]]);
    return keys;
}

async function keysForEmail(email) {
    const id = emailId(email);
    const [known] = await kv([['SMEMBERS', `lic:email:${id}`]]);
    if (known && known.length) return known;
    const keys = [];
    const typed = String(email).trim();
    // Stripe matches the address exactly, so try it as typed and lowercased.
    for (const address of new Set([typed, typed.toLowerCase()])) {
        const list = await stripe('GET', 'customers', { email: address, limit: 10 });
        for (const c of list.data || []) {
            for (const key of await keysForCustomer(c.id)) if (!keys.includes(key)) keys.push(key);
        }
    }
    if (keys.length) await kv([['SADD', `lic:email:${id}`, ...keys]]);
    return keys;
}

// ---------------------------------------------------------------------------
// Accounts: the computers of one person
// ---------------------------------------------------------------------------
// A paid license is a capability. Checkout email and client-supplied phone
// identifiers are not proof of ownership. Never reuse the old shared secret,
// handles or roster, even for the first computer to migrate.
const COMPUTER_RE = /^[0-9a-f]{32}$/;
const COMPUTER_STALE = 30 * DAY;
const digest = value => crypto.createHash('sha256').update(value).digest('hex');

function normalizeComputer(raw) {
    if (!raw || typeof raw.id !== 'string' || !COMPUTER_RE.test(raw.id)) return null;
    if (typeof raw.proof !== 'string' || !/^[0-9a-f]{64}$/.test(raw.proof)) return null;
    const name = String(raw.name || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 80);
    return { id: raw.id, name: name || 'Computer', proof: digest(raw.proof) };
}

// Commit a single snapshot. A racing registration must re-check membership
// against the winner before receiving any credentials.
const SAVE_ACCOUNT = `
local prev = redis.call('GET', KEYS[1]) or ''
if prev ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2])
return 1`;

async function accountFor(key, computer, remove) {
    if (!computer) return null;
    const path = 'acct:v2:' + digest(key);
    const { id, name, proof } = computer;
    const targets = Array.isArray(remove) ? remove.filter(t => typeof t === 'string' && COMPUTER_RE.test(t) && t !== id) : [];
    for (let attempt = 0; attempt < 6; attempt++) {
        const [prev] = await kv([['GET', path]]);
        const state = prev ? JSON.parse(prev) : { secret: crypto.randomBytes(32).toString('hex'), members: {} };
        const member = state.members[id];
        // A removed laptop may still know the license. After removal only
        // surviving installation proofs may fetch keys, even under a new ID.
        if (member ? member.proof !== proof : state.closed || targets.length) return null;
        if (targets.some(t => state.members[t])) {
            for (const t of targets) delete state.members[t];
            state.closed = true;
            state.secret = crypto.randomBytes(32).toString('hex');
            state.generation = (state.generation || 1) + 1;
        }
        const now = Math.floor(Date.now() / 1000);
        state.members[id] = { proof, name, seen: now };
        const [saved] = await kv([['EVAL', SAVE_ACCOUNT, 1, path, prev || '', JSON.stringify(state)]]);
        if (saved !== 1) continue;
        const computers = Object.entries(state.members)
            .filter(([, m]) => now - m.seen <= COMPUTER_STALE)
            .map(([id, m]) => ({ id, name: m.name, last_seen: m.seen }));
        return { version: 2, generation: state.generation || 1, secret: state.secret, computers };
    }
    throw new Error('account busy');
}

// ---------------------------------------------------------------------------
// Device seats (off unless CADENCE_MAX_DEVICES is a positive number)
// ---------------------------------------------------------------------------

const DEVICE_RE = /^[A-Za-z0-9._:-]{8,128}$/;
const DEVICE_STALE = 30 * DAY; // a Mac not seen this long gives its seat up

function maxDevices() {
    const n = parseInt(process.env.CADENCE_MAX_DEVICES || '', 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
}

function normalizeDevice(raw) {
    return typeof raw === 'string' && DEVICE_RE.test(raw) ? raw : null;
}

function deviceList(hash) {
    return Object.entries(hash || {})
        .map(([id, v]) => {
            let d = {};
            try {
                d = JSON.parse(v) || {};
            } catch {}
            return { id, name: String(d.n || ''), last_seen: Number(d.t || 0), first_seen: Number(d.c || d.t || 0) };
        })
        .sort((a, b) => b.last_seen - a.last_seen);
}

// -> { ok: true, used, max } or { ok: false, max, devices }
async function claimDevice(key, device, name) {
    const max = maxDevices();
    if (!max || !device) return { ok: true, used: 0, max: 0 };
    const now = Math.floor(Date.now() / 1000);
    const hkey = `lic:dev:${key}`;
    const [flat] = await kv([['HGETALL', hkey]]);
    let devices = deviceList(hashToObject(flat));
    const mine = devices.find((d) => d.id === device);
    const cleanName = String(name || mine?.name || '')
        .replace(/[\u0000-\u001f\u007f]/g, '')
        .trim()
        .slice(0, 64);
    const entry = JSON.stringify({ n: cleanName, t: now, c: mine?.first_seen || now });
    if (mine) {
        await kv([['HSET', hkey, device, entry]]);
        return { ok: true, used: devices.length, max };
    }
    // A new Mac: one at a time per license, so two arriving together for
    // the last seat can't both take it or both be turned away.
    const lock = `lic:devlock:${key}`;
    let locked = false;
    for (let i = 0; i < 10 && !locked; i++) {
        const [got] = await kv([['SET', lock, '1', 'NX', 'EX', 5]]);
        locked = got === 'OK';
        if (!locked) await new Promise((r) => setTimeout(r, 30 + i * 15));
    }
    if (!locked) throw Object.assign(new Error('device seats busy'), { status: 503 });
    try {
        const [fresh] = await kv([['HGETALL', hkey]]);
        devices = deviceList(hashToObject(fresh));
        const stale = devices.filter((d) => d.last_seen < now - DEVICE_STALE);
        if (stale.length) {
            await kv([['HDEL', hkey, ...stale.map((d) => d.id)]]);
            devices = devices.filter((d) => !stale.includes(d));
        }
        if (devices.length >= max && !devices.some((d) => d.id === device)) {
            return {
                ok: false,
                max,
                devices: devices.map(({ id, name: n, last_seen }) => ({ id, name: n, last_seen })),
            };
        }
        const [, used] = await kv([
            ['HSET', hkey, device, entry],
            ['HLEN', hkey],
        ]);
        return { ok: true, used: Number(used), max };
    } finally {
        await kv([['DEL', lock]]).catch(() => {});
    }
}

async function releaseDevice(key, device) {
    if (!device) return false;
    const [removed] = await kv([['HDEL', `lic:dev:${key}`, device]]);
    return Number(removed) > 0;
}

// ---------------------------------------------------------------------------
// Rate limits. A counter per caller per window; if the store is down the
// request goes through (a limit must never be why a buyer can't buy).
// ---------------------------------------------------------------------------

function callerId(req) {
    const ip = String(req.headers?.['x-forwarded-for'] || req.headers?.['x-real-ip'] || '')
        .split(',')[0]
        .trim();
    return ip ? crypto.createHash('sha256').update(ip).digest('hex').slice(0, 20) : null;
}

async function allow(name, id, max, windowSeconds) {
    if (!id) return true;
    try {
        const rkey = `rl:${name}:${id}`;
        const [, n] = await kv([
            ['SET', rkey, '0', 'EX', windowSeconds, 'NX'],
            ['INCR', rkey],
        ]);
        return Number(n) <= max;
    } catch (e) {
        console.error('[billing] rate limit', e.message);
        return true;
    }
}

// ---------------------------------------------------------------------------
// Creating a license from a finished Checkout session (webhook and the
// welcome page both call this, possibly at once; every write here can be
// repeated safely, so whichever runs, and however often, the result is one
// license and one email)
// ---------------------------------------------------------------------------

// 100%-off promo codes finish with no_payment_required.
async function licenseFromSession(session) {
    if (session.metadata?.product !== 'cadence-pro') return null;
    if (session.status !== 'complete') return null;
    let key = normalizeKey(session.metadata.license_key);
    // A Founding Checkout opened just before those seats were withdrawn can
    // still be paid: it becomes Pro with nothing to renew, as it was sold.
    const founding = session.metadata.plan === 'lifetime';
    if (founding && session.payment_status !== 'paid') return null;
    const plan = founding ? 'comp' : session.metadata.plan;
    if (!key || (!founding && !PLANS[plan])) return null;

    const [isNew] = await kv([['SET', `lic:session:${session.id}`, key, 'NX']]);
    if (isNew !== 'OK') {
        const [mapped] = await kv([['GET', `lic:session:${session.id}`]]);
        key = normalizeKey(mapped) || key;
        const [exists] = await kv([['EXISTS', `lic:${key}`]]);
        if (exists) return key;
        // The session was claimed but its license never got written (a
        // crash in between): write it now.
    }

    const email = (session.customer_details?.email || session.customer_email || '').toLowerCase();
    const fields = {
        email,
        plan,
        customer: session.customer || '',
        subscription: session.subscription || '',
        status: 'active',
        period_end: 0,
        cancel_at: 0,
        created: new Date((session.created || Date.now() / 1000) * 1000).toISOString(),
        session: session.id,
        issued: Math.floor(Date.now() / 1000),
    };
    if (session.subscription) {
        try {
            const sub = await stripe('GET', `subscriptions/${session.subscription}`);
            Object.assign(fields, subFields(sub));
        } catch (e) {
            console.error('[billing] subscription read', e.message);
            fields.period_end = Math.floor(Date.now() / 1000) + 31 * DAY;
        }
    }
    const cmds = [['HSET', `lic:${key}`, ...Object.entries(fields).flatMap(([k, v]) => [k, String(v)])]];
    if (session.subscription) cmds.push(['SET', `lic:sub:${session.subscription}`, key]);
    if (session.customer) cmds.push(['SADD', `lic:cust:${session.customer}`, key]);
    if (email) cmds.push(['SADD', `lic:email:${emailId(email)}`, key]);
    const claim = session.metadata.claim;
    if (claim && /^[0-9a-f]{32}$/.test(claim)) {
        cmds.push(['SET', `lic:claim:${claim}`, key, 'EX', DAY]);
        // Who opened this Checkout: only they are handed the key (license.js).
        if (session.metadata.claim_by) cmds.push(['SET', `lic:claimby:${claim}`, session.metadata.claim_by, 'EX', DAY]);
    }
    await kv(cmds);

    // The key on later invoices too, so a buyer who loses it finds it in
    // the billing portal. (The first invoice gets it from Checkout.)
    if (session.customer) {
        await stripe('POST', `customers/${session.customer}`, {
            invoice_settings: { custom_fields: { 0: { name: 'License key', value: key } } },
        }).catch((e) => console.error('[billing] customer key field', e.message));
    }
    return key;
}

// Sends the purchase email if it hasn't gone out yet. Never throws: a
// license exists whether or not its email could be sent. -> was it sent
// (now or earlier)?
async function sendPurchaseEmail(key) {
    try {
        const lic = await getLicense(key);
        if (!lic) return false;
        if (lic.emailed) return true;
        if (!lic.email || !mailer.provider()) {
            if (lic.email) console.log('[billing] purchase email not sent: no email provider configured');
            return false;
        }
        // One sender at a time; the lock lapses so a failed send can be retried.
        const [lock] = await kv([['SET', `lic:mailing:${key}`, '1', 'NX', 'EX', 60]]);
        if (lock !== 'OK') return false;
        const result = await mailer.send(mailer.purchaseEmail(key, lic));
        if (result.sent) await setLicense(key, { emailed: new Date().toISOString() });
        else await kv([['DEL', `lic:mailing:${key}`], ['HINCRBY', `lic:${key}`, 'email_tries', 1]]);
        return result.sent;
    } catch (e) {
        console.error('[billing] purchase email', e.message);
        return false;
    }
}

// Is a purchase email still owed and worth another try? The webhook asks
// Stripe to deliver again while it is, which is what retries a failed send.
const EMAIL_TRIES = 8;
async function purchaseEmailOwed(key) {
    if (!mailer.provider()) return false;
    const lic = await getLicense(key);
    if (!lic || !lic.email || lic.emailed) return false;
    // Another delivery is sending it right now; it asks for the retry if it fails.
    const [sending] = await kv([['EXISTS', `lic:mailing:${key}`]]);
    if (sending) return false;
    if (Number(lic.email_tries || 0) >= EMAIL_TRIES) {
        console.error('[billing] purchase email given up after', EMAIL_TRIES, 'tries; send the key by hand');
        return false;
    }
    return true;
}

// ---------------------------------------------------------------------------
// Request helpers
// ---------------------------------------------------------------------------

// Reads the stream itself: touching req.body makes Vercel parse (and
// consume) it, and the webhook signature needs the exact raw bytes.
async function readRaw(req, limit = 65536) {
    let raw = '';
    for await (const chunk of req) {
        raw += chunk;
        if (raw.length > limit) throw new Error('too large');
    }
    return raw;
}

async function readJson(req) {
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
    if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
    return JSON.parse((await readRaw(req, 4096)) || '{}');
}

module.exports = {
    PLANS,
    PAID,
    tierOf,
    SITE,
    stripe,
    verifyWebhook,
    periodEnd,
    subFields,
    kv,
    getLicense,
    setLicense,
    newKey,
    normalizeKey,
    licenseId,
    liveStatus,
    tokenFor,
    TRIAL_DAYS,
    startTrial,
    revokeLicense,
    keysForCustomer,
    keysForEmail,
    normalizeComputer,
    accountFor,
    maxDevices,
    normalizeDevice,
    claimDevice,
    releaseDevice,
    callerId,
    allow,
    licenseFromSession,
    sendPurchaseEmail,
    purchaseEmailOwed,
    readRaw,
    readJson,
};
