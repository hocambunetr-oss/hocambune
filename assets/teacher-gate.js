/* WEB-55 v2: Teachers registration gate.
   /teachers/ (Choose Your Grade): page is always visible. Until an active registered teacher (or admin)
   is confirmed, html.tgate-entry-locked blocks grade buttons (2..12) and section tabs (Unit Packs, Games, Exams)
   and a click opens a small dismissible sign-in modal. Home, Back, logo, Instagram and Suggestions keep working.
   /teachers/** subpages: content hidden before paint until html.tgate-ok. A verified teacher is cached in
   sessionStorage (hocambune_tgate_v2) so the inline <head> script adds tgate-ok before first paint on the next
   page (no flash). The async Supabase check still runs on every load and locks again if access is gone.
   Fails CLOSED on any error. */
(function () {
  var html = document.documentElement;
  var gate = document.getElementById('tgate');
  if (!gate) return;
  var ENTRY = html.classList.contains('tgate-entry');
  var KEY = 'hocambune_tgate_v2';
  var TOK = 'sb-ogayiyypyljdswjfrncu-auth-token';
  var TTL = 15 * 60 * 1000;
  var here = window.location.pathname + (window.location.search || '');
  var decided = false, state = 'checking', lastFocus = null, modalOpen = false;
  var sb = null;

  function clearCache() { try { sessionStorage.removeItem(KEY); } catch (e) {} }
  function readToken() {
    try {
      var raw = localStorage.getItem(TOK);
      if (!raw) return null;
      if (raw.indexOf('base64-') === 0) raw = atob(raw.slice(7).replace(/-/g, '+').replace(/_/g, '/'));
      return JSON.parse(raw);
    } catch (e) { return null; }
  }
  function saveCache(uid, expiresAt) {
    try {
      var exp = Date.now() + TTL;
      if (expiresAt) exp = Math.min(exp, expiresAt * 1000);
      sessionStorage.setItem(KEY, JSON.stringify({ uid: uid, exp: exp }));
    } catch (e) {}
  }

  /* ---------- entry page: lock grade buttons + section tabs ---------- */
  var LOCK_SEL = 'a.gnum, .top nav a[data-sec]';
  function lockTargets() { return [].slice.call(document.querySelectorAll(LOCK_SEL)); }
  function setEntryLock(on) {
    if (!ENTRY) return;
    if (on) html.classList.add('tgate-entry-locked'); else html.classList.remove('tgate-entry-locked');
    lockTargets().forEach(function (a) {
      if (on) {
        if (!a.hasAttribute('data-tgate-lock')) {
          a.setAttribute('data-tgate-lock', '1');
          a.setAttribute('data-tgate-prev', a.hasAttribute('aria-disabled') ? a.getAttribute('aria-disabled') : '');
        }
        a.setAttribute('aria-disabled', 'true');
      } else if (a.hasAttribute('data-tgate-lock')) {
        var prev = a.getAttribute('data-tgate-prev');
        a.removeAttribute('data-tgate-lock');
        a.removeAttribute('data-tgate-prev');
        if (prev) a.setAttribute('aria-disabled', prev); else a.removeAttribute('aria-disabled');
      }
    });
  }
  function lockedTarget(t) {
    if (!ENTRY || !html.classList.contains('tgate-entry-locked') || !t || !t.closest) return null;
    return t.closest(LOCK_SEL);
  }
  function intercept(e) {
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
    if (e.type === 'click' && (e.button !== undefined && e.button !== 0) && e.button !== 1) return;
    var a = lockedTarget(e.target);
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    openModal(a);
  }
  if (ENTRY) {
    document.addEventListener('click', intercept, true);
    document.addEventListener('auxclick', intercept, true);
    document.addEventListener('keydown', intercept, true);
  }

  /* ---------- gate / modal display ---------- */
  function setPane(st) {
    state = st;
    gate.setAttribute('data-state', st);
  }
  function showGate(st, msg) { /* subpages: full gate card */
    decided = true;
    html.classList.remove('tgate-ok');
    setPane(st);
    var m = gate.querySelector('.tgate-msg');
    if (m) { m.textContent = msg || ''; m.hidden = !msg; }
    html.classList.remove('tgate-checking');
    html.classList.add('tgate-show');
    gate.hidden = false;
  }
  function openModal(from) {
    if (!ENTRY) return;
    if (state === 'ok') return;
    lastFocus = from || document.activeElement;
    modalOpen = true;
    gate.hidden = false;
    html.classList.add('tgate-modal-open');
    var card = gate.querySelector('.tgate-card');
    var btn = gate.querySelector('.tgate-x');
    var pane = gate.querySelector('.tgate-' + state + ' .gbtn');
    try { (pane || btn || card).focus({ preventScroll: true }); } catch (e) {}
  }
  function closeModal() {
    if (!ENTRY || !modalOpen) return;
    modalOpen = false;
    html.classList.remove('tgate-modal-open');
    gate.hidden = true;
    try { if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); } catch (e) {}
  }
  function unlock() {
    decided = true;
    if (ENTRY) {
      closeModal();
      setEntryLock(false);
      gate.hidden = true;
      html.classList.remove('tgate-modal-open');
    } else {
      html.classList.remove('tgate-show', 'tgate-checking');
      gate.hidden = true;
    }
    html.classList.add('tgate-ok');
    state = 'ok';
    try {
      var nx = sessionStorage.getItem('hb_gate_next');
      if (nx) {
        sessionStorage.removeItem('hb_gate_next');
        if (/^\/teachers\//.test(nx) && nx.indexOf('//') < 0 && nx !== window.location.pathname) window.location.replace(nx);
      }
    } catch (e) {}
  }
  function deny(st, msg) {
    clearCache();
    html.classList.remove('tgate-ok');
    if (ENTRY) {
      decided = true;
      setPane(st);
      var m = gate.querySelector('.tgate-msg');
      if (m) { m.textContent = msg || ''; m.hidden = !msg; }
      setEntryLock(true);
      if (modalOpen) openModal(lastFocus);
    } else {
      showGate(st, msg);
    }
  }
  function fail(msg) { deny('error', msg || 'We could not check your teacher access. Please check your connection and try again.'); }

  function safeNext(p) {
    return (typeof p === 'string' && /^\/teachers\//.test(p) && p.indexOf('//') < 0 && p.indexOf('..') < 0) ? p : '/teachers/';
  }

  gate.querySelector('.tgate-google').addEventListener('click', function () {
    var b = this;
    if (!window.hocambuneGoogleSignIn) { fail('Sign-in could not load. Please check your connection and reload the page.'); return; }
    try { sessionStorage.setItem('hb_gate_next', safeNext(here)); sessionStorage.removeItem('hb_reg_google'); } catch (e) {}
    b.disabled = true;
    window.hocambuneGoogleSignIn(window.location.origin + window.location.pathname);
  });
  gate.querySelector('.tgate-retry').addEventListener('click', function () { window.location.reload(); });
  var x = gate.querySelector('.tgate-x');
  if (x) x.addEventListener('click', closeModal);
  var x2 = gate.querySelector('.tgate-close');
  if (x2) x2.addEventListener('click', closeModal);
  gate.addEventListener('click', function (e) { if (e.target === gate) closeModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

  function clearAuthStorage() {
    clearCache();
    [window.localStorage, window.sessionStorage].forEach(function (st) {
      try {
        var keys = [];
        for (var i = 0; i < st.length; i++) keys.push(st.key(i));
        keys.forEach(function (k) { if (k && (/^sb-/.test(k) || k === 'hb_oauth_teachers' || k === 'hb_admin_skip' || k === 'hb_gate_next' || k === 'hb_reg_google')) st.removeItem(k); });
      } catch (e) {}
    });
  }
  gate.querySelector('.tgate-signout').addEventListener('click', function () {
    this.disabled = true;
    var p = Promise.resolve();
    try { if (sb) p = Promise.race([Promise.resolve(sb.auth.signOut({ scope: 'local' })).catch(function () {}), new Promise(function (r) { setTimeout(r, 800); })]); } catch (e) {}
    p.then(function () { clearAuthStorage(); window.location.replace(window.location.pathname); }, function () { clearAuthStorage(); window.location.replace(window.location.pathname); });
  });

  /* Safety net: never stay blank forever, never open on timeout. */
  setTimeout(function () { if (!decided) fail('Checking your teacher access is taking too long. Please try again.'); }, 12000);

  function start() {
    if (ENTRY) setEntryLock(!html.classList.contains('tgate-ok'));
    var cfg = window.HOCAMBUNE_AUTH || {};
    if (!(cfg.ready && cfg.ready() && window.supabase && window.supabase.createClient)) { fail('Sign-in could not load. Please check your connection and reload the page.'); return; }
    try {
      sb = window.hocambuneTeacherGateClient || window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
      });
      window.hocambuneTeacherGateClient = sb;
    } catch (e) { sb = null; }
    if (!sb) { fail('Sign-in could not load. Please reload the page.'); return; }

    sb.auth.getSession().then(function (res) {
      if (res && res.error) { fail(); return; }
      var session = res && res.data && res.data.session;
      if (!session || !session.user) { deny('anon'); return; }
      var uid = session.user.id;
      return sb.from('admin_users').select('email').limit(1).then(function (a) {
        if (a && !a.error && a.data && a.data.length) { saveCache(uid, session.expires_at); unlock(); return; }
        return sb.from('teacher_profiles').select('id,is_revoked').eq('id', uid).maybeSingle().then(function (r) {
          if (!r || r.error) { fail(); return; }
          if (!r.data) {
            clearCache();
            if (ENTRY) { deny('unreg'); return; }
            decided = true;
            var nx = window.location.pathname;
            try { nx = sessionStorage.getItem('hb_gate_next') || nx; } catch (e) {}
            window.location.replace('/register/?next=' + encodeURIComponent(safeNext(nx)));
            return;
          }
          if (r.data.is_revoked === true) { deny('inactive'); return; }
          saveCache(uid, session.expires_at);
          unlock();
        });
      });
    }).catch(function () { fail(); });

    sb.auth.onAuthStateChange(function (ev) {
      if (ev === 'SIGNED_OUT') {
        clearCache();
        if (html.classList.contains('tgate-ok')) { html.classList.remove('tgate-ok'); window.location.reload(); }
      }
    });
  }

  if (ENTRY) {
    document.addEventListener('tgate-open', function () { html.classList.remove('tgate-pending-open'); openModal(lockedTarget(document.activeElement) || document.activeElement); });
  }
  function boot() {
    start();
    if (ENTRY && html.classList.contains('tgate-pending-open')) { html.classList.remove('tgate-pending-open'); if (state !== 'ok') openModal(null); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
