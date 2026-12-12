'use strict';
// WHAT'S NEW: every time the game changes, add an entry to the TOP of this list (highest id first).
// Optional `cards: [card ids]` shows those cards in a row; `lineup: true` shows the current promo team on the field like a lineup.
// The popup stays up for at least UPD_HOLD ms before it can be closed, so everyone actually reads it.
// Players see the new ones once, the next time they open the game, and can scroll back through
// them from the Me tab. Keep it SHORT: a 2-4 word title and 1-3 lines of under 10 words each.
const UPDATES = [
  { id: 24, date: '2026-12-11', icon: 'snow', title: 'Frostbite Pass is now 100 tiers', items: [
    'The Pass grew from 25 to 100 tiers. Each tier takes a bit more XP, so there is more to chase all month.',
    'Smaller rewards each tier, with the big ones on milestones: Frostbite cards at 25, 50 and 75 (free), and 30, 55, 80 and 100 (Premium).',
    'Everything you already claimed is yours to keep.',
  ] },
  { id: 23, date: '2026-12-11', icon: 'star', title: 'Level up your players', items: [
    'New in Club: Level up players. Each level is +1 rating in My Club, max 3 levels.',
    'Every duplicate you pack is a free level. Extra levels cost 75,000 coins each.',
    'Packed a player 3 times? He is already level 2, so you can buy 1 more.',
  ] },
  { id: 22, date: '2026-12-10', icon: 'snow', title: 'The Frostbite Team', lineup: true, items: [
    'One player for every spot: the players on fire this season, now the best cards in CLUTCH (98 to 102).',
    'Brand-new cards: each starts at its own rating and gets +1 per extra copy, up to +3 (a maxed Purdy is 105).',
    'Frostbite packs always have one. 4 are Premium Pass only, 3 are on the free Pass.',
  ] },
  { id: 20, date: '2026-12-10', icon: 'snow', title: 'FROSTBITE is here', items: [
    'Frostbite cards: winter versions of the players in the best form of the season, rated 98 to 102.',
    'Frostbite packs always have one. In every other pack they are very rare (doubled during the Christmas Cup).',
    'They are brand-new cards: they start at their own rating and go up to +3 from copies of the same Frostbite card.',
    'New Frostbite Pass: 25 tiers, free rewards for everyone, plus Premium.',
    '4 Pass-only Frostbite cards (100–101) and the Frozen Field.',
  ] },
  { id: 19, date: '2026-12-09', icon: 'shield', title: 'Saving & friends fixed', items: [
    'Signed in on two phones? Your latest progress now loads on both.',
    'A phone with an old save can no longer write over newer progress.',
    'Play with friends runs on our own server: faster, and works on school Wi-Fi.',
    'Friends need the latest version to join your room.',
  ] },
  { id: 18, date: '2026-12-07', icon: 'gift', title: 'Christmas prizes', items: [
    'Top 3: the new Candy Cane Field.',
    'Top 5: the new Christmas Eve Field.',
    '4 new Christmas trophies to earn.',
    'Rivals: promotion bonus once a month per division.',
  ] },
  { id: 17, date: '2026-12-07', icon: 'gift', title: 'Bigger Christmas Cup', items: [
    '15 scored seasons a day (was 5).',
    '1st: 10 Icon packs + 50,000 coins.',
    'Top 5 all win prizes now!',
  ] },
  { id: 16, date: '2026-12-01', icon: 'trophy', title: 'Rivals pays more', items: [
    'Every Rivals win pays coins now.',
    'Tougher teams, bigger promotion bonuses.',
    'New Clutch Calls: Flea flicker, QB keeper and more.',
  ] },
  { id: 15, date: '2026-12-01', icon: 'gift', title: 'The Christmas Cup', items: [
    'Score points every Season. Ring = 100.',
    '1st place wins 5 Icon packs!',
    'Ends Christmas morning.',
  ] },
  { id: 14, date: '2026-11-28', icon: 'flame', title: 'Daily streak', items: [
    'Play every day for bigger rewards.',
    'Day 7: a free Pro pack.',
    'Day 30: a free Icon pack!',
  ] },
  { id: 13, date: '2026-11-24', icon: 'globe', title: 'New home: clutchgame.app', items: [
    'CLUTCH now lives at clutchgame.app.',
    'Your progress moved with you automatically.',
    'Add the new address to your home screen.',
  ] },
  { id: 12, date: '2026-11-20', icon: 'trophy', title: 'Tournaments', items: [
    'Play with friends: pick a Season or a Tournament.',
    'Tournament: up to 8 friends draft at the same time.',
    'Then a bracket of live games. Best draft gets the top seed.',
  ] },
  { id: 9, date: '2026-11-16', icon: 'refresh', title: 'The Great Reset', items: [
    'Everyone starts fresh at midnight.',
    'Better team now = better starting packs.',
    'You keep 5% of what you own as coins.',
  ] },
  { id: 7, date: '2026-11-13', icon: 'users', title: 'Transfer Market', items: [
    'Buy and sell cards with real players.',
    'Pick any price. List for 1, 2 or 5 hours.',
    'Needs a free account.',
  ] },
  { id: 6, date: '2026-11-13', icon: 'refresh', title: 'Fairer spins', items: [
    'Every team has the same chance to come up.',
  ] },
  { id: 5, date: '2026-11-11', icon: 'user', title: 'Accounts', items: [
    'Make a free account to save your progress.',
    'Play on any phone.',
  ] },
  { id: 4, date: '2026-11-09', icon: 'dice', title: 'Trade-In', items: [
    'Swap 5 cards for a mystery pack.',
    'Win big, stay even, or drop a pack.',
  ] },
  { id: 3, date: '2026-11-09', icon: 'star', title: 'New ratings', items: [
    'Ratings updated from this season.',
    'Traded players are on their new teams.',
  ] },
  { id: 2, date: '2026-11-05', icon: 'shield', title: 'Rivals changes', items: [
    'Divisions now last the whole month.',
    'Rewards still come every week.',
  ] },
  { id: 1, date: '2026-11-04', icon: 'sparkle', title: 'Connections', items: [
    'New daily puzzle: find 4 groups of players.',
    'Sell spare cards in My Club.',
  ] },
];
const latestUpdate = () => (UPDATES[0] ? UPDATES[0].id : 0);
const fmtUpdDate = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).toLocaleString('en-US', { month: 'short', day: 'numeric' }); };
const updCard = (u, fresh) => `<div class="upd ${fresh ? 'fresh' : ''}"><div class="upd-head"><div class="mc-ic ${fresh ? 'blue' : 'violet'}">${ico(u.icon || 'sparkle', 18)}</div><div class="grow"><b>${esc(u.title)}</b><small>${fmtUpdDate(u.date)}</small></div>${fresh ? '<span class="upd-new">NEW</span>' : ''}</div>
  <ul>${u.items.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>${u.lineup && typeof frostField === 'function' ? frostField() : ''}${u.cards && u.cards.length ? `<div class="upd-cards">${u.cards.map((id) => `<div>${pcard(id, { cls: 'mini' })}</div>`).join('')}</div>` : ''}</div>`;
const UPD_HOLD = 4000;

// on open: show what changed since this player last looked (brand-new players skip the history)
function checkUpdates() {
  const d = Store.data, last = d.seenUpdate || 0, top = latestUpdate();
  if (!last && !d.toured && !(d.stats && d.stats.played)) { d.seenUpdate = top; Store.save(); return; }
  if (last >= top) return;
  const fresh = UPDATES.filter((u) => u.id > last).slice(0, 2);
  setTimeout(() => {
    if (document.querySelector('.coach') || document.querySelector('.modal-bg')) { setTimeout(checkUpdates, 4000); return; }
    d.seenUpdate = top; Store.save();
    modal(`<div class="center"><div class="intro-ic" style="margin:0 auto 8px;background:linear-gradient(135deg,#5b8cff,#2f5ef0)">${ico('sparkle', 26)}</div><h2 class="d" style="margin:0 0 10px">What's new</h2></div>
      <div class="upd-list">${fresh.map((u) => updCard(u, true)).join('')}</div>
      <button class="btn primary big" id="updOk" disabled style="width:100%;margin-top:12px">Got it (${UPD_HOLD / 1000})</button>`, (bg) => {
      // no closing for the first UPD_HOLD ms: tapping outside does nothing, the button counts down
      const ok = $('#updOk', bg), t0 = Date.now();
      bg.addEventListener('click', (e) => { if (Date.now() - t0 < UPD_HOLD) e.stopImmediatePropagation(); }, true);
      const tick = setInterval(() => {
        const left = Math.ceil((UPD_HOLD - (Date.now() - t0)) / 1000);
        if (!document.body.contains(bg)) return clearInterval(tick);
        if (left > 0) { ok.textContent = `Got it (${left})`; return; }
        clearInterval(tick); ok.disabled = false; ok.textContent = 'Got it'; ok.setAttribute('data-close', '');
      }, 200);
    }, 'sheet');
    Sfx.select();
  }, 1600);
}
// the full history (Me tab)
function UpdatesScreen() {
  App.g = null;
  const el = go(`<div class="topbar"><button class="icon-btn" id="back">${ico('back', 20)}</button><h2 class="d grow">What's new</h2></div>
    <div class="upd-list">${UPDATES.map((u) => updCard(u, false)).join('')}</div>`);
  $('#back', el).addEventListener('click', () => goTab('me'));
  return el;
}
