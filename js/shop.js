'use strict';
// SHOP: real-money purchases through Stripe Checkout (server side: worker/shop.js). The phone never sees a
// card: it asks our server for a Stripe page, the player pays there, Stripe tells our server, and the game
// collects whatever was paid for (coins, packs, Remove ads, CLUTCH Pass) the next time it checks in.
// Prices shown here are display copies: the server's SKUS list is what's actually charged.
const SHOP_ITEMS = {
  c1: { price: '$0.99', coins: 18000 },
  c2: { price: '$4.99', coins: 100000, tag: 'Popular' },
  c3: { price: '$9.99', coins: 220000, tag: '+10% bonus' },
  c4: { price: '$19.99', coins: 480000, tag: 'Best value' },
  p_frost: { price: '$0.99', packs: ['frost'], label: 'Frostbite pack', promo: true },
  p_frost6: { price: '$4.99', packs: ['frost', 'frost', 'frost', 'frost', 'frost', 'frost'], label: '6 Frostbite packs', tag: '+1 free', promo: true },
  p_icon: { price: '$0.99', packs: ['icon'], label: 'Icon pack' },
  p_icon6: { price: '$4.99', packs: ['icon', 'icon', 'icon', 'icon', 'icon', 'icon'], label: '6 Icon packs', tag: '+1 free' },
  noads: { price: '$2.99', noads: true, label: 'Remove ads' },
  pass: { price: '$2.99', pass: true, label: 'Frostbite Pass Premium' },
};
// measured by opening 100,000 of each pack with the real rollPack (shown in the shop: players deserve to know)
const PACK_ODDS = {
  std: [['95+', '0.9%'], ['90–94', '12.1%'], ['85–89', '55.3%']],
  pro: [['95+', '25.4%'], ['90–94', '77.6%'], ['90+ card', '100%']],
  frost: [['Frostbite (98–102)', '100%'], ['87+ card', '100%']],
  leg: [['95+', '100%'], ['90–94', '5.0%'], ['85–89', '27.4%']],
  icon: [['95+', '100% (all 5)'], ['', ''], ['', '']],
};
const SHOP_API = '/api/shop/';

const Shop = {
  on: false, // the shop shows once the server says Stripe is connected (and not in BE/NL)
  check() {
    return fetch(SHOP_API + 'ping', { cache: 'no-store' }).then((r) => r.json()).then((j) => { Shop.on = !!j.on && !['BE', 'NL'].includes(j.country); Shop.test = j.on && !j.live; return Shop.on; }).catch(() => false);
  },
  passOn: () => Pass.owned(), // premium Season Pass for the current season
  noAds: () => !!Store.data.noAds || Shop.passOn(),
  async api(path, body) {
    const t = await Account.token();
    if (!t) throw new Error('Please sign in again.');
    const r = await fetch(SHOP_API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ token: t }, body || {})) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Could not reach the shop. Check your internet.');
    return j;
  },
  // collect anything paid for and not yet handed over. Returns what was added.
  async sync(quiet) {
    if (!Account.user || Shop.syncing) return [];
    Shop.syncing = true;
    try {
      const st = await Shop.api('state');
      const d = Store.data;
      const got = [];
      for (const g of st.grants || []) {
        const it = SHOP_ITEMS[g.sku]; if (!it) continue;
        if (it.coins) d.coins += it.coins;
        if (it.packs) Obj.data().packs.push(...it.packs);
        if (it.noads) d.noAds = true;
        if (it.pass) d.passSeason = g.season || SEASON.id;
        got.push(it);
      }
      d.buys = (d.buys || 0) + got.length;
      Store.save();
      if (got.length) { await Shop.api('claim', { ids: st.grants.map((g) => g.id) }); Account.push(); }
      if (got.length && !quiet) Shop.celebrate(got);
      return got;
    } catch (_) { return []; } finally { Shop.syncing = false; }
  },
  celebrate(got) {
    const lines = got.map((it) => (it.pass ? 'Frostbite Pass Premium' : it.coins ? `+${it.coins.toLocaleString()} coins` : it.packs ? `${it.label} added to Your packs` : it.label)).join('<br>');
    Sfx.achievement(); confetti(1600);
    modal(`<div class="center"><div class="intro-ic" style="margin:0 auto 10px;background:linear-gradient(135deg,#ffcf4d,#ff8a1a)">${ico('gift', 26)}</div>
      <h2 class="d">Thanks for supporting CLUTCH!</h2><p style="font-weight:700">${lines}</p></div>
      <button class="btn primary big" data-close style="width:100%">Let's go</button>`, null, 'sheet');
  },
  // back from Stripe: the payment note can take a few seconds to reach us, so check a few times
  async afterPay() {
    toast('Payment received. Adding your items…');
    for (let i = 0; i < 8; i++) {
      const got = await Shop.sync(true);
      if (got.length) { if (got.some((it) => it.pass)) Shop.passWelcome(); if (got.some((it) => !it.pass)) Shop.celebrate(got.filter((it) => !it.pass)); return; }
      await sleep(2500);
    }
    toast("Still processing. Your items will appear in a minute: reopen the Shop.");
  },
  passWelcome() {
    Sfx.achievement(); confetti(1600);
    modal(`<div class="center"><div class="intro-ic" style="margin:0 auto 10px;background:linear-gradient(135deg,#1a1a2e,#ffcf4d)">${ico('crown', 26)}</div>
      <h2 class="d">Premium unlocked!</h2><p>Every premium reward you've reached is ready to claim. No ads, double daily coins, a free Pro pack every day and the gold PASS badge are on for the whole season.</p></div>
      <button class="btn primary big" id="go" style="width:100%">Claim my rewards</button>`, (bg) => { $('#go', bg).addEventListener('click', () => { bg.remove(); PassScreen(); }); }, 'sheet');
  },
  async buy(sku) {
    if (!Account.user) { requireAccount('Shop', () => ShopScreen(), 'Purchases are saved to your account, so you never lose them.'); return; }
    if (!Store.data.buyOk) {
      modal(`<h2 class="d">Real money</h2><p>This uses real money. If you're under 18, ask a parent before buying.</p>
        <div class="actions two"><button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">A parent is OK / I'm 18+</button></div>`, (bg) => {
        $('#ok', bg).addEventListener('click', () => { Store.data.buyOk = true; Store.save(); bg.remove(); Shop.buy(sku); });
      }, 'sheet');
      return;
    }
    if (Shop.busy) return;
    Shop.busy = true; toast('Opening secure checkout…');
    try { const j = await Shop.api('checkout', { sku, season: SEASON.id }); Track.ev('checkout', sku); location.href = j.url; }
    catch (e) { toast(e.message); Shop.busy = false; }
  },
  // Pass perk: a free Pro pack each day
  passPackReady: () => Shop.passOn() && Store.data.passPack !== dayKey(),
  takePassPack() { if (!Shop.passPackReady()) return; Store.data.passPack = dayKey(); Obj.data().packs.push('pro'); Store.save(); Sfx.coin(); toast('Free Pro pack added to Your packs'); },
};

function oddsTable() {
  return `<table class="odds"><tr><th>Pack</th><th colspan="3">Chance per pack</th></tr>${PACKS.map((p) => `<tr><td><b>${p.name}</b></td>${(PACK_ODDS[p.id] || []).map(([k, v]) => `<td>${k ? `${esc(k)}<br><b>${v}</b>` : ''}</td>`).join('')}</tr>`).join('')}</table>
    <p class="mute" style="font-size:12px">Chance that a pack contains at least one card in that rating range. Measured by opening 100,000 of each.</p>
    ${typeof FROST_ODDS !== 'undefined' && frostLive() ? `<p class="mute" style="font-size:12px"><b>Frostbite card chance per pack:</b> ${PACKS.filter((k) => FROST_ODDS[k.id]).map((k) => `${k.name} ${+(frostChance(k.id) * 100).toFixed(1)}%`).join(' · ')}${frostEvery() ? ' (doubled for the Christmas Cup)' : ''}.</p>` : ''}`;
}
function showOdds() { modal(`<h2 class="d">Pack odds</h2>${oddsTable()}<button class="btn primary big" data-close style="width:100%">Got it</button>`, null, 'sheet'); }

function ShopScreen() {
  App.g = null;
  const d = Store.data, pass = Shop.passOn();
  const coinCard = (sku) => { const it = SHOP_ITEMS[sku]; return `<button class="shop-it" data-buy="${sku}">${it.tag ? `<span class="shop-tag">${it.tag}</span>` : ''}<div class="shop-ic">${ico('coin', 30)}</div><b>${it.coins.toLocaleString()}</b><small>coins</small><span class="shop-price">${it.price}</span></button>`; };
  const packCard = (sku) => { const it = SHOP_ITEMS[sku], p = PACKS.find((x) => x.id === it.packs[0]); return `<button class="shop-it" data-buy="${sku}">${it.tag ? `<span class="shop-tag">${it.tag}</span>` : ''}<div class="pack-art mini" style="background:${p.grad}"><div class="pa-shine"></div><span>CLUTCH</span><b>${p.name}</b></div><b>${it.label}</b><small>${p.blurb}</small><span class="shop-price">${it.price}</span></button>`; };
  const el = go(`
    <div class="topbar"><button class="icon-btn" id="back">${ico('back', 20)}</button><h1 class="d" style="margin:0">Shop</h1><span class="chip">${ico('coin', 14)} ${d.coins.toLocaleString()}</span></div>
    ${Pass.live() ? `<button class="pass-card" id="toPass">
      <div class="pass-top"><span class="pass-badge">PASS</span><b>Frostbite Pass</b></div>
      <ul><li><b>${PREM_TOT.icon} Icon packs</b> + ${PREM_TOT.frost} Frostbite packs</li><li>${PREM_TOT.cards} exclusive <b>100–101 Frostbite</b> cards</li><li>${Math.round(PREM_TOT.c / 1000)}K coins + the Frozen Field</li><li>No ads, double daily coins, daily Pro pack</li></ul>
      ${pass ? '<p class="pass-on">Premium unlocked · tap to claim</p>' : '<span class="btn primary big" style="width:100%;display:block">Premium · $2.99</span><p class="pass-fine">One-time for this season. The free track is open to everyone.</p>'}
    </button>` : ''}
    <div class="group-title">Coins</div>
    <div class="shop-grid">${['c1', 'c2', 'c3', 'c4'].map(coinCard).join('')}</div>
    <div class="group-title">Packs <button class="linkish" id="odds">See odds</button></div>
    <div class="shop-grid">${(frostLive() ? ['p_frost', 'p_frost6', 'p_icon', 'p_icon6'] : ['p_icon', 'p_icon6']).map(packCard).join('')}</div>
    ${d.noAds || pass ? '' : `<div class="group-title">No ads</div><button class="free-pack" data-buy="noads"><div class="fp-ic">${ico('shield', 26)}</div><div class="grow"><b>Remove ads · $3.99</b><small>One-time. No ads between games, forever. "Watch an ad" rewards stay optional.</small></div><span class="chip on">Buy</span></button>`}
    ${Shop.test ? '<p class="auth-msg" style="text-align:center;color:var(--orange)">TEST MODE: use card 4242 4242 4242 4242. No real money.</p>' : ''}<p class="mute center" style="font-size:12px;font-weight:600;line-height:1.5;margin:16px 6px 0">Secure checkout by Stripe. Under 18? Ask a parent first. Items are saved to your account.<br><button class="linkish" id="restore">Missing a purchase? Tap to check again</button></p>`);
  $('#back', el).addEventListener('click', () => Packs());
  $$('[data-buy]', el).forEach((b) => b.addEventListener('click', () => Shop.buy(b.dataset.buy)));
  $('#odds', el).addEventListener('click', showOdds);
  $('#restore', el).addEventListener('click', async () => { const got = await Shop.sync(); if (!got.length) toast('All your purchases are already added'); ShopScreen(); });
  const tp = $('#toPass', el); if (tp) tp.addEventListener('click', () => PassScreen());
  if (Account.user) Shop.sync(true).then((got) => { if (got.length) { Shop.celebrate(got); ShopScreen(); } });
  return el;
}
