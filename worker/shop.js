// CLUTCH SHOP (real-money purchases) — runs on clutchgame.app's worker. Stripe takes the card; nothing about
// payment cards ever touches this code or the game.
//   POST /api/shop/checkout {token, sku}  -> {url}   a Stripe Checkout page for a signed-in player
//   POST /api/shop/webhook                <- Stripe  verified with STRIPE_WEBHOOK, then the item is recorded
//   POST /api/shop/state    {token}       -> {grants:[{id,sku,season}]}   items paid for but not yet given
//   POST /api/shop/claim    {token, ids}  -> marks items as given (the game adds them to the save)
// Each player's purchases live in their own Durable Object (Shop, keyed by Firebase uid).
// Secrets (Cloudflare dashboard > Workers > clutch > Settings > Variables and Secrets):
//   STRIPE_SECRET   sk_test_… (test mode) or sk_live_… (real money)
//   STRIPE_WEBHOOK  whsec_… from the Stripe webhook endpoint
// Prices are only ever read from SKUS here, never from the phone.
export const SKUS = {
  c1: { name: '18,000 coins', cents: 99, coins: 18000 },
  c2: { name: '100,000 coins', cents: 499, coins: 100000 },
  c3: { name: '220,000 coins', cents: 999, coins: 220000 },
  c4: { name: '480,000 coins', cents: 1999, coins: 480000 },
  p_icon: { name: 'Icon pack', cents: 99, packs: ['icon'] },
  p_icon6: { name: '6 Icon packs', cents: 499, packs: ['icon', 'icon', 'icon', 'icon', 'icon', 'icon'] },
  p_frost: { name: 'Frostbite pack', cents: 99, packs: ['frost'] },
  p_frost6: { name: '6 Frostbite packs', cents: 499, packs: ['frost', 'frost', 'frost', 'frost', 'frost', 'frost'] },
  noads: { name: 'Remove ads', cents: 299, noads: true },
  pass: { name: 'Season Pass Premium', cents: 299, pass: true }, // one-time, per season (rebuy each new season)
};
const AUTH_KEY = 'AIzaSyCF7DE1ARi8WSX5-YMyRACLDvgg1EX2a_E';
const SITE = 'https://clutchgame.app';
const BLOCKED = ['BE', 'NL']; // paid random packs (and coins that buy them) are banned there
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

// who is this? (a Firebase ID token from the game's sign-in)
async function uidOf(token, env) {
  if (!token || typeof token !== 'string') return null;
  if (env.DEV_FAKE_AUTH === '1' && token.startsWith('test:')) return token.slice(5); // local tests only (.dev.vars)
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${AUTH_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: token }) });
  if (!r.ok) return null;
  const j = await r.json();
  return (j.users && j.users[0] && j.users[0].localId) || null;
}
async function stripe(env, path, form) {
  const r = await fetch((env.STRIPE_API || 'https://api.stripe.com') + '/v1/' + path, {
    method: 'POST', body: new URLSearchParams(form),
    headers: { Authorization: 'Bearer ' + env.STRIPE_SECRET, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20' },
  });
  const j = await r.json();
  if (!r.ok) throw new Error((j.error && j.error.message) || 'stripe error');
  return j;
}
// Stripe-Signature: t=…,v1=…  ->  HMAC-SHA256(secret, `${t}.${body}`)
async function verifySig(body, header, secret) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map((kv) => kv.split('=')));
  const t = parts.t, sigs = header.split(',').filter((kv) => kv.startsWith('v1=')).map((kv) => kv.slice(3));
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - +t) > 600) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(t + '.' + body)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
  return sigs.some((s) => s.length === hex.length && [...s].reduce((d, c, i) => d | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0);
}
const shopOf = (env, uid) => env.SHOP.get(env.SHOP.idFromName(uid));
const call = (env, uid, op, data) => shopOf(env, uid).fetch('https://shop/' + op, { method: 'POST', body: JSON.stringify(data || {}) }).then((r) => r.json());

export async function handleShop(req, env) {
  const url = new URL(req.url), path = url.pathname.slice('/api/shop/'.length);
  if (path === 'ping') return json({ on: !!(env.STRIPE_SECRET && env.STRIPE_WEBHOOK), live: !!(env.STRIPE_SECRET && env.STRIPE_SECRET.startsWith('sk_live_')), country: (req.cf && req.cf.country) || '' });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!env.STRIPE_SECRET || !env.STRIPE_WEBHOOK) return json({ error: 'The shop is opening soon.' }, 503);
  if (path === 'webhook') {
    const body = await req.text();
    if (!(await verifySig(body, req.headers.get('Stripe-Signature'), env.STRIPE_WEBHOOK))) return json({ error: 'bad signature' }, 400);
    const ev = JSON.parse(body), o = ev.data && ev.data.object;
    if (ev.type === 'checkout.session.completed' && o && o.metadata && o.metadata.uid && SKUS[o.metadata.sku]) {
      if (o.payment_status === 'paid') await call(env, o.metadata.uid, 'grant', { id: o.id, sku: o.metadata.sku, season: o.metadata.season || null });
    } else if (ev.type === 'charge.refunded' && o && o.metadata && o.metadata.uid) {
      await call(env, o.metadata.uid, 'refund', { pi: o.payment_intent });
    }
    return json({ ok: true });
  }
  let b = {}; try { b = await req.json(); } catch (_) {}
  const uid = await uidOf(b.token, env);
  if (!uid) return json({ error: 'Please sign in again.' }, 401);
  if (path === 'checkout') {
    const sku = SKUS[b.sku]; if (!sku) return json({ error: 'Unknown item.' }, 400);
    const country = (req.cf && req.cf.country) || '';
    if (BLOCKED.includes(country)) return json({ error: "Purchases aren't available in your country." }, 403);
    const form = {
      mode: 'payment', client_reference_id: uid, 'metadata[uid]': uid, 'metadata[sku]': b.sku,
      'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'usd', 'line_items[0][price_data][unit_amount]': String(sku.cents),
      'line_items[0][price_data][product_data][name]': 'CLUTCH · ' + sku.name,
      success_url: SITE + '/?paid={CHECKOUT_SESSION_ID}', cancel_url: SITE + '/?paycancel=1',
    };
    if (sku.pass) { if (!/^s\d{1,3}$/.test(b.season || '')) return json({ error: 'Unknown season.' }, 400); form['metadata[season]'] = b.season; }
    form['payment_intent_data[metadata][uid]'] = uid; form['payment_intent_data[metadata][sku]'] = b.sku;
    try { const s = await stripe(env, 'checkout/sessions', form); return json({ url: s.url }); } catch (e) { return json({ error: 'Could not start checkout. Try again.' }, 502); }
  }
  if (path === 'state') return json(await call(env, uid, 'state'));
  if (path === 'claim') return json(await call(env, uid, 'claim', { ids: Array.isArray(b.ids) ? b.ids.slice(0, 50) : [] }));
  return json({ error: 'not found' }, 404);
}

// one per player: what they paid for, and whether the game has handed it over yet
export class Shop {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(req) {
    const op = new URL(req.url).pathname.slice(1), d = await req.json(), S = this.ctx.storage;
    if (op === 'grant') { const k = 'g:' + d.id; if (!(await S.get(k))) await S.put(k, { sku: d.sku, season: d.season || null, t: Date.now(), claimed: false }); return json({ ok: true }); }
    if (op === 'refund') { await S.put('r:' + d.pi, Date.now()); return json({ ok: true }); }
    if (op === 'state') {
      const all = await S.list({ prefix: 'g:' }), grants = [];
      for (const [k, v] of all) if (!v.claimed) grants.push({ id: k.slice(2), sku: v.sku, season: v.season || null });
      return json({ grants });
    }
    if (op === 'claim') { for (const id of d.ids) { const k = 'g:' + id, v = await S.get(k); if (v && !v.claimed) await S.put(k, Object.assign(v, { claimed: true, ct: Date.now() })); } return json({ ok: true }); }
    return json({ error: 'op' }, 400);
  }
}
