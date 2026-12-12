'use strict';
// ACCOUNTS: email + password sign-in (Firebase Auth) with your progress backed up to the cloud, so a
// new phone or a reinstall picks up where you left off. Optional: guests can play everything except the
// Transfer Market, and get a gentle "save your progress" nudge now and then.
// Setup: Firebase console > Authentication > enable Email/Password, then paste the project's Web API key.
const AUTH_KEY = 'AIzaSyCF7DE1ARi8WSX5-YMyRACLDvgg1EX2a_E';
const AUTH_DB = 'https://clutch-98557-default-rtdb.firebaseio.com';
const AUTH_ERR = {
  EMAIL_EXISTS: 'That email already has an account. Sign in instead.',
  EMAIL_NOT_FOUND: 'No account with that email.',
  INVALID_PASSWORD: 'Wrong password.',
  INVALID_LOGIN_CREDENTIALS: 'Wrong email or password.',
  INVALID_EMAIL: "That email doesn't look right.",
  WEAK_PASSWORD: 'Use at least 6 characters for your password.',
  MISSING_PASSWORD: 'Enter a password.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many tries. Wait a minute and try again.',
  USER_DISABLED: 'This account has been disabled.',
  CREDENTIAL_TOO_OLD_LOGIN_AGAIN: 'Please sign in again first.',
  TOO_MANY_ATTEMPTS: 'Too many emails sent. Wait a few minutes and try again.',
};

const Account = {
  user: null, timer: null, busy: false,
  enabled: () => !!AUTH_KEY,
  load() { try { Account.user = JSON.parse(localStorage.getItem('clutch_auth')) || null; } catch (_) { Account.user = null; } return Account.user; },
  keep() { try { if (Account.user) localStorage.setItem('clutch_auth', JSON.stringify(Account.user)); else localStorage.removeItem('clutch_auth'); } catch (_) {} },
  async call(path, body) {
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${path}?key=${AUTH_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const code = ((j.error && j.error.message) || 'ERROR').split(' ')[0].split(':')[0]; throw new Error(AUTH_ERR[code] || 'Something went wrong (' + code + ').'); }
    return j;
  },
  set(j, extra) {
    Account.user = Object.assign({}, Account.user || {}, { uid: j.localId || j.user_id, email: j.email || (Account.user && Account.user.email), token: j.idToken || j.id_token, refresh: j.refreshToken || j.refresh_token, exp: Date.now() + (+(j.expiresIn || j.expires_in || 3600) - 120) * 1000 }, extra || {});
    Account.keep();
  },
  // a fresh ID token (they last an hour)
  async token() {
    const u = Account.user; if (!u) return null;
    if (Date.now() < u.exp) return u.token;
    const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${AUTH_KEY}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(u.refresh) });
    if (!r.ok) { if (r.status === 400 || r.status === 401 || r.status === 403) Account.expired = true; return null; } // password changed or account gone: needs a fresh sign-in
    Account.expired = false;
    Account.set(await r.json());
    return Account.user.token;
  },
  // CLOUD SAVE SYNC. The save lives at users/UID/save. Every write is conditional on the cloud copy being the
  // one this device last saw (the database's ETag), so a phone with an old copy can never write over newer
  // progress from another phone. Before v91 a second device pushed its stale save on every open, which is
  // why progress "didn't save" for people playing on two devices.
  //   user.etag   the cloud version this device last pulled or pushed
  //   user.dirty  this device has changes the cloud hasn't got yet (survives the app being killed)
  // On open (and when the app comes back after a while) we pull: if the cloud moved on elsewhere we load it;
  // if only this device changed we push. If both changed, the one with more XP wins (XP only goes up).
  synced: false,
  url: (t) => `${AUTH_DB}/users/${Account.user.uid}/save.json?auth=${t}`,
  async pull() {
    const t = await Account.token(); if (!t) return null;
    const r = await fetch(Account.url(t), { headers: { 'X-Firebase-ETag': 'true' }, cache: 'no-store' });
    if (!r.ok) return null;
    const s = await r.json(), etag = r.headers.get('ETag');
    let data = null; if (s) { try { data = JSON.parse(s); } catch (_) {} }
    return { data, etag };
  },
  // load a cloud save into this device. Before the game has drawn anything we just reload the store;
  // afterwards the page restarts so every screen picks it up.
  adopt(cloud, etag, why) {
    Account.user.etag = etag; Account.user.dirty = false; Account.keep();
    try { localStorage.setItem(Store.key, JSON.stringify(cloud)); } catch (_) {}
    if (!Account.started) { Store.load(); if (why) setTimeout(() => toast(why), 1500); return; }
    try { if (why) sessionStorage.setItem('clutch_synced', why); } catch (_) {}
    location.reload();
  },
  async sync() {
    if (!Account.user || Account.syncing) return;
    Account.syncing = true;
    try {
      const got = await Account.pull();
      if (!got) { if (Account.expired) Account.needSignIn(); return; }
      const u = Account.user, cloud = got.data;
      if (!cloud) { Account.synced = true; u.etag = got.etag; Account.keep(); await Account.push(); return; }
      const changedElsewhere = got.etag !== u.etag;
      if (!changedElsewhere) { Account.synced = true; if (u.dirty) await Account.push(); return; }
      const mine = Store.data.xp || 0, theirs = cloud.xp || 0;
      if (!u.etag) { // first sync since this update: no record of what we last saw, so XP decides
        if (theirs >= mine) Account.adopt(cloud, got.etag, mine < theirs ? 'Loaded your latest progress' : '');
        else { u.etag = got.etag; Account.synced = true; await Account.push(); }
      } else if (!u.dirty || theirs >= mine) Account.adopt(cloud, got.etag, 'Loaded your progress from your other device');
      else { u.etag = got.etag; Account.synced = true; await Account.push(); }
      Account.synced = true;
    } catch (_) { /* offline: try again later */ } finally { Account.syncing = false; }
  },
  async push() {
    clearTimeout(Account.timer); Account.timer = null;
    if (!Account.user) return false;
    if (!Account.synced) { Account.sync(); return false; } // never write before we know what the cloud has
    const t = await Account.token(); if (!t) { if (Account.expired) Account.needSignIn(); return false; }
    const u = Account.user, headers = { 'X-Firebase-ETag': 'true' };
    if (u.etag) headers['if-match'] = u.etag;
    try {
      const r = await fetch(Account.url(t), { method: 'PUT', headers, body: JSON.stringify(JSON.stringify(Store.data)) });
      if (r.status === 412) { Account.synced = false; await Account.sync(); return false; } // another device saved first
      if (!r.ok) return false;
      u.etag = r.headers.get('ETag') || u.etag; u.dirty = false; Account.keep();
      return true;
    } catch (_) { return false; }
  },
  // every local save marks the device dirty and backs up to the cloud within a few seconds
  queue() {
    if (!Account.user) return;
    if (!Account.user.dirty) { Account.user.dirty = true; Account.keep(); }
    if (!Account.timer) Account.timer = setTimeout(() => Account.push(), 6000);
  },
  // the session can't be refreshed any more (password changed, account deleted): ask once per open
  needSignIn() {
    if (Account.asked || !Account.started) return;
    Account.asked = true;
    const email = Account.user && Account.user.email;
    modal(`<div class="center"><div class="intro-ic" style="margin:0 auto 10px;background:linear-gradient(135deg,#5b8cff,#2f5ef0)">${ico('lock', 26)}</div>
      <h2 class="d">Sign in again</h2><p>Your sign-in on this device ran out, so your progress isn't being backed up right now. Sign in to keep it safe.</p></div>
      <button class="btn primary big" id="si" style="width:100%">Sign in</button><button class="btn small" data-close style="margin:8px auto 0;display:block">Later</button>`, (bg) => {
      $('#si', bg).addEventListener('click', () => { bg.remove(); AuthScreen({ onDone: () => goTab('play'), onBack: () => goTab('play'), email }, 'in'); });
    }, 'sheet');
  },
  async signUp(email, pass, name) {
    if (/\+/.test(email.split('@')[0] || '')) throw new Error('Use your normal email address (without a + in it).');
    const j = await Account.call('signUp', { email, password: pass, returnSecureToken: true });
    Account.set(j);
    if (name) { Store.data.name = name.slice(0, 14); Store.save(); }
    Track.ev('signup');
    Account.synced = true; Account.user.dirty = true;
    await Account.push();
    Account.sendVerify().catch(() => {});
  },
  // EMAIL VERIFICATION. New accounts get a link by email. Until it's tapped, the account can play everything but
  // can't use codes, friend codes or the Transfer Market (people were making throwaway accounts with made-up emails,
  // using codes on them, then buying their own cards). The database rules check the same thing on the server
  // (auth.token.email_verified), so it can't be skipped by editing the app.
  claims() { try { const p = Account.user.token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(escape(atob(p)))); } catch (_) { return {}; } },
  verified: () => !!(Account.user && Account.claims().email_verified === true && !/\+/.test((Account.user.email || '').split('@')[0])),
  async sendVerify() {
    const t = await Account.token(); if (!t) throw new Error('Please sign in again first.');
    await Account.call('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken: t });
    Account.user.vsent = Date.now(); Account.keep();
  },
  // the token only says "verified" after it's refreshed, so force a refresh
  async recheck() { if (!Account.user) return false; Account.user.exp = 0; await Account.token(); return Account.verified(); },
  async signIn(email, pass) {
    const j = await Account.call('signInWithPassword', { email, password: pass, returnSecureToken: true });
    const same = Account.user && Account.user.uid === (j.localId || j.user_id);
    Account.set(j, same ? {} : { etag: null, dirty: false });
    Account.expired = false; Account.asked = false;
    const got = await Account.pull();
    if (!got) throw new Error('Signed in, but could not load your progress. Check your internet and try again.');
    const cloud = got.data, mine = Store.data.xp || 0;
    Account.user.etag = got.etag; Account.keep();
    if (!cloud) { Account.synced = true; Account.user.dirty = true; await Account.push(); return; }
    if (same || mine <= (cloud.xp || 0) || mine < 120) { Account.adopt(cloud, got.etag, 'Signed in. Your progress is loaded.'); Account.synced = true; return; }
    // this phone has more progress than the account (they played here as a guest): let them choose
    await new Promise((done) => modal(`<h2 class="d">Which progress do you want?</h2>
      <p>Your account is at <b>Level ${levelOf(cloud.xp || 0)}</b>. This phone has <b>Level ${levelOf(mine)}</b> from playing without signing in.</p>
      <div class="actions two"><button class="btn" id="kc">Account (Lv ${levelOf(cloud.xp || 0)})</button><button class="btn primary" id="kp">This phone (Lv ${levelOf(mine)})</button></div>
      <p class="mute" style="font-size:12px;margin-top:8px">The one you don't pick is replaced.</p>`, (bg) => {
      $('#kc', bg).addEventListener('click', () => { bg.remove(); Account.adopt(cloud, got.etag, 'Signed in. Your progress is loaded.'); Account.synced = true; done(); });
      $('#kp', bg).addEventListener('click', async () => { bg.remove(); Account.synced = true; Account.user.dirty = true; await Account.push(); done(); });
    }, 'sheet'));
  },
  reset: (email) => Account.call('sendOobCode', { requestType: 'PASSWORD_RESET', email }),
  async signOut() {
    if (Account.user.dirty && !(await Account.push())) { toast("Couldn't back up your latest progress. Check your internet and try again."); return; }
    Account.user = null; Account.keep();
    try { localStorage.removeItem(Store.key); } catch (_) {}
    location.reload();
  },
  async remove() {
    const t = await Account.token();
    if (!t) throw new Error('Please sign in again first.');
    await fetch(Account.url(t), { method: 'DELETE' }).catch(() => {});
    await Account.call('delete', { idToken: t });
    Account.user = null; Account.keep();
    try { localStorage.removeItem(Store.key); } catch (_) {}
    location.reload();
  },
};
// back up whenever the game saves, and when the app is closed or hidden
(function () {
  const save = Store.save;
  Store.save = function () { save.call(Store); Account.queue(); };
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); if (Account.timer) Account.push(); return; }
    // back after a while: another device may have played since
    if (Account.user && hiddenAt && Date.now() - hiddenAt > 30000) { Account.synced = false; Account.sync(); }
  });
  window.addEventListener('pagehide', () => { if (Account.timer) Account.push(); });
  window.addEventListener('online', () => { if (Account.user && Account.user.dirty) Account.push(); });
})();

// the sign-in screen (no tab bar: you can't get past it without an account)
// o: { onDone, onBack, reason } (reason = why we're asking, shown at the top)
function AuthScreen(o, mode) {
  if (typeof o === 'function') o = { onDone: o };
  o = o || {};
  const onDone = o.onDone || (() => goTab(App.tab || 'play'));
  mode = mode || 'up';
  const up = mode === 'up';
  const el = go(`
    ${o.onBack ? `<div class="topbar"><button class="icon-btn" id="aback">${ico('back', 20)}</button></div>` : ''}
    <div class="auth">
      ${o.reason ? `<div class="auth-why">${ico('lock', 16)} ${esc(o.reason)}</div>` : ''}
      <div class="auth-logo">${helmet('#2f5ef0', '#ffc531')}</div>
      <h1 class="d center" style="margin:6px 0 2px">CLUTCH</h1>
      <p class="mute center" style="font-weight:700;margin:0 0 18px">${up ? 'Create a free account to save your progress to the cloud. Play on any phone and never lose your cards.' : 'Welcome back. Sign in to pick up where you left off.'}</p>
      <div class="seg two" style="margin:0 0 14px"><button class="${up ? 'on' : ''}" data-m="up">Create account</button><button class="${up ? '' : 'on'}" data-m="in">Sign in</button></div>
      <form id="f" class="auth-form" autocomplete="on">
        ${up ? `<label>GM name<input class="field" id="nm" maxlength="14" autocomplete="nickname" value="${esc(Store.data.name || '')}" placeholder="What should we call you?"></label>` : ''}
        <label>Email<input class="field" id="em" type="email" autocomplete="${up ? 'off' : 'email'}" inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(o.email || '')}" required></label>
        <label>Password<input class="field" id="pw" type="password" autocapitalize="off" autocorrect="off" autocomplete="${up ? 'new-password' : 'current-password'}" minlength="6" required placeholder="${up ? 'At least 6 characters' : ''}"></label>
        <p class="auth-msg" id="msg"></p>
        <button class="btn primary big" id="go" type="submit">${up ? 'Create account' : 'Sign in'}</button>
        ${up ? '' : '<button class="btn small" id="forgot" type="button" style="margin-top:6px">Forgot password?</button>'}
      </form>
      <p class="mute center" style="font-size:11.5px;font-weight:600;margin-top:16px">We only use your email to sign you in and reset your password.</p>
    </div>`);
  $$('[data-m]', el).forEach((b) => b.addEventListener('click', () => AuthScreen(o, b.dataset.m)));
  const ab = $('#aback', el); if (ab) ab.addEventListener('click', o.onBack);
  const msg = (t, ok) => { const m = $('#msg', el); m.textContent = t || ''; m.style.color = ok ? 'var(--mint)' : 'var(--red)'; };
  $('#f', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    if (Account.busy) return;
    const em = $('#em', el).value.trim(), pw = $('#pw', el).value, nm = up ? $('#nm', el).value.trim() : '';
    if (up && !nm) { msg('Pick a GM name.'); return; }
    Account.busy = true; $('#go', el).disabled = true; msg('');
    try {
      if (up) await Account.signUp(em, pw, nm); else await Account.signIn(em, pw);
      Sfx.good(); toast(up ? 'Account created' : 'Signed in');
      onDone();
    } catch (err) { msg(err.message || 'Could not connect. Check your internet.'); Sfx.bad(); }
    Account.busy = false; const g = $('#go', el); if (g) g.disabled = false;
  });
  const fg = $('#forgot', el);
  if (fg) fg.addEventListener('click', async () => {
    const em = $('#em', el).value.trim();
    if (!em) { msg('Type your email above first.'); return; }
    try { await Account.reset(em); msg('Check your email for a reset link.', true); } catch (err) { msg(err.message); }
  });
  return el;
}

// the account box on the Me tab
function accountBox() {
  if (!Account.enabled()) return '';
  if (!Account.user) return `<div class="section-title">Account</div>
    <div class="acct-cta"><div class="mc-ic blue">${ico('user', 20)}</div><div class="grow"><b>Playing as a guest</b><small>Make a free account to back up your cards and coins, play on any phone, and use the Transfer Market.</small></div></div>
    <div class="actions two" style="margin-top:8px"><button class="btn primary" id="acUp">Create account</button><button class="btn" id="acIn">Sign in</button></div>`;
  return `<div class="section-title">Account</div>
    <div class="group"><div class="lrow" style="cursor:default"><div class="mc-ic blue">${ico('user', 20)}</div><div class="grow"><b>${esc(Account.user.email || '')}</b><small>Progress backed up to your account</small></div></div></div>
    <div class="actions two" style="margin-top:8px"><button class="btn" id="signout">Sign out</button><button class="btn" id="delacct" style="color:var(--red)">Delete account</button></div>`;
}
function wireAccountBox(el) {
  const back = () => goTab('me');
  const up = $('#acUp', el), inn = $('#acIn', el);
  if (up) up.addEventListener('click', () => AuthScreen({ onDone: back, onBack: back }, 'up'));
  if (inn) inn.addEventListener('click', () => AuthScreen({ onDone: back, onBack: back }, 'in'));
  const so = $('#signout', el), da = $('#delacct', el);
  if (so) so.addEventListener('click', () => modal(`<h2 class="d">Sign out?</h2><p>Your progress is saved to your account. Sign back in any time to get it back.</p><div class="actions two"><button class="btn" data-close>Cancel</button><button class="btn primary" id="ok">Sign out</button></div>`, (bg) => { $('#ok', bg).addEventListener('click', () => Account.signOut()); }));
  if (da) da.addEventListener('click', () => modal(`<h2 class="d">Delete your account?</h2><p>This permanently deletes your account and all your progress: cards, coins, records. It can't be undone.</p><p class="auth-msg" id="dm"></p><div class="actions two"><button class="btn" data-close>Keep it</button><button class="btn hot" id="ok">Delete forever</button></div>`, (bg) => {
    $('#ok', bg).addEventListener('click', async () => { try { await Account.remove(); } catch (err) { $('#dm', bg).textContent = err.message + ' Sign out and back in, then try again.'; } });
  }));
}

// some features need an account (the Transfer Market): guests are told why and offered sign-up right there
// account AND a verified email (codes, friend codes, Transfer Market)
function requireVerified(feature, then) {
  requireAccount(feature, async () => {
    if (Account.verified() || (await Account.recheck().catch(() => false))) { then(); return; }
    VerifySheet(feature, then);
  }, `To stop fake accounts, ${feature} need${/s$/.test(feature) ? '' : 's'} a free account with a verified email.`);
}
function VerifySheet(feature, then) {
  const u = Account.user, plus = /\+/.test((u.email || '').split('@')[0]);
  const bg = modal(`<div class="center"><div class="intro-ic" style="margin:0 auto 10px;background:linear-gradient(135deg,#5b8cff,#2f5ef0)">${ico('lock', 26)}</div>
    <h2 class="d">Verify your email</h2>
    ${plus ? `<p>Emails with a <b>+</b> in them can't be used for ${esc(feature)}. Make an account with your normal email address.</p>`
      : `<p>To use ${esc(feature)}, confirm your email. We sent a link to <b>${esc(u.email || '')}</b>. Tap it, then come back here.</p><p class="mute" style="font-size:12.5px;font-weight:700">Can't find it? Check your spam or junk folder.</p>`}</div>
    <p id="vmsg" class="center" style="font-weight:700;min-height:18px;margin:6px 0"></p>
    ${plus ? '' : `<button class="btn primary big" id="vok" style="width:100%">I've verified</button><button class="btn" id="vre" style="width:100%;margin-top:8px">Send the email again</button>`}
    <button class="btn small" data-close style="margin:8px auto 0;display:block">Later</button>`, null, 'sheet');
  if (plus) return;
  const msg = (t, ok) => { const m = $('#vmsg', bg); m.textContent = t; m.style.color = ok ? 'var(--mint)' : 'var(--red)'; };
  if (!u.vsent || Date.now() - u.vsent > 10 * 60e3) Account.sendVerify().catch((e) => msg(e.message));
  const done = async () => {
    if (!(await Account.recheck().catch(() => false))) return false;
    bg.remove(); document.removeEventListener('visibilitychange', onVis); Sfx.good(); toast('Email verified!'); Track.ev('verified'); then(); return true;
  };
  const onVis = () => { if (!document.hidden && document.body.contains(bg)) done(); };
  document.addEventListener('visibilitychange', onVis);
  $('#vok', bg).addEventListener('click', async () => { msg('Checking…', true); if (!(await done())) msg("Not verified yet. Tap the link in the email first."); });
  $('#vre', bg).addEventListener('click', async () => { try { await Account.sendVerify(); msg('Sent! Check your inbox (and spam).', true); } catch (e) { msg(e.message); } });
}
function requireAccount(feature, then, why) {
  if (!Account.enabled()) { toast(`${feature} is coming soon`); return; }
  if (Account.user) { then(); return; }
  const back = () => goTab(App.tab || 'play');
  modal(`<div class="center"><div class="intro-ic" style="margin:0 auto 10px;background:linear-gradient(135deg,#5b8cff,#2f5ef0)">${ico('lock', 26)}</div>
    <h2 class="d">Sign in to use the ${esc(feature)}</h2>
    <p>${why ? esc(why) : `The ${esc(feature)} trades with real players, so you need a free account.`} Your current cards and coins come with you.</p></div>
    <div class="actions two"><button class="btn" id="si">Sign in</button><button class="btn primary" id="su">Create account</button></div>
    <button class="btn small" data-close style="margin:8px auto 0;display:block">Not now</button>`, (bg) => {
    $('#su', bg).addEventListener('click', () => { bg.remove(); AuthScreen({ onDone: then, onBack: back, reason: why || `You need an account to use the ${feature}.` }, 'up'); });
    $('#si', bg).addEventListener('click', () => { bg.remove(); AuthScreen({ onDone: then, onBack: back, reason: why || `You need an account to use the ${feature}.` }, 'in'); });
  }, 'sheet');
}
// the gentle nudge: after a finished season, at most once every 3 days, never for signed-in players
function accountNudge() {
  if (!Account.enabled() || Account.user) return;
  const d = Store.data, now = Date.now();
  if (d.nudgeAt && now - d.nudgeAt < 3 * 864e5) return;
  if ((d.stats.played || 0) < 1) return;
  d.nudgeAt = now; Store.save();
  // a plain timeout: the results screen redraws right after, which would cancel later()
  setTimeout(() => modal(`<div class="center"><div class="intro-ic" style="margin:0 auto 10px;background:linear-gradient(135deg,#34d399,#10b981)">${ico('shield', 26)}</div>
    <h2 class="d">Don't lose your progress</h2>
    <p>Right now your cards and coins only live on this phone. A free account backs them up, lets you play on any phone, and unlocks the Transfer Market.</p></div>
    <button class="btn primary big" id="su" style="width:100%">Create free account</button>
    <button class="btn small" data-close style="margin:8px auto 0;display:block">Not now</button>`, (bg) => {
    $('#su', bg).addEventListener('click', () => { bg.remove(); AuthScreen({ onDone: () => goTab('play'), onBack: () => goTab('play') }, 'up'); });
  }, 'sheet'), 1200);
}
