'use strict';
// PROMOS: special cards that only come from packs and the Season Pass. First batch: FROSTBITE (winter 2026).
// Promo cards are boosted copies of real 2026 players, appended to TE.PLAYERS with era 'frost' and promo:'frost'.
// They never show up in drafts, Daily puzzles or lookups (every TE.PLAYERS loop skips p.promo); they live in
// packs, the binder, My Club and the Transfer Market.
//
// IDS MUST NEVER MOVE: the save stores card ids. Promo ids start right after the base roster (PROMO_BASE). If the
// roster data ever grows, add the new real players AFTER the promos, or the saves would point at the wrong cards.
const PROMO_BASE = 3678;
// base = id of the real 2026 card, r = Frostbite rating, pool: pack (in packs) · free (Pass free track) · pass (Pass premium only)
const FROST_CARDS = [
  { base: 3110, r: 93, pool: 'pack' }, { base: 3528, r: 92, pool: 'pack' }, { base: 3646, r: 93, pool: 'pack' },   // QBs Jackson, Hurts, Daniels
  { base: 3530, r: 94, pool: 'pack' }, { base: 3112, r: 93, pool: 'pack' },                                          // RBs Barkley, Henry
  { base: 3436, r: 95, pool: 'pack' }, { base: 3454, r: 93, pool: 'pack' }, { base: 3183, r: 92, pool: 'pack' },   // WRs Jefferson, Brown, Higgins
  { base: 3346, r: 91, pool: 'pack' }, { base: 3273, r: 90, pool: 'pack' },                                          // TEs Kelce, Kraft
  { base: 3348, r: 92, pool: 'pack' },                                                                                // OL Trey Smith
  { base: 3578, r: 95, pool: 'pack' }, { base: 3349, r: 94, pool: 'pack' }, { base: 3118, r: 92, pool: 'pack' },   // DL Bosa, Jones, Hendrickson
  { base: 3121, r: 91, pool: 'pack' },                                                                                // LB Roquan Smith
  { base: 3563, r: 91, pool: 'pack' }, { base: 3210, r: 90, pool: 'pack' },                                          // CB Ramsey, Ward
  { base: 3089, r: 91, pool: 'pack' },                                                                                // S Budda Baker
  { base: 3269, r: 91, pool: 'free' }, { base: 3542, r: 91, pool: 'free' }, { base: 3264, r: 91, pool: 'free' },   // Pass free: Jacobs, Baun, Joseph
  { base: 3124, r: 98, pool: 'pass' }, { base: 3402, r: 99, pool: 'pass' }, { base: 3182, r: 99, pool: 'pass' },   // Pass premium: Hamilton, Garrett, Chase
  { base: 3341, r: 98, pool: 'pass' },                                                                                // Pass premium finale: Mahomes
];
const FROST = {
  name: 'Frostbite',
  start: 1796878800000, // Dec 10 2026, 12:00am Eastern
  end: 1799557200000,   // Jan 10 2027, 12:00am Eastern
};
(function addPromoCards() {
  if (TE.PLAYERS.length !== PROMO_BASE) { console.error('Promo ids would shift: roster has', TE.PLAYERS.length, 'cards, expected', PROMO_BASE); return; }
  FROST_CARDS.forEach((c, i) => {
    const b = TE.PLAYERS[c.base];
    const id = PROMO_BASE + i;
    TE.PLAYERS.push(Object.assign({}, b, { id, r: Math.min(99, c.r), era: 'frost', promo: 'frost', base: c.base, pool: c.pool }));
    c.id = id;
  });
})();
const frostIds = (pool) => FROST_CARDS.filter((c) => c.id !== undefined && (!pool || c.pool === pool)).map((c) => c.id);
const frostLive = () => Date.now() >= FROST.start && Date.now() < FROST.end;
// Frostbite cards are VERY rare: chance per pack. The Christmas Cup doubles every chance.
const FROST_ODDS = { std: 0.004, pro: 0.008, leg: 0.015, icon: 0.03, frost: 0.08 };
const frostEvery = () => typeof XEvent !== 'undefined' && XEvent.live() && frostLive();
const frostChance = (packId) => (FROST_ODDS[packId] || 0) * (frostEvery() ? 2 : 1);
// within a hit, a 90 is 6x as likely as a 95
const FROST_W = { 90: 6, 91: 5, 92: 4, 93: 3, 94: 2, 95: 1 };
const frostPick = () => {
  const ids = frostIds('pack'), w = (id) => FROST_W[TE.PLAYERS[id].r] || 1;
  let x = Math.random() * ids.reduce((a, id) => a + w(id), 0);
  for (const id of ids) { x -= w(id); if (x <= 0) return id; }
  return ids[0];
};
const isPromo = (pid) => !!(TE.PLAYERS[pid] && TE.PLAYERS[pid].promo);

// ======================= SEASON PASS =======================
// One pass per season. The free track is for everyone; the premium track (and the perks: no ads, double daily
// coins, a free Pro pack a day, the PASS badge) unlock with a one-time $2.99 purchase for that season.
// Progress = XP earned this season (every game already gives XP), TIER_XP per tier.
const SEASON = { id: 's1', name: 'Frostbite Pass', start: FROST.start, end: FROST.end, tiers: 25 };
const TIER_XP = 200;
// reward: {c: coins} | {p: [pack ids]} | {card: pid} | {field: theme prize flag, label}
const fc = (i) => frostIds('free')[i], pc = (i) => frostIds('pass')[i];
const PASS_FREE = [
  { c: 2000 }, { p: ['std'] }, { p: ['pro'] }, { c: 3000 }, { card: fc(0) },
  { p: ['pro'] }, { c: 4000 }, { p: ['frost'] }, { p: ['pro'] }, { card: fc(1) },
  { c: 5000 }, { p: ['frost'] }, { p: ['leg'] }, { c: 5000 }, { card: fc(2) },
  { p: ['pro'] }, { p: ['frost'] }, { c: 6000 }, { p: ['leg'] }, { p: ['frost'] },
  { c: 8000 }, { p: ['icon'] }, { p: ['frost'] }, { c: 10000 }, { p: ['icon'] },
];
const PASS_PREM = [
  { p: ['icon'], c: 10000 }, { p: ['frost'] }, { c: 5000 }, { p: ['icon'] }, { p: ['frost', 'frost'] },
  { c: 10000 }, { p: ['icon'] }, { card: pc(0) }, { p: ['frost'] }, { p: ['icon', 'icon'] },
  { c: 15000 }, { p: ['frost', 'frost'] }, { p: ['icon'] }, { card: pc(1) }, { c: 20000 },
  { p: ['icon', 'icon'] }, { p: ['frost', 'frost'] }, { card: pc(2) }, { p: ['icon'] }, { c: 25000 },
  { p: ['frost', 'frost', 'frost'] }, { p: ['icon', 'icon'] }, { c: 30000 }, { p: ['icon', 'icon', 'icon'] }, { card: pc(3), field: 'frozenField', label: 'Frozen Field' },
];

const Pass = {
  live: () => Date.now() >= SEASON.start && Date.now() < SEASON.end,
  data() {
    const d = Store.data;
    if (!d.bp || d.bp.s !== SEASON.id) d.bp = { s: SEASON.id, pts: 0, cf: [], cp: [] };
    return d.bp;
  },
  owned: () => Store.data.passSeason === SEASON.id && Pass.live(),
  tier() { return Math.min(SEASON.tiers, Math.floor(Pass.data().pts / TIER_XP)); },
  addXP(n) { if (Pass.live() && n > 0) Pass.data().pts += n; },
  canClaim(track, i) { const b = Pass.data(); return i < Pass.tier() && !(track === 'f' ? b.cf : b.cp).includes(i) && (track === 'f' || Pass.owned()); },
  ready() { let n = 0; for (let i = 0; i < Pass.tier(); i++) { if (Pass.canClaim('f', i)) n++; if (Pass.canClaim('p', i)) n++; } return n; },
  give(rw) {
    const d = Store.data, out = [];
    if (rw.c) { d.coins += rw.c; out.push(`+${rw.c.toLocaleString()} coins`); }
    if (rw.p) { Obj.data().packs.push(...rw.p); out.push(rw.p.length + ' × ' + packName(rw.p[0]) + ' pack'); }
    if (rw.card !== undefined) { d.coll[rw.card] = (d.coll[rw.card] || 0) + 1; out.push('Frostbite ' + TE.PLAYERS[rw.card].name); }
    if (rw.field) { d[rw.field] = true; out.push(rw.label); }
    return out;
  },
  claim(track, i) {
    if (!Pass.canClaim(track, i)) return [];
    const b = Pass.data();
    (track === 'f' ? b.cf : b.cp).push(i);
    const out = Pass.give((track === 'f' ? PASS_FREE : PASS_PREM)[i]);
    Store.save();
    return out;
  },
  claimAll() {
    let out = [];
    for (let i = 0; i < Pass.tier(); i++) { out = out.concat(Pass.claim('f', i)); if (Pass.owned()) out = out.concat(Pass.claim('p', i)); }
    return out;
  },
};
// every XP gain also fills the pass
(function () { const add = addXP; addXP = function (n, why) { Pass.addXP(n); return add(n, why); }; })();

function rewardHtml(rw) {
  if (rw.card !== undefined) return `<div class="rw-card">${pcard(rw.card, { cls: 'mini' })}</div>`;
  const bits = [];
  if (rw.p) { const p = PACKS.find((x) => x.id === rw.p[0]); bits.push(`<div class="pack-art mini" style="background:${p.grad}"><div class="pa-shine"></div><span>CLUTCH</span><b>${p.name}</b></div>${rw.p.length > 1 ? `<i class="rw-x">×${rw.p.length}</i>` : ''}`); }
  if (rw.c) bits.push(`<div class="rw-coins">${ico('coin', 18)}<b>${rw.c >= 1000 ? rw.c / 1000 + 'K' : rw.c}</b></div>`);
  return `<div class="rw-stack">${bits.join('')}</div>`;
}
function passBanner() {
  if (!Pass.live()) return '';
  const t = Pass.tier(), n = Pass.ready(), into = Pass.data().pts % TIER_XP;
  return `<button class="bp-banner" data-act="pass"><div class="bp-flakes"></div><div class="grow"><small>${Pass.owned() ? 'FROSTBITE PASS · PREMIUM' : 'NEW · FROSTBITE PASS'}</small><b>Tier ${t} / ${SEASON.tiers}</b>
    <div class="bp-bar"><i style="width:${t >= SEASON.tiers ? 100 : (into / TIER_XP) * 100}%"></i></div></div>${n ? `<span class="bp-claim">${n} to claim</span>` : `<span class="bp-claim soft">Open</span>`}</button>`;
}
function PassScreen() {
  App.g = null;
  const b = Pass.data(), t = Pass.tier(), own = Pass.owned();
  const left = Math.max(0, SEASON.end - Date.now()), days = Math.floor(left / 864e5), hrs = Math.floor((left % 864e5) / 36e5);
  const row = (i) => {
    const got = i < t, cf = b.cf.includes(i), cp = b.cp.includes(i);
    const cell = (track, rw, done) => `<div class="bp-cell ${track === 'p' ? 'prem' : ''} ${got ? 'got' : ''} ${done ? 'done' : ''} ${track === 'p' && !own ? 'bp-locked' : ''}">
      ${rewardHtml(rw)}${done ? `<span class="bp-tick">${ico('check', 14)}</span>` : Pass.canClaim(track, i) ? `<button class="bp-take" data-t="${track}" data-i="${i}">Claim</button>` : track === 'p' && !own ? `<span class="bp-lock">${ico('lock', 14)}</span>` : ''}</div>`;
    return `<div class="bp-row ${got ? 'got' : ''} ${i === t ? 'next' : ''}"><div class="bp-num">${i + 1}</div>${cell('f', PASS_FREE[i], cf)}${cell('p', PASS_PREM[i], cp)}</div>`;
  };
  const el = go(`
    <div class="topbar"><button class="icon-btn" id="back">${ico('back', 20)}</button><h1 class="d" style="margin:0">Frostbite Pass</h1></div>
    <div class="bp-hero"><div class="bp-flakes"></div>
      <small>SEASON 1 · ENDS IN ${days}D ${hrs}H</small><b>Tier ${t} <span>/ ${SEASON.tiers}</span></b>
      <div class="bp-bar big"><i style="width:${t >= SEASON.tiers ? 100 : ((b.pts % TIER_XP) / TIER_XP) * 100}%"></i></div>
      <p>${t >= SEASON.tiers ? 'Pass complete!' : `${TIER_XP - (b.pts % TIER_XP)} XP to tier ${t + 1}. Every game you play earns XP.`}</p>
      ${own ? '<div class="bp-owned">PREMIUM UNLOCKED</div>' : `<button class="btn primary big bp-buy" id="buy">Unlock Premium · $2.99</button><p class="bp-fine">One-time for this season. 14 Icon packs, 11 Frostbite packs, 4 exclusive 98–99 Frostbite cards, 115K coins, the Frozen Field + no ads. Worth over $30.</p>`}
      ${Pass.ready() ? `<button class="btn big" id="all" style="width:100%;margin-top:8px">Claim all (${Pass.ready()})</button>` : ''}
    </div>
    <div class="bp-head"><span></span><b>FREE</b><b class="gold">PREMIUM</b></div>
    <div class="bp-track">${Array.from({ length: SEASON.tiers }, (_, i) => row(i)).join('')}</div>`);
  $('#back', el).addEventListener('click', () => goTab('play'));
  const by = $('#buy', el); if (by) by.addEventListener('click', () => (Shop.on ? Shop.buy('pass') : toast('Premium opens very soon!')));
  const all = $('#all', el); if (all) all.addEventListener('click', () => { const out = Pass.claimAll(); if (out.length) { Sfx.achievement(); confetti(1200); toast(out.length + ' rewards claimed'); } PassScreen(); });
  $$('[data-t]', el).forEach((x) => x.addEventListener('click', () => { const out = Pass.claim(x.dataset.t, +x.dataset.i); if (out.length) { Sfx.coin(); toast(out.join(' · ')); } PassScreen(); }));
  const nx = $('.bp-row.next', el); if (nx) setTimeout(() => nx.scrollIntoView({ block: 'center' }), 60);
  return el;
}
