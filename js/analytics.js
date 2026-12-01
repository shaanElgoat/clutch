'use strict';
// ANALYTICS (owner only). Every device sends what it does to the Firebase database: when it plays, for how
// long, which buttons and modes it uses, what happens (seasons, rings, packs, codes...), plus a snapshot of
// its progress and any errors. The database rules make all of it write-only, so players can't read it.
// The owner reads it on the hidden dashboard with the database secret, which is only stored on their phone.
const TRACK_URL = 'https://clutch-98557-default-rtdb.firebaseio.com/analytics';
const BUILD = 'v71';
// the events worth a line in the live feed (everything is still counted)
const FEED = { season_end: 1, ring: 1, gdwin: 1, duelw: 1, daily: 1, rivalsw: 1, promo: 1, open_std: 1, open_pro: 1, open_leg: 1, open_icon: 1, code: 1, claim: 1, tour_done: 1, tour_skip: 1, first_open: 1, conn: 1, tradein: 1, great_reset: 1, invite_used: 1, mk_buy: 1, mk_list: 1, signup: 1 };
const safeKey = (s) => String(s).replace(/[.#$/[\]\s]/g, '_').slice(0, 60) || '_';

const Track = {
  p: { secs: 0, acts: {}, evs: {}, feed: [], start: false },
  since: null, timer: null,
  // the current play session: when it started and how many seconds were actually on screen
  sess: null, hiddenAt: 0,
  newSess() { Track.sess = { b: Date.now(), t: 0 }; },
  on: () => !!TRACK_URL && !Store.data.noTrack,
  id() {
    if (!Store.data.aid) { Store.data.aid = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => (b % 36).toString(36)).join(''); Store.data.aFirst = Date.now(); Store.save(); Track.ev('first_open'); }
    return Store.data.aid;
  },
  day: (d) => todayKey(d),
  plat() {
    const u = navigator.userAgent;
    return /iPhone|iPod/.test(u) ? 'iPhone' : /iPad|Macintosh/.test(u) && navigator.maxTouchPoints > 1 ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Win/.test(u) ? 'Windows' : 'Other';
  },
  app: () => !!((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone),
  start() {
    if (!Track.on()) return;
    Track.id();
    Track.p.start = true;
    Track.since = document.visibilityState === 'visible' ? Date.now() : null;
    Track.newSess();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        Track.since = Date.now(); Track.p.start = true;
        // away for more than 3 minutes = a new session; a quick app switch carries on the same one
        if (!Track.sess || Date.now() - Track.hiddenAt > 180000) Track.newSess();
      } else { Track.tick(); Track.hiddenAt = Date.now(); Track.flush(true); }
    });
    window.addEventListener('pagehide', () => { Track.tick(); Track.flush(true); });
    Track.timer = setInterval(() => { Track.tick(); Track.flush(); }, 30000);
    setTimeout(() => Track.flush(), 4000);
  },
  tick() {
    if (!Track.since) return;
    const n = Date.now(), add = Math.round((n - Track.since) / 1000);
    Track.p.secs += add; if (Track.sess) Track.sess.t += add;
    Track.since = document.visibilityState === 'visible' ? n : null;
  },
  tap(act) { if (Track.on()) { const k = safeKey(act); Track.p.acts[k] = (Track.p.acts[k] || 0) + 1; } },
  ev(name, info) {
    if (!Track.on()) return;
    const k = safeKey(name);
    Track.p.evs[k] = (Track.p.evs[k] || 0) + 1;
    if (FEED[name] && Track.p.feed.length < 40) Track.p.feed.push({ e: k, i: info === undefined ? '' : String(info).slice(0, 80), t: Date.now() });
  },
  err(msg) {
    if (!Track.on() || !msg) return;
    const m = String(msg).slice(0, 200);
    Track.p.errs = Track.p.errs || {};
    Track.p.errs[safeKey(TE.hash(m))] = m;
  },
  // one small multi-path PATCH: counters use server-side increments, so many sessions add up correctly
  flush(beacon) {
    if (!Track.on()) return;
    const P = Track.p, aid = Track.id(), d = Store.data, s = d.stats, day = Track.day(), hr = new Date().getHours();
    const inc = (n) => ({ '.sv': { increment: n } });
    const up = {};
    const base = `d/${day}/${aid}`;
    if (P.start) { up[base + '/s'] = inc(1); up[`u/${aid}/s`] = inc(1); up[base + '/hs/' + hr] = inc(1); }
    // the session log: start, last activity and on-screen seconds (rewritten each flush)
    if (P.secs && Track.sess && Track.sess.t > 0) up[`${base}/x/${Track.sess.b.toString(36)}`] = { b: Track.sess.b, e: Date.now(), t: Track.sess.t };
    if (P.secs) { up[base + '/t'] = inc(P.secs); up[`u/${aid}/t`] = inc(P.secs); up[base + '/h/' + hr] = inc(P.secs); }
    Object.keys(P.acts).forEach((k) => { up[`${base}/a/${k}`] = inc(P.acts[k]); });
    Object.keys(P.evs).forEach((k) => { up[`${base}/e/${k}`] = inc(P.evs[k]); });
    P.feed.forEach((f, i) => { up[`f/${day}/${f.t.toString(36)}${i}${aid.slice(0, 4)}`] = { u: aid, n: (d.name || '').slice(0, 14), e: f.e, i: f.i, t: f.t }; });
    Object.keys(P.errs || {}).forEach((k) => { up[`err/${day}/${k}/m`] = P.errs[k]; up[`err/${day}/${k}/n`] = inc(1); up[`err/${day}/${k}/u`] = aid; });
    const nothing = !P.start && !P.secs && !Object.keys(up).length;
    if (nothing) return;
    // who this player is right now: a snapshot of their progress
    const c = d.club || {};
    Object.assign(up, {
      [`u/${aid}/n`]: (d.name || '').slice(0, 14), [`u/${aid}/l`]: { '.sv': 'timestamp' }, [`u/${aid}/f`]: d.aFirst || Date.now(),
      [`u/${aid}/p`]: Track.plat(), [`u/${aid}/a`]: Track.app(), [`u/${aid}/v`]: BUILD, [`u/${aid}/w`]: window.innerWidth,
      [`u/${aid}/tz`]: -new Date().getTimezoneOffset() / 60, [`u/${aid}/lg`]: (navigator.language || '').slice(0, 8),
      [`u/${aid}/lv`]: levelOf(d.xp), [`u/${aid}/xp`]: d.xp, [`u/${aid}/c`]: d.coins, [`u/${aid}/cd`]: Object.keys(d.coll || {}).length,
      [`u/${aid}/ach`]: Object.keys(d.ach || {}).length, [`u/${aid}/rd`]: c.div || 10, [`u/${aid}/rt`]: c.top || 10, [`u/${aid}/ds`]: dailyStreak(), [`u/${aid}/ls`]: (Store.data.streak && Store.data.streak.n) || 0,
      [`u/${aid}/tour`]: !!d.toured, [`u/${aid}/st`]: { pl: s.played, po: s.playoffs, ch: s.champs, p17: s.perfectReg, pf: s.perfect, cw: s.clutchW, ct: s.clutchT, gp: s.gdPlayed, gw: s.gdWins, hl: s.hlBest, kb: s.kickBest, dw: s.drillWins, pk: s.packs, mp: s.mpWins, du: s.duelW || 0, cap: s.capBest || 0 },
      [`u/${aid}/best`]: s.best ? String(s.best.rec) : '',
      // which account this device is signed in to (null = guest)
      [`u/${aid}/ac`]: (typeof Account !== 'undefined' && Account.user && Account.user.uid) || null,
      [`u/${aid}/ae`]: (typeof Account !== 'undefined' && Account.user && Account.user.email) || null,
    });
    Track.p = { secs: 0, acts: {}, evs: {}, feed: [], start: false };
    fetch(TRACK_URL + '.json', { method: 'PATCH', body: JSON.stringify(up), keepalive: !!beacon }).catch(() => {});
  },
};
window.addEventListener('error', (e) => Track.err((e.message || 'error') + (e.filename ? ' @' + e.filename.split('/').pop() + ':' + e.lineno : '')));
window.addEventListener('unhandledrejection', (e) => Track.err('promise: ' + ((e.reason && (e.reason.message || e.reason)) || '?')));

// ======================= the owner's dashboard =======================
const DASH = { secret: () => { try { return localStorage.getItem('clutch_dash') || ''; } catch (_) { return ''; } } };
const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 90 ? 'just now' : s < 3600 ? Math.round(s / 60) + 'm ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : Math.round(s / 86400) + 'd ago'; };
const dur = (s) => { s = Math.round(s || 0); return s < 60 ? s + 's' : s < 3600 ? Math.round(s / 60) + 'm' : (s / 3600).toFixed(1) + 'h'; };
const dayAdd = (k, n) => { const [y, m, d] = k.split('-').map(Number); return todayKey(new Date(y, m - 1, d + n)); };
// friendlier names for button and event keys
const ACT_NAME = { season: 'Season', daily: 'Daily Draft', friends: 'Play with friends', party: 'Pass & play', online: 'Online room', duel: 'Draft Duel', cap: 'Salary Cap', gameday: 'Gameday', hl: "Who's Better?", kick: 'Kick It', grid: 'The Grid', who: "Who's That?", drill: '2-Minute Drill', conn: 'Connections', club: 'My Club', packs: 'Packs', binder: 'Binder', goals: 'Objectives', tour: 'Tutorial', help: 'How to play', tab_play: 'Season tab', tab_games: 'Games tab', tab_club: 'Club tab', tab_trophies: 'Trophies tab', tab_me: 'Me tab', xmas: 'Christmas Cup' };
const EV_NAME = { season: 'Seasons finished', season_end: 'Seasons finished', sgw: 'Season games won', playoffs: 'Playoff trips', ring: 'Super Bowls won', clutch: 'Clutch Calls won', gameday: 'Gamedays played', gdwin: 'Gamedays won', daily: 'Daily Drafts', puzzle: 'Daily puzzles finished', hl: "Who's Better? runs", kick: 'Kick It runs', rivals: 'Rivals games', rivalsw: 'Rivals wins', duelg: 'Draft Duel games', duelw: 'Draft Duel series won', capw: 'Salary Cap wins', pack: 'Packs opened', code: 'Codes redeemed', claim: 'Objectives claimed', tour_done: 'Tutorial finished', tour_skip: 'Tutorial skipped', first_open: 'New installs', tradein: 'Trade-ins', h2h_match: 'Head-to-Head matches', h2h_done: 'Head-to-Head events finished', ad_reward: 'Rewarded ads watched', ad_reward_ask: 'Rewarded ads started', ad_break: 'Between-game ads', age_band: 'Age answers', great_reset: 'Great Reset rewards', invite_used: 'Joined with a friend code', invite_reward: 'Invite rewards', invite_share: 'Invites sent', mk_list: 'Market listings', mk_buy: 'Market buys', mk_sold: 'Market sales paid', conn: 'Connections finished', promo: 'Rivals promotions', streak: 'Daily streak visits', streak_saved: 'Streaks saved with coins', xmas_score: 'Christmas Cup seasons scored', xmas_prize: 'Christmas Cup prizes paid' };

function bars(rows, o) {
  o = o || {};
  const max = Math.max(1, ...rows.map((r) => r.v));
  return `<div class="dz-bars ${o.cls || ''}" style="--n:${rows.length}">${rows.map((r) => `<div class="dz-col" data-tip="${esc(r.tip || r.label + ': ' + r.v)}"><i style="height:${Math.max(r.v ? 3 : 0, (r.v / max) * 100)}%"></i><small>${r.short === undefined ? '' : esc(r.short)}</small></div>`).join('')}</div>`;
}
function hbars(rows, fmt) {
  const max = Math.max(1, ...rows.map((r) => r.v));
  return `<div class="dz-h">${rows.map((r) => `<div class="dz-hr" data-tip="${esc(r.label)}: ${fmt ? fmt(r.v) : r.v}"><span class="dz-hl">${esc(r.label)}</span><span class="dz-hb"><i style="width:${(r.v / max) * 100}%"></i></span><b>${fmt ? fmt(r.v) : r.v.toLocaleString()}</b></div>`).join('') || '<p class="mute">Nothing yet.</p>'}</div>`;
}
const tile = (v, k, sub) => `<div class="dz-tile"><b>${v}</b><span>${k}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;

async function StatsDash(range) {
  App.g = null;
  range = range || 7;
  const sec = DASH.secret();
  if (!sec) return dashLogin();
  const el = go(`<div class="topbar"><button class="icon-btn" data-act="home">${ico('back', 20)}</button><h2 class="d grow">Analytics</h2></div><p class="mute center" style="font-weight:700;margin-top:40px">Loading…</p>`);
  const today = todayKey(), from = dayAdd(today, -29);
  const get = (p, q) => fetch(`${TRACK_URL}/${p}.json?auth=${encodeURIComponent(sec)}${q || ''}`).then((r) => { if (r.status === 401 || r.status === 403) throw new Error('auth'); return r.json(); });
  let U, D, F, E;
  try {
    [U, D, F, E] = await Promise.all([get('u'), get('d', `&orderBy="$key"&startAt="${from}"`), get('f', `&orderBy="$key"&startAt="${dayAdd(today, -2)}"`), get('err', `&orderBy="$key"&startAt="${dayAdd(today, -6)}"`)]);
  } catch (err) {
    if (err.message === 'auth') { try { localStorage.removeItem('clutch_dash'); } catch (_) {} toast('That secret was rejected'); return dashLogin(); }
    el.querySelector('p').textContent = "Couldn't load. Check your internet."; return;
  }
  if (!el.isConnected) return;
  U = U || {}; D = D || {}; F = F || {}; E = E || {};
  // the dashboard's own setup check leaves an empty entry: it isn't a real visit
  Object.values(D).forEach((day) => Object.keys(day || {}).forEach((id) => { const x = day[id]; if (!x || (!x.s && !x.t && !x.a && !x.e)) delete day[id]; }));
  const days = []; for (let i = 29; i >= 0; i--) days.push(dayAdd(today, -i));
  const win = days.slice(-range);
  const users = Object.entries(U).map(([id, u]) => ({ id, ...u }));
  const act = (k) => Object.keys(D[k] || {});
  const inWin = new Set(win.flatMap(act));
  const firstDay = (u) => todayKey(new Date(u.f || u.l || 0));
  const newIn = (ks) => users.filter((u) => ks.includes(firstDay(u))).length;
  const sum = (ks, f) => ks.reduce((a, k) => a + Object.values(D[k] || {}).reduce((b, x) => b + (f(x) || 0), 0), 0);
  const playSecs = sum(win, (x) => x.t), sessions = sum(win, (x) => x.s);
  const now = Date.now(), live = users.filter((u) => now - (u.l || 0) < 5 * 60e3).length;
  // retention: of the players who started on a day, how many came back 1 day / 7 days later
  const ret = (n) => { let c = 0, b = 0; days.forEach((k) => { const back = dayAdd(k, n); if (back > today) return; users.filter((u) => firstDay(u) === k).forEach((u) => { c++; if (D[back] && D[back][u.id]) b++; }); }); return c ? Math.round((b / c) * 100) + '%' : '–'; };
  // what they did
  const tally = (key) => { const t = {}; win.forEach((k) => Object.values(D[k] || {}).forEach((x) => Object.entries(x[key] || {}).forEach(([a, n]) => { t[a] = (t[a] || 0) + n; }))); return Object.entries(t).sort((a, b) => b[1] - a[1]); };
  const taps = tally('a'), evs = tally('e');
  const hours = new Array(24).fill(0); win.forEach((k) => Object.values(D[k] || {}).forEach((x) => Object.entries(x.h || {}).forEach(([h, s]) => { hours[+h] += s; })));
  const wd = new Array(7).fill(0); win.forEach((k) => { const [y, m, d] = k.split('-').map(Number); wd[(new Date(y, m - 1, d).getDay() + 6) % 7] += Object.keys(D[k] || {}).length; });
  const plats = {}; users.forEach((u) => { plats[u.p || '?'] = (plats[u.p || '?'] || 0) + 1; });
  const asApp = users.filter((u) => u.a).length;
  const lv = {}; users.forEach((u) => { const b = u.lv >= 20 ? '20+' : u.lv >= 10 ? '10–19' : u.lv >= 5 ? '5–9' : '1–4'; lv[b] = (lv[b] || 0) + 1; });
  const divs = new Array(10).fill(0); users.forEach((u) => { if (u.rt) divs[u.rt - 1]++; });
  const feed = Object.entries(F).flatMap(([, v]) => Object.values(v || {})).sort((a, b) => b.t - a.t).slice(0, 60);
  const errs = Object.entries(E).flatMap(([k, v]) => Object.values(v || {}).map((x) => ({ ...x, day: k }))).sort((a, b) => (b.n || 0) - (a.n || 0)).slice(0, 15);
  const sorted = users.slice().sort((a, b) => (b.l || 0) - (a.l || 0));
  const name = (u) => (u.n ? esc(u.n) : `<span class="mute">Player ${u.id.slice(0, 4)}</span>`);
  const actDays = (id) => days.filter((k) => D[k] && D[k][id]).length;
  // devices grouped by the account they're signed in to
  const daySecs = (ids, k) => ids.reduce((x, id) => x + ((D[k] && D[k][id] && D[k][id].t) || 0), 0);
  const accts = {};
  users.forEach((u) => {
    if (!u.ac) return;
    const a = accts[u.ac] || (accts[u.ac] = { id: u.ac, email: u.ae || '', names: [], devs: [], t: 0, s: 0, l: 0 });
    a.devs.push(u); a.t += u.t || 0; a.s += u.s || 0; a.l = Math.max(a.l, u.l || 0);
    if (u.n && !a.names.includes(u.n)) a.names.push(u.n);
    if (u.ae) a.email = u.ae;
  });
  const acctList = Object.values(accts).map((a) => { const ids = a.devs.map((u) => u.id); return Object.assign(a, { ids, today: daySecs(ids, today), win: win.reduce((x, k) => x + daySecs(ids, k), 0) }); }).sort((x, y) => y.win - x.win || y.l - x.l);
  const guests = users.filter((u) => !u.ac), guestIds = guests.map((u) => u.id);
  const guestWin = win.reduce((x, k) => x + daySecs(guestIds, k), 0), guestActive = guests.filter((u) => win.some((k) => D[k] && D[k][u.id])).length;
  const rangeLbl = range === 1 ? 'today' : range + ' days';
  el.innerHTML = `
    <div class="topbar"><button class="icon-btn" data-act="home">${ico('back', 20)}</button><h2 class="d grow">Analytics</h2><button class="icon-btn" id="rf">${ico('refresh', 18)}</button></div>
    <button class="dz-warn pl-go" id="who"><b>Who played &amp; for how long</b><span>Everyone ranked by time, with every session →</span></button>
    <div class="seg dz-range">${[1, 7, 30].map((r) => `<button class="${r === range ? 'on' : ''}" data-r="${r}">${r === 1 ? 'Today' : r + ' days'}</button>`).join('')}</div>
    <div class="dz-tiles">
      ${tile(users.length.toLocaleString(), 'Total players', `${newIn([today])} new today`)}
      ${tile(live, 'Playing now', 'active in the last 5 min')}
      ${tile(inWin.size, range === 1 ? 'Played today' : `Played (${range}d)`, `${newIn(win)} new`)}
      ${tile(dur(playSecs), 'Time played', inWin.size ? dur(playSecs / inWin.size) + ' per player' : '')}
      ${tile(sessions.toLocaleString(), 'Sessions', inWin.size ? (sessions / inWin.size).toFixed(1) + ' per player' : '')}
      ${tile(ret(1), 'Came back next day', `7-day: ${ret(7)}`)}
      ${tile(acctList.length, 'Accounts', `${acctList.filter((a) => a.win).length} played (${rangeLbl})`)}
      ${tile(dur(acctList.reduce((x, a) => x + a.win, 0)), 'Account time', `guests: ${dur(guestWin)}`)}
    </div>
    <div class="dz-card"><h4>By account <small>time on screen · tap one for every session</small></h4>
      <div class="dz-table"><div class="dz-th dz-acc"><span>Account</span><span>Seen</span><span>Today</span><span>${range === 1 ? '30d' : range + 'd'}</span><span>Total</span></div>
      ${acctList.map((a) => `<button class="dz-tr dz-acc" data-ac="${esc(a.id)}"><span>${a.names.length ? esc(a.names.join(', ')) : '<span class="mute">No name</span>'}<small>${esc(a.email || a.id.slice(0, 8))} · ${a.devs.length} device${a.devs.length === 1 ? '' : 's'}</small></span><span>${a.l ? ago(a.l) : '–'}</span><span>${a.today ? dur(a.today) : '–'}</span><span>${dur(range === 1 ? days.reduce((x, k) => x + daySecs(a.ids, k), 0) : a.win)}</span><span>${dur(a.t)}</span></button>`).join('') || '<p class="mute">No signed-in players yet. Devices link to their account the next time they open the game.</p>'}</div>
      <p class="dz-note">Not signed in: ${guests.length} device${guests.length === 1 ? '' : 's'} (${guestActive} played ${rangeLbl}, ${dur(guestWin)}). They're in the Players list below.</p></div>
    <div class="dz-card"><h4>Players per day <small>last 30 days</small></h4>${bars(days.map((k) => ({ v: act(k).length, short: k.slice(8) === '01' || k === today ? k.slice(5) : '', tip: `${k}: ${act(k).length} players · ${newIn([k])} new` })))}</div>
    <div class="dz-card"><h4>New players per day <small>last 30 days</small></h4>${bars(days.map((k) => ({ v: newIn([k]), short: k === today ? 'today' : '', tip: `${k}: ${newIn([k])} new` })), { cls: 'alt' })}</div>
    <div class="dz-card"><h4>When they play <small>minutes by hour, ${range === 1 ? 'today' : range + ' days'}</small></h4>${bars(hours.map((s, h) => ({ v: Math.round(s / 60), short: h % 6 === 0 ? (h === 0 ? '12a' : h === 12 ? '12p' : h > 12 ? h - 12 + 'p' : h + 'a') : '', tip: `${h}:00: ${Math.round(s / 60)} min` })))}</div>
    <div class="dz-card"><h4>Busiest days <small>players by weekday</small></h4>${bars(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d, i) => ({ v: wd[i], short: d, tip: `${d}: ${wd[i]}` })), { cls: 'wide' })}</div>
    <div class="dz-card"><h4>What they tap <small>${range === 1 ? 'today' : range + ' days'}</small></h4>${hbars(taps.slice(0, 16).map(([k, v]) => ({ label: ACT_NAME[k] || k, v })))}</div>
    <div class="dz-card"><h4>What happens <small>${range === 1 ? 'today' : range + ' days'}</small></h4>${hbars(evs.filter(([k]) => !/^open_/.test(k)).slice(0, 20).map(([k, v]) => ({ label: EV_NAME[k] || k, v })))}</div>
    <div class="dz-card"><h4>Packs opened <small>${range === 1 ? 'today' : range + ' days'}</small></h4>${hbars(evs.filter(([k]) => /^open_/.test(k)).map(([k, v]) => ({ label: ({ open_std: 'Standard', open_pro: 'Pro', open_leg: 'Legend', open_icon: 'Icon' })[k] || k, v })))}</div>
    <div class="dz-two">
      <div class="dz-card"><h4>Devices</h4>${hbars(Object.entries(plats).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: k, v })))}<p class="dz-note">${users.length ? Math.round((asApp / users.length) * 100) : 0}% installed it to their home screen</p></div>
      <div class="dz-card"><h4>Player levels</h4>${hbars(['1–4', '5–9', '10–19', '20+'].map((k) => ({ label: 'Level ' + k, v: lv[k] || 0 })))}</div>
    </div>
    <div class="dz-card"><h4>Best Rivals division reached</h4>${bars(divs.map((v, i) => ({ v, short: 'D' + (i + 1), tip: `Division ${i + 1}: ${v} players` })), { cls: 'wide' })}</div>
    <div class="dz-card"><h4>Live feed <small>last 3 days</small></h4><div class="dz-feed">${feed.map((f) => `<div><span class="mute">${ago(f.t)}</span> <b>${f.n ? esc(f.n) : 'Player ' + esc(String(f.u).slice(0, 4))}</b> ${esc(feedLine(f))}</div>`).join('') || '<p class="mute">Nothing yet.</p>'}</div></div>
    <div class="dz-card"><h4>Players <small>tap one for everything</small></h4>
      <div class="dz-table"><div class="dz-th"><span>Player</span><span>Lvl</span><span>Seen</span><span>Days</span><span>Time</span></div>
      ${sorted.slice(0, 200).map((u) => `<button class="dz-tr" data-u="${esc(u.id)}"><span>${name(u)}<small>${esc(u.p || '')}${u.a ? ' · app' : ''}${u.ac ? ' · ' + esc(u.ae || 'account') : ' · guest'}</small></span><span>${u.lv || 1}</span><span>${u.l ? ago(u.l) : '–'}</span><span>${actDays(u.id)}</span><span>${dur(u.t)}</span></button>`).join('') || '<p class="mute">No players yet.</p>'}</div></div>
    <div class="dz-card"><h4>Errors <small>last 7 days</small></h4>${errs.map((x) => `<div class="dz-err"><b>${x.n || 1}×</b> ${esc(x.m || '')}<small>${x.day}</small></div>`).join('') || '<p class="mute">No errors. Nice.</p>'}</div>
    <div class="dz-card"><h4>This phone</h4><button class="toggle ${Store.data.noTrack ? '' : 'on'}" id="me"><div class="grow"><h4>Count my own plays</h4><p>Turn off so your testing doesn't mix into the numbers.</p></div><div class="sw"></div></button>
      <button class="btn small" id="lock" style="margin-top:10px">Lock dashboard on this phone</button></div>`;
  $('#rf', el).addEventListener('click', () => StatsDash(range));
  $('#who', el).addEventListener('click', () => PlayersDash());
  $$('[data-r]', el).forEach((b) => b.addEventListener('click', () => StatsDash(+b.dataset.r)));
  $('#me', el).addEventListener('click', () => { Store.data.noTrack = !Store.data.noTrack; Store.save(); StatsDash(range); });
  $('#lock', el).addEventListener('click', () => { try { localStorage.removeItem('clutch_dash'); } catch (_) {} goTab('me'); });
  $$('[data-u]', el).forEach((b) => b.addEventListener('click', () => dashPlayer(U[b.dataset.u], b.dataset.u, D, days)));
  $$('[data-ac]', el).forEach((b) => b.addEventListener('click', () => dashAccount(accts[b.dataset.ac], D, days)));
  dashTips(el);
  dashRulesOk().then((ok) => { if (ok === false && el.isConnected) el.querySelector('.dz-range').insertAdjacentHTML('afterend', `<button class="dz-warn" id="fix"><b>No stats are being saved yet</b><span>The database rules aren't published. Tap to fix.</span></button>`); const f = $('#fix', el); if (f) f.addEventListener('click', () => dashLogin()); });
}
// ======================= WHO PLAYED: everyone, ranked by time played =======================
// A person = a signed-in account (all its devices together) or a guest device.
async function PlayersDash(range, q) {
  App.g = null;
  range = range || 'today'; q = q || '';
  const sec = DASH.secret();
  if (!sec) return dashLogin();
  const el = go(`<div class="topbar"><button class="icon-btn" id="bk">${ico('back', 20)}</button><h2 class="d grow">Who played</h2></div><p class="mute center" style="font-weight:700;margin-top:40px">Loading…</p>`);
  $('#bk', el).addEventListener('click', () => StatsDash());
  const today = todayKey();
  const get = (path, qs) => fetch(`${TRACK_URL}/${path}.json?auth=${encodeURIComponent(sec)}${qs || ''}`).then((r) => { if (r.status === 401 || r.status === 403) throw new Error('auth'); return r.json(); });
  let U, D;
  try { [U, D] = await Promise.all([get('u'), get('d', `&orderBy="$key"&startAt="${dayAdd(today, -29)}"`)]); }
  catch (err) {
    if (err.message === 'auth') { try { localStorage.removeItem('clutch_dash'); } catch (_) {} return dashLogin(); }
    el.querySelector('p').textContent = "Couldn't load. Check your internet."; return;
  }
  if (!el.isConnected) return;
  U = U || {}; D = D || {};
  const days = []; for (let i = 29; i >= 0; i--) days.push(dayAdd(today, -i));
  const RANGES = { today: { lbl: 'Today', ks: [today] }, yday: { lbl: 'Yesterday', ks: [dayAdd(today, -1)] }, d7: { lbl: '7 days', ks: days.slice(-7) }, d30: { lbl: '30 days', ks: days } };
  const ks = RANGES[range].ks, now = Date.now();
  // build people
  const people = {};
  Object.entries(U).forEach(([id, u]) => {
    const key = u.ac ? 'a:' + u.ac : 'g:' + id;
    const P = people[key] || (people[key] = { key, acct: !!u.ac, ac: u.ac, email: u.ae || '', names: [], devs: [], ids: [], tAll: 0, sAll: 0, l: 0 });
    P.devs.push({ id, ...u }); P.ids.push(id); P.tAll += u.t || 0; P.sAll += u.s || 0; P.l = Math.max(P.l, u.l || 0);
    if (u.n && !P.names.includes(u.n)) P.names.push(u.n);
    if (u.ae) P.email = u.ae;
  });
  const list = Object.values(people).map((P) => {
    let t = 0, sN = 0; const perDay = ks.map((k) => { const v = P.ids.reduce((x, id) => x + ((D[k] && D[k][id] && D[k][id].t) || 0), 0); t += v; P.ids.forEach((id) => { sN += (D[k] && D[k][id] && D[k][id].s) || 0; }); return v; });
    return Object.assign(P, { t, sN, perDay, live: now - P.l < 5 * 60e3 });
  }).filter((P) => P.t > 0 || P.sN > 0)
    .filter((P) => !q || (P.names.join(' ') + ' ' + P.email).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.t - a.t || b.l - a.l);
  const total = list.reduce((x, P) => x + P.t, 0), max = Math.max(1, ...list.map((P) => P.t));
  const accN = list.filter((P) => P.acct).length;
  const label = (P) => P.names.length ? esc(P.names.join(', ')) : `<span class="mute">${P.acct ? 'No name' : 'Player ' + esc(P.ids[0].slice(0, 4))}</span>`;
  const sub = (P) => P.acct ? esc(P.email || 'account') + (P.devs.length > 1 ? ` · ${P.devs.length} devices` : '') : 'Guest · ' + esc(P.devs[0].p || '?') + (P.devs[0].a ? ' app' : '');
  el.innerHTML = `
    <div class="topbar"><button class="icon-btn" id="bk">${ico('back', 20)}</button><h2 class="d grow">Who played</h2><button class="icon-btn" id="rf">${ico('refresh', 18)}</button></div>
    <div class="seg dz-range pl-range">${Object.entries(RANGES).map(([k, r]) => `<button class="${String(k) === String(range) ? 'on' : ''}" data-r="${k}">${r.lbl}</button>`).join('')}</div>
    <div class="dz-tiles">
      ${tile(list.length, 'People played', `${accN} signed in · ${list.length - accN} guests`)}
      ${tile(dur(total), 'Total time', list.length ? dur(total / list.length) + ' each on average' : '')}
      ${tile(list.filter((P) => P.live).length, 'Playing now', 'last 5 min')}
    </div>
    <input class="field" id="q" placeholder="Search name or email" value="${esc(q)}" style="width:100%;margin:4px 0 10px">
    <div class="dz-card"><h4>${RANGES[range].lbl} <small>most time first · tap anyone for every session</small></h4>
      ${list.map((P, i) => `<button class="pl-row" data-k="${esc(P.key)}">
        <span class="pl-rank">${i + 1}</span>
        <span class="pl-who"><b>${label(P)}${P.live ? ' <i class="pl-live"></i>' : ''}</b><small>${sub(P)}</small>
          <span class="pl-bar"><i style="width:${Math.max(2, (P.t / max) * 100)}%"></i></span></span>
        <span class="pl-time"><b>${dur(P.t)}</b><small>${P.sN} session${P.sN === 1 ? '' : 's'}</small><small>${P.l ? ago(P.l) : '–'}</small></span></button>`).join('') || `<p class="mute">${q ? 'Nobody matches that search.' : 'Nobody played in this range yet.'}</p>`}
    </div>`;
  $('#bk', el).addEventListener('click', () => StatsDash());
  $('#rf', el).addEventListener('click', () => PlayersDash(range, $('#q', el).value));
  $$('[data-r]', el).forEach((b) => b.addEventListener('click', () => PlayersDash(b.dataset.r, $('#q', el).value)));
  // search filters the rows as you type
  $('#q', el).addEventListener('input', (e) => {
    const v = e.target.value.toLowerCase();
    $$('.pl-row', el).forEach((r) => { const P = people[r.dataset.k]; r.style.display = !v || (P.names.join(' ') + ' ' + P.email).toLowerCase().includes(v) ? '' : 'none'; });
  });
  $$('.pl-row', el).forEach((b) => b.addEventListener('click', () => {
    const P = people[b.dataset.k];
    if (P.acct) dashAccount({ id: P.ac, email: P.email, names: P.names, devs: P.devs, ids: P.ids, t: P.tAll, s: P.sAll, l: P.l }, D, days);
    else dashPlayer(U[P.ids[0]], P.ids[0], D, days);
  }));
}
function feedLine(f) {
  const i = f.i ? ` (${f.i})` : '';
  if (/^open_/.test(f.e)) return `opened a ${({ open_std: 'Standard', open_pro: 'Pro', open_leg: 'Legend', open_icon: 'Icon' })[f.e] || ''} pack${i}`;
  return (({ season_end: 'finished a season', ring: 'won the Super Bowl', gdwin: 'won a Gameday', duelw: 'won a Draft Duel series', daily: 'played the Daily Draft', puzzle: 'finished a daily puzzle', rivalsw: 'won a Rivals game', promo: 'got promoted in Rivals', pack: 'opened a pack', code: 'redeemed a code', claim: 'claimed an objective', tour_done: 'finished the tutorial', tour_skip: 'skipped the tutorial', first_open: 'opened CLUTCH for the first time', conn: 'finished Connections', signup: 'created an account', tradein: 'did a Trade-In', great_reset: 'got Great Reset packs', invite_used: 'joined with a friend code', mk_buy: 'bought on the market', mk_list: 'listed a card' })[f.e] || f.e) + i;
}
// every logged session for these devices, newest first
function dashSessions(ids, D, days) {
  const out = [];
  days.forEach((k) => ids.forEach((id) => Object.values((D[k] && D[k][id] && D[k][id].x) || {}).forEach((x) => out.push({ ...x, id }))));
  return out.sort((a, b) => b.b - a.b);
}
function sessRows(list, devName) {
  if (!list.length) return '<p class="mute">No sessions logged yet. They record from this update on.</p>';
  const when = (t) => new Date(t).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  return list.slice(0, 60).map((x) => `<div class="dz-kv"><span>${when(x.b)}${devName ? ` <small class="mute">${esc(devName(x.id))}</small>` : ''}</span><b>${dur(x.t)}</b></div>`).join('');
}
function dashAccount(a, D, days) {
  if (!a) return;
  const row = (k, v) => `<div class="dz-kv"><span>${k}</span><b>${v}</b></div>`;
  const per = days.map((k) => ({ k, t: a.ids.reduce((x, id) => x + ((D[k] && D[k][id] && D[k][id].t) || 0), 0), s: a.ids.reduce((x, id) => x + ((D[k] && D[k][id] && D[k][id].s) || 0), 0) })).filter((x) => x.t || x.s);
  const sess = dashSessions(a.ids, D, days).filter((x) => x.t > 0);
  const devName = (id) => { const u = a.devs.find((d) => d.id === id); return u ? (u.p || '?') + (u.a ? ' app' : '') : ''; };
  modal(`<div class="sheet-head"><h2 class="d" style="margin:0">${a.names.length ? esc(a.names.join(', ')) : 'Account'}</h2><button class="icon-btn" data-close>${ico('x', 18)}</button></div>
    <div class="dz-kvs">
      ${row('Email', esc(a.email || '–'))}${row('Last seen', a.l ? ago(a.l) : '–')}${row('Total time', dur(a.t))}${row('Sessions', a.s)}
      ${row('Average session', sess.length ? dur(sess.reduce((x, y) => x + y.t, 0) / sess.length) : a.s ? dur(a.t / a.s) : '–')}
      ${row('Longest session', sess.length ? dur(Math.max(...sess.map((y) => y.t))) : '–')}
      ${row('Days played (30d)', per.length)}${row('Today', dur(per.filter((x) => x.k === todayKey()).reduce((x, y) => x + y.t, 0)))}
    </div>
    <div class="section-title">Devices</div>${a.devs.map((u) => row(esc((u.p || '?') + (u.a ? ' · home-screen app' : ' · browser')), `${dur(u.t)} · ${u.l ? ago(u.l) : '–'}`)).join('')}
    <div class="section-title">Time per day</div>${per.length ? per.slice().reverse().map((x) => row(x.k, `${dur(x.t)} · ${x.s} session${x.s === 1 ? '' : 's'}`)).join('') : '<p class="mute">No activity in the last 30 days.</p>'}
    <div class="section-title">Sessions</div>${sessRows(sess, a.devs.length > 1 ? devName : null)}`, null, 'sheet');
}
function dashPlayer(u, id, D, days) {
  if (!u) return;
  const s = u.st || {};
  const per = days.filter((k) => D[k] && D[k][id]).map((k) => ({ k, x: D[k][id] }));
  const acts = {}; per.forEach(({ x }) => Object.entries(x.a || {}).forEach(([a, n]) => { acts[a] = (acts[a] || 0) + n; }));
  const row = (k, v) => `<div class="dz-kv"><span>${k}</span><b>${v}</b></div>`;
  modal(`<div class="sheet-head"><h2 class="d" style="margin:0">${u.n ? esc(u.n) : 'Player ' + esc(id.slice(0, 4))}</h2><button class="icon-btn" data-close>${ico('x', 18)}</button></div>
    <div class="dz-kvs">
      ${row('First seen', u.f ? new Date(u.f).toLocaleString() : '–')}${row('Last seen', u.l ? ago(u.l) : '–')}${row('Sessions', u.s || 0)}${row('Total time', dur(u.t))}
      ${row('Device', esc((u.p || '?') + (u.a ? ' · home-screen app' : ' · browser')))}${row('Language / timezone', esc(`${u.lg || '?'} · UTC${u.tz >= 0 ? '+' : ''}${u.tz}`))}${row('Build', esc(u.v || '?'))}
      ${row('Level / XP', `${u.lv || 1} · ${(u.xp || 0).toLocaleString()}`)}${row('Coins', (u.c || 0).toLocaleString())}${row('Cards', u.cd || 0)}${row('Achievements', u.ach || 0)}
      ${row('Seasons / playoffs / rings', `${s.pl || 0} / ${s.po || 0} / ${s.ch || 0}`)}${row('Best record', esc(u.best || '–'))}${row('17-0 / perfect', `${s.p17 || 0} / ${s.pf || 0}`)}
      ${row('Clutch Calls', `${s.cw || 0}/${s.ct || 0}`)}${row('Gameday', `${s.gw || 0}-${(s.gp || 0) - (s.gw || 0)}`)}${row('Rivals now / best', `Div ${u.rd || 10} / Div ${u.rt || 10}`)}
      ${row('Draft Duels won', s.du || 0)}${row('Salary Cap best', `${s.cap || 0} wins`)}${row("Who's Better? best", s.hl || 0)}${row('Kick It best', s.kb || 0)}${row('Drills won', s.dw || 0)}
      ${row('Packs opened', s.pk || 0)}${row('Daily Draft streak', u.ds || 0)}${row('Login streak', u.ls || 0)}${row('Did the tutorial', u.tour ? 'Yes' : 'No')}
      ${row('Account', u.ac ? esc(u.ae || u.ac) : 'Guest (not signed in)')}
    </div>
    <div class="section-title">Sessions</div>${sessRows(dashSessions([id], D, days).filter((x) => x.t > 0))}
    <div class="section-title">Days played</div>${per.length ? per.slice().reverse().map(({ k, x }) => row(k, `${dur(x.t)} · ${x.s || 0} session${x.s === 1 ? '' : 's'}`)).join('') : '<p class="mute">No activity in the last 30 days.</p>'}
    <div class="section-title">Most used</div>${hbars(Object.entries(acts).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => ({ label: ACT_NAME[k] || k, v })))}`, null, 'sheet');
}
// tap-to-show tooltips (phones can't hover)
function dashTips(el) {
  let tip = null;
  el.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tip]');
    if (tip) { tip.remove(); tip = null; }
    if (!t) return;
    const r = t.getBoundingClientRect();
    tip = document.createElement('div'); tip.className = 'dz-tip'; tip.textContent = t.dataset.tip;
    document.body.appendChild(tip);
    tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
    tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
  });
}
// can this phone write stats? (no = the database rules haven't been published yet)
async function dashRulesOk() {
  try { const r = await fetch(TRACK_URL + '.json', { method: 'PATCH', body: JSON.stringify({ [`d/${todayKey()}/${Track.id()}/s`]: { '.sv': { increment: 0 } } }) }); return r.ok; } catch (_) { return null; }
}
async function dashLogin(err) {
  const el = go(`<div class="topbar"><button class="icon-btn" data-act="home">${ico('back', 20)}</button><h2 class="d grow">Analytics</h2></div>
    <div class="dz-card" id="s1"><h4>Step 1 · Database rules</h4><p class="mute" style="font-weight:600;margin:0">Checking…</p></div>
    <div class="dz-card"><h4>Step 2 · Your database secret</h4>
      <p class="mute" style="font-weight:600;font-size:13.5px;margin:0 0 10px">Firebase console → your project → gear icon → <b>Project settings</b> → <b>Service accounts</b> tab → <b>Database secrets</b> → <b>Show</b>. Copy it and paste it here. It's saved on this phone only.</p>
      <input class="field" id="sec" type="password" autocomplete="off" placeholder="Paste the secret" value="${esc(DASH.secret())}" style="width:100%">
      <p class="auth-msg" id="msg">${err ? esc(err) : ''}</p>
      <button class="btn primary" id="go" style="width:100%">Open analytics</button></div>`);
  $('#go', el).addEventListener('click', async () => {
    const v = $('#sec', el).value.trim(), m = $('#msg', el);
    if (!v) { m.textContent = 'Paste the secret first.'; return; }
    m.style.color = 'var(--ink2)'; m.textContent = 'Checking…';
    try {
      const r = await fetch(`${TRACK_URL}.json?shallow=true&auth=${encodeURIComponent(v)}`);
      if (r.status === 401 || r.status === 403) { m.style.color = 'var(--red)'; m.textContent = "That secret didn't work. Copy it again from Database secrets (the whole thing, no spaces)."; return; }
      if (!r.ok) throw new Error();
    } catch (_) { m.style.color = 'var(--red)'; m.textContent = "Couldn't reach the database. Check your internet."; return; }
    try { localStorage.setItem('clutch_dash', v); } catch (_) {}
    StatsDash();
  });
  const ok = await dashRulesOk();
  const s1 = $('#s1', el); if (!s1 || !s1.isConnected) return;
  if (ok) { s1.innerHTML = `<h4>Step 1 · Database rules</h4><p style="margin:0;font-weight:700;color:var(--mint)">${ico('check', 16)} Done. Stats are being recorded.</p>`; return; }
  s1.innerHTML = `<h4>Step 1 · Database rules</h4>
    <p class="mute" style="font-weight:600;font-size:13.5px;margin:0 0 10px">${ok === null ? "Couldn't check (offline?)." : '<b style="color:var(--red)">Not done yet</b>, so no stats are being saved.'} Tap <b>Copy rules</b>, then in the Firebase console open <b>Realtime Database</b> → <b>Rules</b> tab, delete everything in the box, paste, and tap <b>Publish</b>.</p>
    <div class="two"><button class="btn primary" id="cp">Copy rules</button><button class="btn" id="re">Check again</button></div>`;
  $('#cp', s1).addEventListener('click', async () => {
    try { const t = await (await fetch('firebase-rules.json', { cache: 'no-store' })).text(); await navigator.clipboard.writeText(t); toast('Rules copied. Paste them in Firebase'); }
    catch (_) { toast("Couldn't copy. Open firebase-rules.json on GitHub instead"); }
  });
  $('#re', s1).addEventListener('click', () => dashLogin());
}
