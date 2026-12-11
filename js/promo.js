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
// THE FROSTBITE TEAM: the players in the best form of the 2026 season (Dec 2026). The new best cards in the game: 98 to 102.
// Slot order matters (ids): slots 18-20 are the free track, 21-24 the premium track; new slots go on the END.
const FROST_CARDS = [
  { base: 3569, r: 102, pool: 'pack' }, { base: 3179, r: 100, pool: 'pack' }, { base: 3161, r: 99, pool: 'pack' },  // QBs Purdy (MVP leader), Burrow, C. Williams
  { base: 3251, r: 101, pool: 'pack' }, { base: 3128, r: 99, pool: 'pack' },                                         // RBs Gibbs (rushing leader), J. Cook
  { base: 3591, r: 101, pool: 'pack' }, { base: 3216, r: 100, pool: 'pack' }, { base: 3397, r: 99, pool: 'pack' },  // WRs Smith-Njigba (yards leader), Lamb, Nacua
  { base: 3081, r: 99, pool: 'pack' }, { base: 3363, r: 99, pool: 'pack' },                                          // TEs McBride, Bowers
  { base: 3256, r: 99, pool: 'pack' },                                                                                // OL Sewell
  { base: 3295, r: 101, pool: 'pack' }, { base: 3277, r: 100, pool: 'pack' }, { base: 3349, r: 99, pool: 'pack' },  // DL W. Anderson Jr. (DPOY favourite), Parsons, C. Jones
  { base: 3581, r: 99, pool: 'pack' },                                                                                // LB Warner
  { base: 3246, r: 99, pool: 'pack' }, { base: 3283, r: 99, pool: 'pack' },                                          // CB Surtain, S McKinney
  { base: 3558, r: 99, pool: 'pack' },                                                                                // DL T.J. Watt
  { base: 3626, r: 98, pool: 'free' }, { base: 3137, r: 98, pool: 'free' }, { base: 3392, r: 98, pool: 'free' },    // Pass free: Cam Ward, Rousseau, Dicker
  { base: 3124, r: 100, pool: 'pass' }, { base: 3127, r: 100, pool: 'pass' }, { base: 3182, r: 101, pool: 'pass' }, // Pass premium: Hamilton, Allen, Chase
  { base: 3341, r: 101, pool: 'pass' },                                                                               // Pass premium finale: Mahomes
  { base: 3231, r: 98, pool: 'pack' },                                                                                // K Aubrey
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
    TE.PLAYERS.push(Object.assign({}, b, { id, r: c.r, era: 'frost', promo: 'frost', base: c.base, pool: c.pool }));
    c.id = id;
  });
})();
const frostIds = (pool) => FROST_CARDS.filter((c) => c.id !== undefined && (!pool || c.pool === pool)).map((c) => c.id);
const frostLive = () => Date.now() >= FROST.start && Date.now() < FROST.end;
// In normal packs Frostbite cards are VERY rare: chance per pack (the Christmas Cup doubles it).
// The Frostbite pack itself always has one (pack.frost in PACKS).
const FROST_ODDS = { std: 0.004, pro: 0.008, leg: 0.015, icon: 0.03, };
const frostEvery = () => typeof XEvent !== 'undefined' && XEvent.live() && frostLive();
const frostChance = (packId) => (FROST_ODDS[packId] || 0) * (frostEvery() ? 2 : 1);
// within a hit, a 98 is 8x as likely as the 102
const FROST_W = { 98: 8, 99: 6, 100: 3, 101: 2, 102: 1 };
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
  { c: 1500 }, { p: ['std'] }, { p: ['pro'] }, { c: 2000 }, { card: fc(0) },
  { p: ['std'] }, { c: 2500 }, { p: ['pro'] }, { c: 3000 }, { card: fc(1) },
  { p: ['pro'] }, { c: 3000 }, { p: ['leg'] }, { c: 4000 }, { card: fc(2) },
  { p: ['pro'] }, { c: 4000 }, { p: ['leg'] }, { c: 5000 }, { p: ['frost'] },
  { c: 5000 }, { p: ['leg'] }, { c: 6000 }, { p: ['icon'] }, { p: ['frost'] },
];
const PASS_PREM = [
  { c: 5000 }, { p: ['pro'] }, { p: ['leg'] }, { c: 5000 }, { p: ['icon'] },
  { p: ['pro', 'pro'] }, { c: 5000 }, { card: pc(0) }, { p: ['leg'] }, { p: ['frost'] },
  { c: 8000 }, { p: ['icon'] }, { p: ['leg'] }, { card: pc(1) }, { c: 8000 },
  { p: ['pro', 'pro'] }, { p: ['icon'] }, { card: pc(2) }, { p: ['frost'] }, { c: 10000 },
  { p: ['leg', 'leg'] }, { p: ['icon'] }, { c: 12000 }, { p: ['frost'] }, { card: pc(3), field: 'frozenField', label: 'Frozen Field' },
];
// premium totals: 4 Icon packs, 3 Frostbite packs, 5 Legend, 4 Pro, 53K coins, 4 exclusive 100-101 cards, the Frozen Field
const PASS_PITCH = '4 Icon packs, 3 Frostbite packs, 4 exclusive 100–101 Frostbite cards, 53K coins, the Frozen Field + no ads.';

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
      ${own ? '<div class="bp-owned">PREMIUM UNLOCKED</div>' : `<button class="btn primary big bp-buy" id="buy">Unlock Premium · $2.99</button><p class="bp-fine">One-time for this season. ${PASS_PITCH}</p>`}
      <button class="bp-team" data-act="frostteam">${ico('snow', 16)} See the Frostbite Team</button>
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

// ======================= THE FROSTBITE TEAM =======================
const FROST_POS = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'];
function FrostTeamScreen() {
  App.g = null;
  const coll = Store.data.coll || {}, ids = frostIds();
  const have = ids.filter((id) => coll[id]).length;
  const where = { pack: 'Packs', free: 'Free Pass', pass: 'Premium Pass' };
  const el = go(`
    <div class="topbar"><button class="icon-btn" id="back">${ico('back', 20)}</button><h1 class="d" style="margin:0">Frostbite Team</h1></div>
    <div class="bp-hero ft-hero"><div class="bp-flakes"></div><small>WINTER 2026 · IN-FORM PLAYERS</small><b>${have} <span>/ ${ids.length} collected</span></b>
      <p>The players on fire this season, frozen into the best cards in CLUTCH: rated 98 to 102. Frostbite packs always have one. Every other pack has a tiny chance.</p></div>
    ${FROST_POS.map((pos) => { const g = ids.filter((id) => TE.PLAYERS[id].pos === pos).sort((a, b) => TE.PLAYERS[b].r - TE.PLAYERS[a].r); return g.length ? `<div class="group-title">${pos}</div><div class="ft-grid">${g.map((id) => `<div class="ft-cell ${coll[id] ? 'own' : 'miss'}">${pcard(id, { cls: 'mini' })}<small>${coll[id] ? 'Collected' : where[TE.PLAYERS[id].pool]}</small></div>`).join('')}</div>` : ''; }).join('')}`);
  $('#back', el).addEventListener('click', () => goTab('play'));
  return el;
}
