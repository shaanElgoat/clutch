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
//   · retired (an earlier Frostbite card: owners keep it, but it is not in the team and never drops again)
// THE FROSTBITE TEAM = ONE player for each lineup spot (TE.LINEUP: QB RB WR WR TE OL DL LB CB S K HC), the players in the
// best form of the 2026 season. The new best cards in the game: 98 to 102. FROST_XI lays them out like a lineup.
// IDS NEVER MOVE: a slot keeps its id forever; new cards go on the END.
const FROST_CARDS = [
  { base: 3569, r: 102, pool: 'pack' },                                                         // 0  QB Purdy (MVP leader)
  { base: 3179, r: 100, pool: 'retired' }, { base: 3161, r: 99, pool: 'retired' },              // 1-2
  { base: 3251, r: 101, pool: 'pack' },                                                         // 3  RB Gibbs (rushing leader)
  { base: 3128, r: 99, pool: 'retired' },                                                       // 4
  { base: 3591, r: 101, pool: 'pack' },                                                         // 5  WR Smith-Njigba (receiving leader)
  { base: 3216, r: 100, pool: 'retired' }, { base: 3397, r: 99, pool: 'retired' }, { base: 3081, r: 99, pool: 'retired' }, { base: 3363, r: 99, pool: 'retired' }, // 6-9
  { base: 3256, r: 99, pool: 'pack' },                                                          // 10 OL Sewell
  { base: 3295, r: 101, pool: 'retired' }, { base: 3277, r: 100, pool: 'retired' }, { base: 3349, r: 99, pool: 'retired' }, { base: 3581, r: 99, pool: 'retired' }, // 11-14
  { base: 3246, r: 99, pool: 'pack' },                                                          // 15 CB Surtain
  { base: 3283, r: 99, pool: 'retired' }, { base: 3558, r: 99, pool: 'retired' },               // 16-17
  { base: 3231, r: 98, pool: 'free' }, { base: 3081, r: 99, pool: 'free' }, { base: 3581, r: 99, pool: 'free' },  // 18-20 Pass free: K Aubrey, TE McBride, LB Warner
  { base: 3124, r: 100, pool: 'pass' }, { base: 3587, r: 100, pool: 'pass' }, { base: 3295, r: 101, pool: 'pass' }, // 21-23 Pass premium: S Hamilton, HC Shanahan, DL W. Anderson Jr.
  { base: 3182, r: 101, pool: 'pass' },                                                         // 24 Pass premium finale: WR Chase
  { base: 3231, r: 98, pool: 'retired' },                                                       // 25
];
// slot index (in FROST_CARDS) for each lineup spot, in TE.LINEUP order
const FROST_XI_SLOTS = [0, 3, 5, 24, 19, 10, 23, 20, 15, 21, 18, 22];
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
const frostIds = (pool) => FROST_CARDS.filter((c) => c.id !== undefined && (pool ? c.pool === pool : c.pool !== 'retired')).map((c) => c.id);
const frostXI = () => FROST_XI_SLOTS.map((k) => FROST_CARDS[k].id);
const frostField = (opts) => `<div class="turf ft-turf">${FIELD_LINES}${fieldSlots(frostXI(), opts || {})}</div>`;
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
const SEASON = { id: 's1', name: 'Frostbite Pass', start: FROST.start, end: FROST.end, tiers: 100 };
// 100 tiers (was 25 at launch, 200 XP each). Each tier is now 250 XP, so the whole pass is 25,000 XP.
const TIER_XP = 250;
// reward: {c: coins} | {p: [pack ids]} | {card: pid} | {field: theme prize flag, label}
const fc = (i) => frostIds('free')[i], pc = (i) => frostIds('pass')[i];
// smaller rewards per tier; the big ones sit on milestones
const PASS_FREE = Array.from({ length: 100 }, (_, i) => {
  const t = i + 1;
  const M = { 25: { card: fc(0) }, 50: { card: fc(1) }, 75: { card: fc(2) }, 60: { p: ['frost'] }, 90: { p: ['icon'] }, 100: { p: ['frost'] } };
  if (M[t]) return M[t];
  if (t % 10 === 0) return { p: ['leg'] };
  if (t % 5 === 0) return { p: ['pro'] };
  if (t % 3 === 0) return { p: ['std'] };
  return { c: 500 + Math.floor(t / 20) * 250 };
});
const PASS_PREM = Array.from({ length: 100 }, (_, i) => {
  const t = i + 1;
  const M = { 30: { card: pc(0) }, 55: { card: pc(1) }, 80: { card: pc(2) }, 100: { card: pc(3), field: 'frozenField', label: 'Frozen Field' },
    20: { p: ['icon'] }, 45: { p: ['icon'] }, 70: { p: ['icon'] }, 95: { p: ['icon'] }, 35: { p: ['frost'] }, 65: { p: ['frost'] }, 90: { p: ['frost'] } };
  if (M[t]) return M[t];
  if (t % 10 === 0) return { p: ['leg'] };
  if (t % 4 === 0) return { p: ['pro'] };
  return { c: 800 + Math.floor(t / 25) * 400 };
});
const passTot = (track) => track.reduce((a, rw) => { a.c += rw.c || 0; (rw.p || []).forEach((k) => { a[k] = (a[k] || 0) + 1; }); if (rw.card !== undefined) a.cards++; return a; }, { c: 0, cards: 0 });
const PREM_TOT = passTot(PASS_PREM);
const PASS_PITCH = `${PREM_TOT.icon} Icon packs, ${PREM_TOT.frost} Frostbite packs, ${PREM_TOT.cards} exclusive 100–101 Frostbite cards, ${Math.round(PREM_TOT.c / 1000)}K coins, the Frozen Field + no ads.`;
// players who claimed rewards in the 25-tier version keep them. Their claimed tier numbers stay claimed, and an
// exclusive card they already got from the old pass is swapped for coins so nobody gets it twice.
const OLD_CARD_TIERS = { f: { 4: 0, 9: 1, 14: 2 }, p: { 7: 0, 13: 1, 17: 2, 24: 3 } };

const Pass = {
  live: () => Date.now() >= SEASON.start && Date.now() < SEASON.end,
  data() {
    const d = Store.data;
    if (!d.bp || d.bp.s !== SEASON.id) d.bp = { s: SEASON.id, pts: 0, cf: [], cp: [], v: 2, got: [] };
    if (d.bp.v !== 2) { // from the 25-tier pass: remember which exclusive cards were already given
      d.bp.got = [];
      Object.entries(OLD_CARD_TIERS.f).forEach(([i, k]) => { if (d.bp.cf.includes(+i)) d.bp.got.push(fc(k)); });
      Object.entries(OLD_CARD_TIERS.p).forEach(([i, k]) => { if (d.bp.cp.includes(+i)) d.bp.got.push(pc(k)); });
      d.bp.v = 2;
    }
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
    if (rw.card !== undefined) {
      const b = Pass.data();
      if (b.got.includes(rw.card)) { d.coins += 10000; out.push('+10,000 coins (you already got Frostbite ' + TE.PLAYERS[rw.card].name + ')'); }
      else { b.got.push(rw.card); d.coll[rw.card] = (d.coll[rw.card] || 0) + 1; out.push('Frostbite ' + TE.PLAYERS[rw.card].name); }
    }
    if (rw.field && !d[rw.field]) { d[rw.field] = true; out.push(rw.label); }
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
  const coll = Store.data.coll || {}, ids = frostXI();
  const have = ids.filter((id) => coll[id]).length;
  const where = { pack: 'Frostbite packs', free: 'Free Pass', pass: 'Premium Pass' };
  const el = go(`
    <div class="topbar"><button class="icon-btn" id="back">${ico('back', 20)}</button><h1 class="d" style="margin:0">Frostbite Team</h1></div>
    <div class="bp-hero ft-hero"><div class="bp-flakes"></div><small>WINTER 2026 · IN-FORM PLAYERS</small><b>${have} <span>/ ${ids.length} collected</span></b>
      <p>One player for every spot: the players on fire this season, frozen into the best cards in CLUTCH (98 to 102).</p></div>
    ${frostField()}
    <div class="group-title">Where to get them</div>
    <div class="group">${ids.map((id) => { const p = TE.PLAYERS[id]; return `<div class="ft-row ${coll[id] ? 'own' : ''}"><span class="sr-ovr legend">${p.r}</span><div class="grow"><b>${esc(p.name)}</b><small>${p.pos} · ${coll[id] ? 'Collected' : where[p.pool]}</small></div>${coll[id] ? ico('check', 16) : ''}</div>`; }).join('')}</div>`);
  $('#back', el).addEventListener('click', () => goTab('play'));
  return el;
}
