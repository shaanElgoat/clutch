'use strict';
// THE CHRISTMAS CUP (Dec 1 - Christmas morning 2026). Every finished Season scores points (a Super Bowl is 100),
// up to 15 scored seasons a day. Account required. A live leaderboard; prizes for the top 5 are paid automatically
// once the event ends (the board is frozen by the database rules). Every scored season's seed, lineup and calls are
// stored too, so the top runs can be replayed and checked before Christmas.
const XMAS = {
  id: 'xmas26',
  name: 'Christmas Cup',
  start: 1796101200000,          // Dec 1 2026, 12:00am Eastern
  end: 1798174800000,            // Dec 25 2026, 12:00am Eastern (Christmas morning)
  perDay: 15,
  url: 'https://clutch-98557-default-rtdb.firebaseio.com/event/xmas26',
  banUrl: 'https://clutch-98557-default-rtdb.firebaseio.com/config/xmas26ban.json',
  prizes: [
    { place: '1st', text: '10 Icon packs + 50,000 coins + all 3 Christmas Fields', packs: Array(10).fill('icon'), coins: 50000, fields: ['xmasField', 'xmasCandy', 'xmasEve'], ach: ['xm_win', 'xm_pod', 'xm_top5'] },
    { place: '2nd', text: '6 Icon packs + 25,000 coins + Candy Cane Field', packs: Array(6).fill('icon'), coins: 25000, fields: ['xmasCandy', 'xmasEve'], ach: ['xm_pod', 'xm_top5'] },
    { place: '3rd', text: '4 Icon packs + 15,000 coins + Candy Cane Field', packs: Array(4).fill('icon'), coins: 15000, fields: ['xmasCandy', 'xmasEve'], ach: ['xm_pod', 'xm_top5'] },
    { place: '4th', text: '2 Icon packs + 5,000 coins + Christmas Eve Field', packs: ['icon', 'icon'], coins: 5000, fields: ['xmasEve'], ach: ['xm_top5'] },
    { place: '5th', text: '1 Icon pack + 3 Legend packs + Christmas Eve Field', packs: ['icon', 'leg', 'leg', 'leg'], fields: ['xmasEve'], ach: ['xm_top5'] },
  ],
  gift: { min: 300, packs: ['pro'], text: 'Everyone with 300+ points gets a Pro pack' },
};
const XMAS_STAGE = { 5: 100, 4: 60, 3: 40, 2: 25, 1: 15 };

// points for one finished season
function xmasPoints(r) {
  const parts = [];
  if (XMAS_STAGE[r.stage]) parts.push([r.stage === 5 ? 'Won the Super Bowl' : ['', 'Lost in the Wild Card', 'Lost in the Divisional round', 'Lost the Conference title', 'Lost the Super Bowl'][r.stage], XMAS_STAGE[r.stage]]);
  else parts.push([`Missed the playoffs (${Math.min(10, r.w)} wins)`, Math.min(10, r.w)]);
  if (r.perfectReg) parts.push(['17-0 regular season', 25]);
  const cw = (r.clutch || []).filter((c) => c.win).length;
  if (cw) parts.push([`${cw} Clutch Call${cw === 1 ? '' : 's'} won`, cw * 5]);
  return { parts, total: parts.reduce((a, p) => a + p[1], 0) };
}

const XEvent = {
  board: null, boardAt: 0, pending: null,
  live: () => Date.now() >= XMAS.start && Date.now() < XMAS.end,
  before: () => Date.now() < XMAS.start,
  over: () => Date.now() >= XMAS.end,
  showing: () => Date.now() < XMAS.end + 14 * 864e5,     // the banner stays up two weeks after for results
  me() { return Store.data.xmas || (Store.data.xmas = { pts: 0, s: 0, best: 0, rings: 0, days: {}, scored: [] }); },
  today() { return XEvent.me().days[todayKey()] || 0; },
  left(ms) {
    const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
  },
  async fetchBoard(force) {
    if (!force && XEvent.board && Date.now() - XEvent.boardAt < 20000) return XEvent.board;
    const [b, ban] = await Promise.all([
      fetch(`${XMAS.url}/scores.json?orderBy=%22pts%22&limitToLast=200`).then((r) => { if (r.status === 401 || r.status === 403 || r.status === 400) { XEvent.closed = true; return null; } XEvent.closed = false; return r.ok ? r.json() : null; }),
      fetch(XMAS.banUrl).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);
    const rows = Object.entries(b || {}).filter(([uid]) => !(ban && ban[uid])).map(([uid, v]) => ({ uid, ...v }))
      .sort((a, c) => (c.pts - a.pts) || ((a.t || 0) - (c.t || 0)));
    XEvent.board = rows; XEvent.boardAt = Date.now();
    return rows;
  },
  rankOf(uid) { const i = (XEvent.board || []).findIndex((x) => x.uid === uid); return i < 0 ? null : i + 1; },
  // add one season to the account's total (the database checks the timing, the window and the size of the jump)
  async submit(r, run, counted) {
    const u = Account.user; if (!u) throw new Error('signin');
    const t = await Account.token(); if (!t) throw new Error('signin');
    const p = r.p !== undefined ? r.p : xmasPoints(r).total;
    const cur = await fetch(`${XMAS.url}/scores/${u.uid}.json`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    const prev = cur || { pts: 0, s: 0, best: 0, rings: 0 };
    const next = { n: (myName() === 'You' ? 'GM' : myName()).slice(0, 16), pts: prev.pts + p, s: prev.s + 1, best: Math.max(prev.best || 0, p), rings: (prev.rings || 0) + (r.champion ? 1 : 0), t: { '.sv': 'timestamp' } };
    const res = await fetch(`${XMAS.url}/scores/${u.uid}.json?auth=${t}`, { method: 'PUT', body: JSON.stringify(next) });
    if (!res.ok) { const e = new Error(res.status === 401 || res.status === 403 ? 'denied' : 'net'); throw e; }
    fetch(`${XMAS.url}/runs/${u.uid}.json?auth=${t}`, { method: 'POST', body: JSON.stringify(Object.assign({ pts: p, st: r.stage, t: { '.sv': 'timestamp' } }, run)) }).catch(() => {});
    const me = XEvent.me();
    Object.assign(me, { pts: next.pts, s: next.s, best: next.best, rings: next.rings });
    if (!counted) XEvent.count(run.seed);
    Store.save();
    Track.ev('xmas_score', p);
    XEvent.board = null;
    return { p, total: next.pts };
  },
  count(seed) {
    const me = XEvent.me();
    me.days[todayKey()] = (me.days[todayKey()] || 0) + 1;
    me.scored.push(seed); if (me.scored.length > 200) me.scored.shift();
  },
  // a season that couldn't reach the leaderboard is kept and sent later, so nobody loses points
  queue(r, run) {
    const me = XEvent.me(); me.queue = me.queue || [];
    if (me.queue.some((q) => q.run.seed === run.seed)) return;
    me.queue.push({ p: xmasPoints(r).total, champion: !!r.champion, stage: r.stage, run });
    XEvent.count(run.seed);
    Store.save();
    Track.ev('xmas_queued', 1);
  },
  flushing: false,
  async flush(tries) {
    const me = XEvent.me();
    if (XEvent.flushing || !me.queue || !me.queue.length || !Account.user || !XEvent.live()) return;
    XEvent.flushing = true;
    try {
      while (me.queue.length) {
        const q = me.queue[0];
        try { await XEvent.submit(q, q.run, true); } catch (e) { break; }
        me.queue.shift(); Store.save();
        if (me.queue.length) await new Promise((res) => setTimeout(res, 47000));   // the database wants 45s between updates
      }
    } finally { XEvent.flushing = false; }
    // still waiting (the leaderboard isn't open yet): try again in a couple of minutes while the app is open
    if (me.queue.length && (tries || 0) < 30) setTimeout(() => XEvent.flush((tries || 0) + 1), 120000);
  },
  // the card on the season results screen
  afterSeason(box, r, seed, xi, choices) {
    if (!box || !XEvent.live()) return;
    const pts = xmasPoints(r), me = XEvent.me();
    const draw = (body, cls) => { box.innerHTML = `<div class="xm-res ${cls || ''}"><div class="xm-res-h">${ico('gift', 18)} ${XMAS.name}</div>${body}</div>`; };
    const lines = pts.parts.map(([k, v]) => `<div class="xm-row"><span>${esc(k)}</span><b>+${v}</b></div>`).join('');
    if (me.scored.includes(seed)) { draw(`<p class="mute">This season already counted.</p>`); return; }
    if (XEvent.today() >= XMAS.perDay) { draw(`<div class="xm-big">+${pts.total}</div>${lines}<p class="xm-note">You've used today's ${XMAS.perDay} scored seasons. <b>Come back tomorrow</b> for ${XMAS.perDay} more!</p>`, 'dim'); return; }
    const run = { seed, xi, c: choices };
    const go2 = async () => {
      draw(`<div class="xm-big">+${pts.total}</div>${lines}<p class="xm-note">Adding to the leaderboard…</p>`);
      try {
        const res = await XEvent.submit(r, run);
        await XEvent.fetchBoard(true).catch(() => {});
        const rank = XEvent.rankOf(Account.user.uid);
        draw(`<div class="xm-big">+${res.p}</div>${lines}<div class="xm-row tot"><span>Your total</span><b>${res.total} pts${rank ? ` · #${rank}` : ''}</b></div>
          <p class="xm-note">${XMAS.perDay - XEvent.today()} scored season${XMAS.perDay - XEvent.today() === 1 ? '' : 's'} left today.</p><button class="btn hot" data-act="xmas" style="width:100%;margin-top:8px">${ico('trophy', 16)} See the leaderboard</button>`, 'ok');
        if (r.champion) { confetti(1500); }
      } catch (e) {
        if (e.message === 'signin') { draw(`<div class="xm-big">+${pts.total}</div>${lines}<p class="xm-note">Sign in again to score this season.</p>`, 'dim'); return; }
        // saved on this phone, sent automatically as soon as the leaderboard takes it
        XEvent.queue(r, run);
        draw(`<div class="xm-big">+${pts.total}</div>${lines}<p class="xm-note"><b>Points saved!</b> They'll be added to the leaderboard automatically in a moment.</p>`, 'ok');
        setTimeout(() => XEvent.flush(), 50000);
      }
    };
    if (!Account.user) {
      draw(`<div class="xm-big">+${pts.total}</div>${lines}<p class="xm-note"><b>Sign in to score these points.</b> The Christmas Cup needs a free account.</p><button class="btn hot" id="xmSign" style="width:100%">Sign in & score</button>`, 'dim');
      $('#xmSign', box).addEventListener('click', () => {
        XEvent.pending = { r, run, at: Date.now() };
        requireAccount('Christmas Cup', () => { const pd = XEvent.pending; XEvent.pending = null; if (pd && Date.now() - pd.at < 15 * 60e3) XEvent.lateSubmit(pd); else EventScreen(); }, 'The Christmas Cup has a live leaderboard and real prizes, so you need a free account to play.');
      });
      return;
    }
    go2();
  },
  async lateSubmit(pd) {
    EventScreen();
    try { const res = await XEvent.submit(pd.r, pd.run); toast(`+${res.p} Christmas Cup points!`); EventScreen(); } catch (_) { XEvent.queue(pd.r, pd.run); toast('Points saved! They will be added automatically.'); setTimeout(() => XEvent.flush(), 50000); }
  },
  // after the event: pay the top 5 (and the 300+ gift), once per account
  async checkPrize() {
    const me = XEvent.me();
    if (!XEvent.over() || me.claimed || !Account.user) return;
    let rows;
    try { rows = await XEvent.fetchBoard(true); } catch (_) { return; }
    const uid = Account.user.uid, rank = XEvent.rankOf(uid), mine = rows.find((x) => x.uid === uid);
    const packs = [], lines = [];
    const pz = rank && XMAS.prizes[rank - 1];
    let fields = false;
    if (pz) { packs.push(...pz.packs); lines.push(`${pz.place} place: ${pz.text}`); (pz.fields || []).forEach((f) => { Store.data[f] = true; fields = true; }); if (pz.coins) Store.data.coins += pz.coins; }
    if (mine && mine.pts >= XMAS.gift.min) { packs.push(...XMAS.gift.packs); lines.push('300+ points: a Christmas Pro pack'); }
    const achs = (pz && pz.ach ? pz.ach.slice() : []).concat(mine && mine.pts >= XMAS.gift.min ? ['xm_spirit'] : []);
    me.claimed = true;
    if (!packs.length) { Store.save(); return; }
    packs.forEach((p) => Obj.data().packs.push(p));
    Store.save();
    achs.forEach((a, i) => setTimeout(() => unlock(a), 4500 + i * 2600));
    Track.ev('xmas_prize', rank || 0);
    const show = () => {
      if (document.querySelector('.modal-bg')) { setTimeout(show, 3000); return; }
      confetti(2500); Sfx.trophy();
      modal(`<div class="center"><div class="xm-pop-ic">${ico('trophy', 34)}</div><h2 class="d" style="margin:6px 0 4px">${pz ? `You finished ${pz.place}!` : 'Merry Christmas!'}</h2>
        <p class="mute" style="font-weight:700;margin:0 0 10px">${XMAS.name} final: ${mine ? mine.pts : 0} points</p></div>
        ${lines.map((l) => `<div class="xm-row"><span>${esc(l)}</span><b>${ico('gift', 16)}</b></div>`).join('')}
        <p class="mute center" style="font-weight:700;font-size:13px">Your packs are in Club → Packs.${fields ? ' Your new Christmas field' + ((pz.fields || []).length > 1 ? 's are' : ' is') + ' unlocked in the Me tab!' : ''}</p>
        <button class="btn hot big" data-close style="width:100%;margin-top:10px">Open my presents</button>`, null, 'sheet');
    };
    show();
  },
  // the first time someone opens the game during the event: a big announcement
  onOpen() {
    if (XEvent.over()) { setTimeout(() => XEvent.checkPrize(), 3000); return; }
    setTimeout(() => XEvent.flush(), 6000);
    if (!XEvent.live() || Store.data.xmasSeen || !Store.data.toured) return;
    const tryShow = (n) => {
      if (document.querySelector('.coach') || document.querySelector('.modal-bg') || App.g) { if (n < 10) setTimeout(() => tryShow(n + 1), 3000); return; }
      Store.data.xmasSeen = true; Store.save();
      modal(`<div class="xm-pop"><div class="xm-snow"></div><div class="xm-pop-ic">${ico('gift', 34)}</div>
          <h2 class="d">The ${XMAS.name} is here!</h2>
          <p>Play Seasons, rack up points, climb the leaderboard. A Super Bowl is <b>100 points</b>.</p>
          <div class="xm-prizes">${XMAS.prizes.map((p, i) => `<div class="xm-prize p${i + 1}"><b>${p.place}</b><span>${esc(p.text)}</span></div>`).join('')}</div>
          <p class="mute" style="font-weight:700;font-size:13px">Ends Christmas morning · ${XEvent.left(XMAS.end - Date.now())} left</p></div>
        <button class="btn hot big" id="xmGo" style="width:100%">${ico('trophy', 18)} Join the Cup</button><button class="btn small" data-close style="margin:8px auto 0;display:block">Later</button>`, (bg) => {
        $('#xmGo', bg).addEventListener('click', () => { bg.remove(); EventScreen(); });
      }, 'sheet');
    };
    setTimeout(() => tryShow(0), 4500);
  },
};

// the big festive card at the top of Home
function xmasBanner() {
  if (!XEvent.showing()) return '';
  const me = XEvent.me(), now = Date.now();
  const sub = XEvent.before() ? `Starts in <b>${XEvent.left(XMAS.start - now)}</b> · 1st wins 10 Icon packs`
    : XEvent.live() ? `${me.pts ? `<b>${me.pts} pts</b> · ` : ''}${XEvent.left(XMAS.end - now)} left · 1st wins 10 Icon packs` : 'Final standings are in!';
  return `<button class="xm-banner" data-act="xmas"><div class="xm-snow"></div><div class="xm-lights"></div>
    <div class="xm-b-ic">${ico('gift', 30)}</div><div class="grow"><small>${XEvent.live() ? 'LIVE EVENT' : XEvent.before() ? 'COMING TOMORROW' : 'EVENT OVER'}</small><b>${XMAS.name}</b><span>${sub}</span></div>${ico('chevron', 20)}</button>`;
}

// the event screen: countdown, your score, prizes, scoring, leaderboard
async function EventScreen() {
  App.g = null;
  const me = XEvent.me(), live = XEvent.live(), now = Date.now();
  const el = go(`
    <div class="topbar"><button class="icon-btn" data-act="home">${ico('back', 20)}</button><h2 class="d grow">${XMAS.name}</h2></div>
    <div class="xm-hero"><div class="xm-snow"></div><div class="xm-lights"></div>
      <small>${live ? 'LIVE NOW' : XEvent.before() ? 'STARTS DEC 1' : 'FINAL STANDINGS'}</small>
      <h1>${XMAS.name}</h1>
      <div class="xm-count" id="xmCount">${live ? XEvent.left(XMAS.end - now) + ' left' : XEvent.before() ? 'starts in ' + XEvent.left(XMAS.start - now) : 'Merry Christmas!'}</div>
      <div class="xm-stats"><div><b>${me.pts}</b><small>your points</small></div><div><b id="xmRank">–</b><small>your rank</small></div><div><b>${XEvent.today()}/${XMAS.perDay}</b><small>today</small></div></div>
      ${live ? `<button class="btn hot big" id="xmPlay" style="width:100%;margin-top:12px">${ico('play', 18)} Play a Cup season</button>` : ''}
    </div>
    <div class="section-title">Prizes</div>
    <div class="xm-prizes">${XMAS.prizes.map((p, i) => `<div class="xm-prize p${i + 1}"><b>${p.place}</b><span>${esc(p.text)}</span></div>`).join('')}</div>
    <p class="xm-gift">${ico('gift', 16)} ${esc(XMAS.gift.text)}</p>
    <div class="section-title">Leaderboard</div>
    <div id="xmBoard" class="xm-board"><p class="mute center" style="font-weight:700">Loading…</p></div>
    <div class="section-title">How points work</div>
    <div class="xm-rules">
      ${[['Win the Super Bowl', 100], ['Lose the Super Bowl', 60], ['Lose the Conference title', 40], ['Lose in the Divisional round', 25], ['Lose in the Wild Card', 15], ['Miss the playoffs', '1 per win (max 10)'], ['Go 17-0', '+25'], ['Win a Clutch Call', '+5 each']].map(([k, v]) => `<div class="xm-row"><span>${k}</span><b>${typeof v === 'number' ? v : v}</b></div>`).join('')}
      <p class="mute" style="font-weight:700;font-size:12.5px;margin:8px 2px 0">Play the normal Season mode. Your first ${XMAS.perDay} finished seasons each day score. You need a free account. The event ends Christmas morning and prizes arrive automatically.</p>
    </div>`);
  XEvent.flush();
  const waiting = (me.queue || []).reduce((a, q) => a + q.p, 0);
  if (waiting) el.querySelector('.xm-stats').insertAdjacentHTML('afterend', `<p class="xm-note" style="margin-top:10px">+${waiting} pts saved and on the way to the leaderboard.</p>`);
  const pb = $('#xmPlay', el);
  if (pb) pb.addEventListener('click', () => requireAccount(XMAS.name, () => (Runs.get('season') ? resumeRun('season') : SeasonSetup('quick')), 'The Christmas Cup has a live leaderboard and real prizes, so you need a free account to play.'));
  // live countdown
  const tick = setInterval(() => {
    if (!el.isConnected) { clearInterval(tick); return; }
    const c = $('#xmCount', el), n = Date.now();
    if (c) c.textContent = XEvent.live() ? XEvent.left(XMAS.end - n) + ' left' : XEvent.before() ? 'starts in ' + XEvent.left(XMAS.start - n) : 'Merry Christmas!';
  }, 1000);
  try {
    const rows = await XEvent.fetchBoard(true);
    if (!el.isConnected) return;
    const uid = Account.user && Account.user.uid, rank = uid ? XEvent.rankOf(uid) : null;
    $('#xmRank', el).textContent = rank ? '#' + rank : '–';
    const top = rows.slice(0, 50);
    const row = (x, i) => `<div class="xm-lb ${x.uid === uid ? 'me' : ''} ${i < 3 ? 'm' + (i + 1) : ''}"><span class="xm-pos">${i < 3 ? ico('trophy', 16) : i + 1}</span><span class="grow"><b>${esc(x.n || 'GM')}</b><small>${x.s} season${x.s === 1 ? '' : 's'}${x.rings ? ` · ${x.rings} ring${x.rings === 1 ? '' : 's'}` : ''}</small></span><b class="xm-pts">${x.pts}</b></div>`;
    $('#xmBoard', el).innerHTML = top.length ? top.map(row).join('') + (rank && rank > 50 ? `<div class="xm-lb me"><span class="xm-pos">${rank}</span><span class="grow"><b>You</b></span><b class="xm-pts">${me.pts}</b></div>` : '')
      : `<p class="mute center" style="font-weight:700">${XEvent.closed ? 'The leaderboard is warming up. Play now: your points are saved and added automatically!' : XEvent.before() ? 'The board opens Dec 1. Be the first on it!' : 'No scores yet. Be the first!'}</p>`;
    if (rows.length) $('#xmBoard', el).insertAdjacentHTML('afterbegin', `<p class="mute" style="font-weight:700;font-size:12.5px;margin:0 2px 8px">${rows.length} GM${rows.length === 1 ? '' : 's'} competing${rank ? ` · you're #${rank}` : ''}</p>`);
  } catch (_) { const b = $('#xmBoard', el); if (b) b.innerHTML = '<p class="mute center" style="font-weight:700">Couldn\'t load the leaderboard. Check your internet.</p>'; }
}
