/* hocambune Supabase auth: Email/Password registration (/register/) + Google OAuth (/register/, /teachers/). */
(function () {
  var cfg = window.HOCAMBUNE_AUTH || {};
  var TEACHERS = window.location.origin + '/teachers/';
  var sb = null;
  if (cfg.ready && cfg.ready() && window.supabase && window.supabase.createClient) {
    try {
      sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
      });
    } catch (e) { sb = null; }
  }
  window.hocambuneTeacherGateClient = sb; /* WEB-55: shared client for the teachers gate */
  var ON_TEACHERS = /^\/teachers\//.test(window.location.pathname);

  function msgBox() { return document.querySelector('.reg-status') || document.querySelector('.si-msg'); }
  function say(text) { var m = msgBox(); if (!m) return; m.textContent = text; m.hidden = false; }
  function busy(on) {
    document.querySelectorAll('[data-auth="google"],[data-signin="google"],.reg-submit').forEach(function (b) { b.disabled = !!on; });
  }
  function friendly(err) {
    var t = ((err && (err.message || err.error_description)) || '').toLowerCase();
    if (!t) return 'Something went wrong. Please try again.';
    if (t.indexOf('provider is not enabled') >= 0 || t.indexOf('unsupported provider') >= 0) return 'Google sign-in is not available yet. Please register with email.';
    if (t.indexOf('already registered') >= 0 || t.indexOf('already been registered') >= 0) return 'This email is already registered. Please sign in.';
    if (t.indexOf('rate limit') >= 0 || t.indexOf('too many') >= 0) return 'Too many attempts. Please wait a few minutes and try again.';
    if (t.indexOf('password') >= 0 && t.indexOf('weak') >= 0) return 'Please choose a stronger password (at least 8 characters).';
    if (t.indexOf('invalid') >= 0 && t.indexOf('email') >= 0) return 'Please enter a valid email address.';
    if (t.indexOf('signups not allowed') >= 0 || t.indexOf('signup is disabled') >= 0) return 'Registration is currently closed.';
    if (t.indexOf('failed to fetch') >= 0 || t.indexOf('network') >= 0) return 'Connection problem. Please check your internet and try again.';
    return (err && err.message) || 'Something went wrong. Please try again.';
  }

  /* teacher_profiles: insert own row if missing; update only fields we actually know. */
  function saveProfile(user, extra) {
    if (!sb || !user) return Promise.resolve();
    extra = extra || {};
    var meta = user.user_metadata || {};
    return sb.from('teacher_profiles').select('id,is_revoked').eq('id', user.id).maybeSingle().then(function (r) {
      if (r.error) return r;
      if (r.data) {
        if (r.data.is_revoked === true) return { revoked: true };
        var patch = {};
        if (extra.full_name) patch.full_name = extra.full_name;
        if (extra.city) patch.city = extra.city;
        if (extra.country) patch.country = extra.country;
        if (extra.school_name) patch.school_name = extra.school_name;
        if (extra.levels && extra.levels.length) patch.school_levels = extra.levels;
        if (extra.terms) patch.accepted_terms_at = new Date().toISOString();
        if (!Object.keys(patch).length) return r;
        return sb.from('teacher_profiles').update(patch).eq('id', user.id);
      }
      /* WEB-55: merely signing in no longer creates a teacher registration.
         A new row is created only by the registration form, or by Google sign-in started on /register/. */
      var fromRegister = false;
      try { fromRegister = sessionStorage.getItem('hb_reg_google') === '1'; } catch (e) {}
      if (!extra.terms && !fromRegister) return { missing: true };
      var row = {
        id: user.id,
        full_name: extra.full_name || meta.full_name || meta.name || '',
        school_levels: (extra.levels && extra.levels.length) ? extra.levels : (Array.isArray(meta.school_levels) ? meta.school_levels : [])
      };
      if (extra.terms) row.accepted_terms_at = new Date().toISOString();
      var city = extra.city || meta.city, country = extra.country || meta.country, school = extra.school_name || meta.school_name;
      if (city) row.city = String(city).trim();
      if (country) row.country = String(country).trim();
      if (school) row.school_name = String(school).trim();
      return sb.from('teacher_profiles').insert(row);
    }).catch(function () { /* profile save must never block sign-in */ });
  }


  /* Logout must always succeed locally, even if the Supabase logout request fails or hangs. */
  function clearAuthStorage() {
    [window.localStorage, window.sessionStorage].forEach(function (st) {
      try {
        var keys = [];
        for (var i = 0; i < st.length; i++) keys.push(st.key(i));
        keys.forEach(function (k) {
          if (k && (/^sb-/.test(k) || k === 'hb_oauth_teachers' || k === 'hb_admin_skip' || k === 'hocambune_tgate_v2')) st.removeItem(k);
        });
      } catch (e) {}
    });
  }
  function signOutSafely() {
    clearAuthStorage();
    var p = Promise.resolve();
    if (sb) {
      try {
        var so = sb.auth.signOut({ scope: 'local' });
        p = Promise.race([Promise.resolve(so).catch(function () {}), new Promise(function (res) { setTimeout(res, 800); })]);
      } catch (e) {}
    }
    return p.then(function () { clearAuthStorage(); }, function () { clearAuthStorage(); });
  }
  /* Canceled membership: sign out locally and show an inline message. */
  var REVOKED_MSG = 'Your teacher membership has been canceled.';
  function isRevoked(res) { return !!(res && res.revoked === true); }
  function rejectRevoked() {
    if (ON_TEACHERS) return Promise.resolve(); /* WEB-55: the gate shows the inactive message and Sign out */
    return signOutSafely().then(function () { showSignedOut(); busy(false); say(REVOKED_MSG); });
  }

  /* Google: used by register.js (data-auth) and by the teachers page button (data-signin). */
  function nextDest() {
    var n = '';
    try { n = new URLSearchParams(window.location.search).get('next') || ''; } catch (e) {}
    if (!/^\/teachers\//.test(n) || n.indexOf('//') >= 0 || n.indexOf('..') >= 0 || n.indexOf('\\') >= 0) return TEACHERS;
    return window.location.origin + n;
  }
  window.hocambuneNextDest = nextDest;
  window.hocambuneGoogleSignIn = function (redirectTo) {
    if (!sb) { say('Sign-in is not available right now. Please try again later.'); return; }
    busy(true);
    var dest = TEACHERS;
    if (typeof redirectTo === 'string' && redirectTo.indexOf(window.location.origin + '/teachers/') === 0) dest = redirectTo;
    try {
      if (signin) sessionStorage.setItem('hb_oauth_teachers', '1');
      if (/^\/register\//.test(window.location.pathname)) sessionStorage.setItem('hb_reg_google', '1');
      if (/^\/register\//.test(window.location.pathname)) { var nd = nextDest(); if (nd !== TEACHERS) sessionStorage.setItem('hb_gate_next', nd.slice(window.location.origin.length)); }
    } catch (e) {}
    sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: dest, queryParams: { prompt: 'select_account' } } }).then(function (res) {
      if (res && res.error) { busy(false); say(friendly(res.error)); }
    }).catch(function (err) { busy(false); say(friendly(err)); });
  };

  /* Email/Password registration: called by register.js after its field validation. */
  window.hocambuneRegister = function (data) {
    if (!sb) { say('Registration is not available right now. Please try again later.'); return; }
    data = data || {};
    data.full_name = String(data.full_name || '').trim();
    data.city = String(data.city || '').trim();
    data.country = String(data.country || '').trim();
    data.school_name = String(data.school_name || '').trim();
    if (!data.full_name || !data.city || !data.country || !data.school_name) {
      say('Please fill in your full name, country, city and school name.'); return;
    }
    busy(true);
    sb.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: { full_name: data.full_name, school_levels: data.levels, accepted_terms: true, city: data.city, country: data.country, school_name: data.school_name },
        emailRedirectTo: 'https://hocambune.com/teachers/'
      }
    }).then(function (res) {
      if (res.error) { busy(false); say(friendly(res.error)); return; }
      var d = res.data || {};
      if (d.user && Array.isArray(d.user.identities) && d.user.identities.length === 0) {
        busy(false); say('This email is already registered. Please sign in.'); return;
      }
      if (d.session && d.user) {
        return saveProfile(d.user, { full_name: data.full_name, levels: data.levels, terms: true, city: data.city, country: data.country, school_name: data.school_name }).then(function (r) {
          if (isRevoked(r)) return rejectRevoked();
          window.location.href = nextDest();
        });
      }
      busy(false);
      say('Check your email to confirm your account.');
      var form = document.getElementById('reg-form');
      if (form && form.elements.password) form.elements.password.value = '';
    }).catch(function (err) { busy(false); say(friendly(err)); });
  };

  /* WEB-55: /register/ — a Google user who is signed in but has no teacher_profiles row completes registration here. */
  window.hocambuneCompleteRegistration = function (data) {
    if (!sb) { say('Registration is not available right now. Please try again later.'); return Promise.resolve(false); }
    return sb.auth.getSession().then(function (res) {
      var session = res && res.data && res.data.session;
      if (!session) return false;
      data = data || {};
      busy(true);
      try { sessionStorage.setItem('hb_reg_google', '1'); } catch (e) {}
      return saveProfile(session.user, { full_name: data.full_name, levels: data.levels, terms: true, city: data.city, country: data.country, school_name: data.school_name, register: true }).then(function (r) {
        try { sessionStorage.removeItem('hb_reg_google'); } catch (e) {}
        if (isRevoked(r)) { busy(false); say(REVOKED_MSG); return true; }
        if (r && r.error) { busy(false); say(friendly(r.error)); return true; }
        window.location.href = nextDest();
        return true;
      });
    }).catch(function () { return false; });
  };

  /* Teachers page: Google button + signed-in state. */
  var signin = document.querySelector('.signin');
  if (signin) {
    signin.querySelectorAll('[data-signin]').forEach(function (b) {
      b.addEventListener('click', function () {
        var m = signin.querySelector('.si-msg');
        if (sb) { window.hocambuneGoogleSignIn(); return; }
        if (m) m.hidden = false;
      });
    });
  }

  function showSignedIn(session) {
    if (!signin) return;
    /* Already showing the signed-in state: keep it (and its admin buttons) instead of rebuilding. */
    if (signin.querySelector('.si-signed')) {
      var m0 = signin.querySelector('.si-msg');
      if (m0) m0.hidden = true;
      addAdminButtons();
      return;
    }
    var btns = signin.querySelector('.si-btns');
    if (btns) btns.hidden = true;
    var old = signin.querySelector('.si-signed');
    if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.className = 'si-btns si-signed';
    var who = document.createElement('span');
    who.className = 'si-who';
    var meta = (session.user && session.user.user_metadata) || {};
    who.textContent = (meta.full_name || meta.name || (session.user && session.user.email) || 'Teacher');
    who.style.cssText = 'font:600 14px Poppins,sans-serif;color:#1B2266;align-self:center;max-width:175px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
    var out = document.createElement('button');
    out.type = 'button';
    out.className = 'rbtn si-logout';
    out.textContent = 'Log out';
    out.style.cssText = 'white-space:nowrap;flex-shrink:0';
    out.addEventListener('click', function () {
      out.disabled = true;
      signOutSafely().then(function () { window.location.replace(TEACHERS); });
    });
    wrap.appendChild(who);
    wrap.appendChild(out);
    signin.appendChild(wrap);
    var m = signin.querySelector('.si-msg');
    if (m) m.hidden = true;
    addAdminButtons();
  }

  /* Admin: RLS on admin_users returns a row only for admins. Shows two entry buttons: Main Menu and Admin Stats. */
  var adminChecked = false, adminOK = false;
  function addAdminButtons() {
    if (!adminOK || !signin) return;
    var wrap = signin.querySelector('.si-signed');
    if (!wrap || wrap.querySelector('.si-admin')) return;
    var home = document.createElement('a');
    home.className = 'rbtn si-home';
    home.href = '../';
    home.textContent = 'Main Menu';
    home.style.cssText = 'background:#D9F7E8;color:#141B5C;text-decoration:none;white-space:nowrap;flex-shrink:0';
    var a = document.createElement('a');
    a.className = 'rbtn si-admin';
    a.href = '../admin/';
    a.textContent = 'Admin Stats';
    a.style.cssText = 'background:#FFC93C;color:#141B5C;text-decoration:none;white-space:nowrap;flex-shrink:0';
    var out = wrap.querySelector('.si-logout');
    wrap.insertBefore(home, out || null);
    wrap.insertBefore(a, out || null);
  }
  function checkAdmin(session) {
    if (!signin || !sb || !session) return;
    if (adminOK) { addAdminButtons(); return; }
    if (adminChecked) return;
    adminChecked = true;
    try { sessionStorage.removeItem('hb_oauth_teachers'); sessionStorage.removeItem('hb_admin_skip'); } catch (e) {}
    sb.from('admin_users').select('email').limit(1).then(function (r) {
      if (r.error) { adminChecked = false; return; }
      if (!r.data || !r.data.length) return;
      adminOK = true;
      addAdminButtons();
    }).catch(function () { adminChecked = false; });
  }

  function showSignedOut() {
    if (!signin) return;
    var btns = signin.querySelector('.si-btns:not(.si-signed)');
    if (btns) btns.hidden = false;
    var s = signin.querySelector('.si-signed');
    if (s) s.remove();
  }

  /* OAuth / email-link errors come back in the URL (?error=... or #error=...). */
  function urlError() {
    var q = new URLSearchParams(window.location.search);
    var h = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
    var code = q.get('error_code') || h.get('error_code') || q.get('error') || h.get('error');
    if (!code) return '';
    var desc = q.get('error_description') || h.get('error_description') || '';
    try { history.replaceState(null, '', window.location.pathname); } catch (e) {}
    if (/access_denied/i.test(code)) return 'Google sign-in was cancelled.';
    return friendly({ message: desc || code });
  }

  if (sb) {
    var uerr = urlError();
    sb.auth.getSession().then(function (res) {
      var session = res && res.data && res.data.session;
      if (uerr && !session) say(uerr);
      if (!session) { try { sessionStorage.removeItem('hb_oauth_teachers'); } catch (e) {} return; }
      var meta = session.user.user_metadata || {};
      return saveProfile(session.user, { terms: meta.accepted_terms === true, city: meta.city, country: meta.country, school_name: meta.school_name }).then(function (r) {
        if (isRevoked(r)) return rejectRevoked();
        showSignedIn(session); checkAdmin(session);
      });
    }).catch(function () { if (uerr) say(uerr); });
    sb.auth.onAuthStateChange(function (ev, session) {
      if (ev === 'SIGNED_OUT') showSignedOut();
      else if (ev === 'SIGNED_IN' && session) {
        sb.from('teacher_profiles').select('is_revoked').eq('id', session.user.id).maybeSingle().then(function (r) {
          if (r && r.data && r.data.is_revoked === true) { rejectRevoked(); return; }
          showSignedIn(session); checkAdmin(session);
        }, function () { showSignedIn(session); checkAdmin(session); });
      }
    });
  } else if (signin) {
    var e2 = urlError();
    if (e2) say(e2);
  }
})();
