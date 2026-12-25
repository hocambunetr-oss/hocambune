/* WEB-55: Teachers registration gate. Runs on every /teachers/** page.
   Locked before paint (inline <style> in <head> hides body until html.tgate-ok).
   Unlocks only when Supabase confirms a session AND (admin via admin_users OR active teacher_profiles row).
   Fails CLOSED on any error. */
(function () {
  var html = document.documentElement;
  var gate = document.getElementById('tgate');
  if (!gate) return;
  var here = window.location.pathname + (window.location.search || '');
  var decided = false;

  function show(state, msg) {
    decided = true;
    html.classList.remove('tgate-ok');
    gate.setAttribute('data-state', state);
    var m = gate.querySelector('.tgate-msg');
    if (m) { m.textContent = msg || ''; m.hidden = !msg; }
    gate.hidden = false;
  }
  function unlock() {
    decided = true;
    gate.hidden = true;
    html.classList.add('tgate-ok');
    try {
      var nx = sessionStorage.getItem('hb_gate_next');
      if (nx) {
        sessionStorage.removeItem('hb_gate_next');
        if (/^\/teachers\//.test(nx) && nx.indexOf('//') < 0 && nx !== window.location.pathname) window.location.replace(nx);
      }
    } catch (e) {}
  }
  function fail(msg) { show('error', msg || 'We could not check your teacher access. Please check your connection and try again.'); }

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

  function clearAuthStorage() {
    [window.localStorage, window.sessionStorage].forEach(function (st) {
      try {
        var keys = [];
        for (var i = 0; i < st.length; i++) keys.push(st.key(i));
        keys.forEach(function (k) { if (k && (/^sb-/.test(k) || k === 'hb_oauth_teachers' || k === 'hb_admin_skip' || k === 'hb_gate_next' || k === 'hb_reg_google')) st.removeItem(k); });
      } catch (e) {}
    });
  }
  var sb = null;
  gate.querySelector('.tgate-signout').addEventListener('click', function () {
    this.disabled = true;
    var p = Promise.resolve();
    try { if (sb) p = Promise.race([Promise.resolve(sb.auth.signOut({ scope: 'local' })).catch(function () {}), new Promise(function (r) { setTimeout(r, 800); })]); } catch (e) {}
    p.then(function () { clearAuthStorage(); window.location.replace(window.location.pathname); }, function () { clearAuthStorage(); window.location.replace(window.location.pathname); });
  });

  /* Safety net: never stay blank forever, never open on timeout. */
  setTimeout(function () { if (!decided) fail('Checking your teacher access is taking too long. Please try again.'); }, 12000);

  function start() {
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
      if (!session || !session.user) { show('anon'); return; }
      var uid = session.user.id;
      return sb.from('admin_users').select('email').limit(1).then(function (a) {
        if (a && !a.error && a.data && a.data.length) { unlock(); return; }
        return sb.from('teacher_profiles').select('id,is_revoked').eq('id', uid).maybeSingle().then(function (r) {
          if (!r || r.error) { fail(); return; }
          if (!r.data) {
            decided = true;
            var nx = window.location.pathname;
            try { nx = sessionStorage.getItem('hb_gate_next') || nx; } catch (e) {}
            window.location.replace('/register/?next=' + encodeURIComponent(safeNext(nx)));
            return;
          }
          if (r.data.is_revoked === true) { show('inactive'); return; }
          unlock();
        });
      });
    }).catch(function () { fail(); });

    sb.auth.onAuthStateChange(function (ev) {
      if (ev === 'SIGNED_OUT' && html.classList.contains('tgate-ok')) { html.classList.remove('tgate-ok'); window.location.reload(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
