'use strict';
// DAILY STREAK: open CLUTCH on back-to-back days and the reward grows. A 7-day cycle (coins, then packs,
// day 7 is a Pro pack) plus big milestones (Legend at 14, Icon at 30 and 60, two Icons at 100).
// Miss one day and you can save the streak for coins; miss more and it starts over.
const STREAK_WEEK = [
  { coins: 100 }, { coins: 200 }, { coins: 300 }, { pack: 'std' }, { coins: 500 }, { coins: 700 }, { pack: 'pro' },
];
const STREAK_MILES = { 14: { packs: ['leg'] }, 30: { packs: ['icon'] }, 60: { packs: ['icon'] }, 100: { packs: ['icon', 'icon'] } };
const STREAK_SAVE = 500;   // coins to keep a streak after missing exactly one day

const Streak = {
  data() { return Store.data.streak || (Store.data.streak = { n: 0, last: null, best: 0, claimed: null }); },
  reward(n) {
    if (STREAK_MILES[n]) return STREAK_MILES[n];
    const w = STREAK_WEEK[(n - 1) % 7];
    return w.pack ? { packs: [w.pack] } : { coins: w.coins };
  },
  label(rw) {
    if (rw.coins) return rw.coins + ' coins';
    const names = rw.packs.map((p) => PACKS.find((x) => x.id === p).name);
    return names.length > 1 ? names.length + ' ' + names[0] + ' packs' : names[0] + ' pack';
  },
  nextMile(n) { return Object.keys(STREAK_MILES).map(Number).find((m) => m > n); },
  gap(a, b) { const p = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d).getTime(); }; return Math.round((p(b) - p(a)) / 864e5); },
  // called once per app open: moves the streak forward (or breaks it)
  visit() {
    const s = Streak.data(), today = todayKey();
    if (s.last === today) return;
    const g = s.last ? Streak.gap(s.last, today) : 99;
    s.offer = null;
    if (g === 1) s.n += 1;
    else {
      if (g === 2 && s.n >= 3) s.offer = { n: s.n, day: today };   // missed one day: can be saved today
      s.n = 1;
    }
    s.last = today; s.best = Math.max(s.best || 0, s.n);
    Store.save();
    Track.ev('streak', s.n);
  },
  due() { const s = Streak.data(); return s.n > 0 && s.claimed !== todayKey(); },
  claim() {
    const s = Streak.data(); if (!Streak.due()) return null;
    const rw = Streak.reward(s.n);
    if (rw.coins) Store.data.coins += rw.coins;
    if (rw.packs) rw.packs.forEach((p) => Obj.data().packs.push(p));
    s.claimed = todayKey();
    Store.save();
    return rw;
  },
};

function streakChip() {
  const s = Streak.data();
  return `<button class="streak-chip ${Streak.due() ? 'due' : ''}" data-act="streak" aria-label="Daily streak">${ico('flame', 18)}<b>${s.n || 0}</b></button>`;
}

// the streak card: this week's track, today's reward, the next milestone
function StreakSheet() {
  const s = Streak.data();
  if (s.offer && s.offer.day === todayKey() && s.claimed !== todayKey()) return streakSaveOffer();
  const n = Math.max(1, s.n), start = n - ((n - 1) % 7);
  const days = Array.from({ length: 7 }, (_, i) => start + i);
  const due = Streak.due(), rw = Streak.reward(n), mile = Streak.nextMile(n);
  const tile = (d) => {
    const r = Streak.reward(d), done = d < n || (d === n && !due), now = d === n && due;
    const ic = r.coins ? ico('coin', 20) : ico('pack', 20);
    return `<div class="stk-day ${done ? 'done' : ''} ${now ? 'now' : ''} ${STREAK_MILES[d] ? 'mile' : ''}"><small>Day ${d}</small><span class="stk-ic">${done ? ico('check', 20) : ic}</span><b>${r.coins ? r.coins : esc(PACKS.find((x) => x.id === r.packs[0]).name)}</b></div>`;
  };
  modal(`<div class="center"><div class="stk-flame">${ico('flame', 34)}<b>${n}</b></div>
      <h2 class="d" style="margin:6px 0 2px">${n === 1 ? 'Day 1. Start your streak!' : `${n} day streak!`}</h2>
      <p class="mute" style="margin:0 0 12px;font-weight:700">Come back every day. Rewards grow.</p></div>
    <div class="stk-week">${days.map(tile).join('')}</div>
    ${mile ? `<div class="stk-mile">${ico('trophy', 16)} Day ${mile}: <b>${esc(Streak.label(STREAK_MILES[mile]))}</b> <span class="mute">(${mile - n} to go)</span></div>` : ''}
    ${due ? `<button class="btn hot big" id="stkClaim" style="width:100%;margin-top:12px">Claim ${esc(Streak.label(rw))}</button>`
      : `<p class="center" style="font-weight:800;margin:12px 0 4px">Claimed today. Tomorrow: ${esc(Streak.label(Streak.reward(n + 1)))}</p><button class="btn big" data-close style="width:100%;margin-top:6px">Got it</button>`}
    <p class="mute center" style="font-size:12px;font-weight:700;margin:8px 0 0">Miss a day and it starts over. Best: ${s.best || n} day${(s.best || n) === 1 ? "" : "s"}</p>`, (bg) => {
    const b = $('#stkClaim', bg);
    if (b) b.addEventListener('click', () => {
      const got = Streak.claim(); if (!got) return;
      bg.remove();
      Sfx.coin(); confetti(1200); buzz([30, 40, 30]);
      if (got.packs) {
        modal(`<div class="center"><div class="intro-ic" style="margin:0 auto 8px;background:${PACKS.find((p) => p.id === got.packs[0]).grad}">${ico('pack', 26)}</div><h2 class="d" style="margin:0 0 6px">${esc(Streak.label(got))}!</h2>
          <p class="mute" style="font-weight:700;margin:0 0 12px">It's waiting in Club → Packs.</p></div>
          <div class="actions"><button class="btn primary big" id="op">${ico('pack', 18)} Open it now</button><button class="btn" data-close>Later</button></div>`, (bg2) => {
          $('#op', bg2).addEventListener('click', () => { bg2.remove(); const d = Obj.data(), k = d.packs.lastIndexOf(got.packs[0]); if (k >= 0) d.packs.splice(k, 1); Store.save(); PackOpen(PACKS.find((p) => p.id === got.packs[0])); });
        }, 'sheet');
      } else toast(`+${got.coins} coins`);
      if (App.tab === 'play' && document.querySelector('.home-head')) Home();
    });
  }, 'sheet');
}

// missed exactly one day: keep the streak for coins, or start over
function streakSaveOffer() {
  const s = Streak.data(), o = s.offer, can = Store.data.coins >= STREAK_SAVE;
  modal(`<div class="center"><div class="stk-flame cold">${ico('flame', 34)}<b>${o.n}</b></div>
      <h2 class="d" style="margin:6px 0 4px">You missed a day!</h2>
      <p class="mute" style="font-weight:700;margin:0 0 12px">Save your <b>${o.n} day streak</b> for ${STREAK_SAVE} coins, or start over at day 1.</p></div>
    <div class="actions"><button class="btn hot big" id="save" ${can ? '' : 'disabled'}>${ico('flame', 18)} Save streak · ${STREAK_SAVE} coins</button><button class="btn" id="over">Start over</button></div>
    ${can ? '' : `<p class="mute center" style="font-size:12px;font-weight:700">You need ${STREAK_SAVE - Store.data.coins} more coins to save it.</p>`}`, (bg) => {
    $('#save', bg).addEventListener('click', () => {
      if (Store.data.coins < STREAK_SAVE) return;
      Store.data.coins -= STREAK_SAVE; s.n = o.n + 1; s.best = Math.max(s.best, s.n); s.offer = null; Store.save();
      Track.ev('streak_saved', s.n); Sfx.good();
      bg.remove(); StreakSheet();
    });
    $('#over', bg).addEventListener('click', () => { s.offer = null; Store.save(); bg.remove(); StreakSheet(); });
  }, 'sheet');
}

// on open: count today, then show the card once nothing else is on screen
function streakOnOpen() {
  Streak.visit();
  const tryShow = (n) => {
    if (!Streak.due() || !Store.data.toured) return;
    if (document.querySelector('.coach') || document.querySelector('.modal-bg') || App.g) { if (n < 8) setTimeout(() => tryShow(n + 1), 3500); return; }
    StreakSheet();
  };
  setTimeout(() => tryShow(0), 2600);
}
