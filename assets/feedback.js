/* hocambune Suggestions & Feedback (footer button + modal). Inserts into public.site_feedback only; nobody but the admin can read submissions. */
(function () {
  var openBtn = document.getElementById('fb-open');
  var modal = document.getElementById('fb-modal');
  if (!openBtn || !modal) return;
  var form = document.getElementById('fb-form');
  var status = document.getElementById('fb-status');
  var sendBtn = document.getElementById('fb-send');
  var stars = Array.prototype.slice.call(modal.querySelectorAll('.fb-star'));
  var rating = 0, lastFocus = null, closeTimer = null, busy = false;

  function say(msg, kind) {
    status.textContent = msg || '';
    status.hidden = !msg;
    status.className = 'fb-msg' + (kind ? ' fb-' + kind : '');
  }
  function paint(n) {
    stars.forEach(function (s) {
      var v = +s.getAttribute('data-v');
      s.classList.toggle('on', v <= n);
    });
  }
  function setRating(n, focus) {
    rating = n;
    stars.forEach(function (s) {
      var v = +s.getAttribute('data-v');
      s.setAttribute('aria-checked', v === n ? 'true' : 'false');
      s.tabIndex = (n ? v === n : v === 1) ? 0 : -1;
    });
    paint(n);
    if (focus && n) stars[n - 1].focus();
  }
  stars.forEach(function (s, i) {
    s.addEventListener('click', function () {
      var v = +s.getAttribute('data-v');
      setRating(rating === v ? 0 : v, false);
    });
    s.addEventListener('mouseenter', function () { paint(+s.getAttribute('data-v')); });
    s.addEventListener('keydown', function (ev) {
      var k = ev.key, n = rating || 0;
      if (k === 'ArrowRight' || k === 'ArrowUp') n = Math.min(5, n + 1);
      else if (k === 'ArrowLeft' || k === 'ArrowDown') n = Math.max(1, (n || 2) - 1);
      else if (k === 'Home') n = 1;
      else if (k === 'End') n = 5;
      else if (k === ' ' || k === 'Enter') { ev.preventDefault(); var v = +s.getAttribute('data-v'); setRating(rating === v ? 0 : v, false); return; }
      else if (k === 'Delete' || k === 'Backspace') { ev.preventDefault(); setRating(0, false); return; }
      else return;
      ev.preventDefault();
      setRating(n, true);
    });
  });
  modal.querySelector('.fb-stars').addEventListener('mouseleave', function () { paint(rating); });

  function prefill() {
    try {
      var keys = Object.keys(window.localStorage);
      for (var i = 0; i < keys.length; i++) {
        if (!/^sb-.*-auth-token$/.test(keys[i])) continue;
        var raw = localStorage.getItem(keys[i]) || '';
        if (raw.indexOf('base64-') === 0) { try { raw = atob(raw.slice(7).replace(/-/g, '+').replace(/_/g, '/')); } catch (e) { continue; } }
        var sess = JSON.parse(raw);
        var u = sess && (sess.user || (sess.currentSession && sess.currentSession.user));
        if (!u) continue;
        var m = u.user_metadata || {};
        var nm = m.full_name || m.name || '';
        if (nm && !form.elements.name.value) form.elements.name.value = String(nm).slice(0, 120);
        if (u.email && !form.elements.email.value) form.elements.email.value = String(u.email).slice(0, 160);
        return;
      }
    } catch (e) {}
  }
  function reset() {
    form.reset();
    setRating(0, false);
    say('');
  }
  function open() {
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    lastFocus = document.activeElement;
    reset();
    prefill();
    modal.hidden = false;
    document.documentElement.classList.add('fb-lock');
    setTimeout(function () { stars[0].focus(); }, 0);
  }
  function close() {
    if (modal.hidden) return;
    modal.hidden = true;
    document.documentElement.classList.remove('fb-lock');
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }
  openBtn.addEventListener('click', open);
  document.getElementById('fb-close').addEventListener('click', close);
  modal.addEventListener('click', function (ev) { if (ev.target === modal) close(); });
  document.addEventListener('keydown', function (ev) {
    if (modal.hidden) return;
    if (ev.key === 'Escape') { ev.preventDefault(); close(); }
    else if (ev.key === 'Tab') {
      var f = Array.prototype.filter.call(modal.querySelectorAll('button:not([disabled]),input,textarea'), function (x) { return x.tabIndex >= 0 && x.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
    }
  });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (busy) return;
    var msg = form.elements.message.value.trim();
    var email = form.elements.email.value.trim();
    if (msg.length < 3) { say('Please write your message (at least 3 characters).', 'err'); form.elements.message.focus(); return; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { say('Please enter a valid email address or leave it empty.', 'err'); form.elements.email.focus(); return; }
    var cfg = window.HOCAMBUNE_AUTH || {};
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) { say('Could not send right now. Please try again later.', 'err'); return; }
    busy = true; sendBtn.disabled = true;
    say('Sending…');
    fetch(cfg.SUPABASE_URL + '/rest/v1/site_feedback', {
      method: 'POST',
      headers: { 'apikey': cfg.SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + cfg.SUPABASE_ANON_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
      body: JSON.stringify({
        name: form.elements.name.value.trim().slice(0, 120) || null,
        email: email.slice(0, 160) || null,
        message: msg.slice(0, 2000),
        page_path: String(location.pathname || '/').slice(0, 200),
        rating: rating || null
      })
    }).then(function (r) {
      busy = false; sendBtn.disabled = false;
      if (!r.ok) { say('Could not send your suggestion. Please try again.', 'err'); return; }
      form.reset(); setRating(0, false);
      say('Thank you! Your suggestion has been sent.', 'ok');
      closeTimer = setTimeout(close, 2200);
    }, function () {
      busy = false; sendBtn.disabled = false;
      say('Connection problem. Please try again.', 'err');
    });
  });
})();

/* WEB-51: inline Suggestions card on Choose Your Grade (/teachers/, /students/). Same endpoint and payload as the #fb-form modal. */
(function () {
  var form = document.getElementById('fb-inline');
  if (!form) return;
  var status = document.getElementById('sg-status');
  var sendBtn = document.getElementById('sg-send');
  var stars = Array.prototype.slice.call(form.querySelectorAll('.sg-star'));
  var rating = 0, busy = false;
  function say(msg, kind) {
    status.textContent = msg || '';
    status.className = 'sg-status' + (kind ? ' sg-' + kind : '');
  }
  function paint(n) {
    stars.forEach(function (s) { s.classList.toggle('on', +s.getAttribute('data-v') <= n); });
  }
  function setRating(n, focus) {
    rating = n;
    stars.forEach(function (s) {
      var v = +s.getAttribute('data-v');
      s.setAttribute('aria-checked', v === n ? 'true' : 'false');
      s.tabIndex = (n ? v === n : v === 1) ? 0 : -1;
    });
    paint(n);
    if (focus && n) stars[n - 1].focus();
  }
  stars.forEach(function (s) {
    s.addEventListener('click', function () { var v = +s.getAttribute('data-v'); setRating(rating === v ? 0 : v, false); });
    s.addEventListener('mouseenter', function () { paint(+s.getAttribute('data-v')); });
    s.addEventListener('keydown', function (ev) {
      var k = ev.key, n = rating || 0;
      if (k === 'ArrowRight' || k === 'ArrowUp') n = Math.min(5, n + 1);
      else if (k === 'ArrowLeft' || k === 'ArrowDown') n = Math.max(1, (n || 2) - 1);
      else if (k === 'Home') n = 1;
      else if (k === 'End') n = 5;
      else if (k === ' ' || k === 'Enter') { ev.preventDefault(); var v = +s.getAttribute('data-v'); setRating(rating === v ? 0 : v, false); return; }
      else if (k === 'Delete' || k === 'Backspace') { ev.preventDefault(); setRating(0, false); return; }
      else return;
      ev.preventDefault();
      setRating(n, true);
    });
  });
  form.querySelector('.sg-stars').addEventListener('mouseleave', function () { paint(rating); });
  function who() {
    try {
      var keys = Object.keys(window.localStorage);
      for (var i = 0; i < keys.length; i++) {
        if (!/^sb-.*-auth-token$/.test(keys[i])) continue;
        var raw = localStorage.getItem(keys[i]) || '';
        if (raw.indexOf('base64-') === 0) { try { raw = atob(raw.slice(7).replace(/-/g, '+').replace(/_/g, '/')); } catch (e) { continue; } }
        var sess = JSON.parse(raw);
        var u = sess && (sess.user || (sess.currentSession && sess.currentSession.user));
        if (!u) continue;
        var m = u.user_metadata || {};
        return { name: String(m.full_name || m.name || '').slice(0, 120) || null, email: u.email ? String(u.email).slice(0, 160) : null };
      }
    } catch (e) {}
    return { name: null, email: null };
  }
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (busy) return;
    var msg = form.elements.message.value.trim();
    if (msg.length < 3) { say('Please write your message (at least 3 characters).', 'err'); form.elements.message.focus(); return; }
    var cfg = window.HOCAMBUNE_AUTH || {};
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) { say('Could not send right now. Please try again later.', 'err'); return; }
    var w = who();
    busy = true; sendBtn.disabled = true;
    say('Sending…');
    fetch(cfg.SUPABASE_URL + '/rest/v1/site_feedback', {
      method: 'POST',
      headers: { 'apikey': cfg.SUPABASE_ANON_KEY, 'Authorization': 'Bearer ' + cfg.SUPABASE_ANON_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
      body: JSON.stringify({
        name: w.name,
        email: w.email,
        message: msg.slice(0, 2000),
        page_path: String(location.pathname || '/').slice(0, 200),
        rating: rating || null
      })
    }).then(function (r) {
      busy = false; sendBtn.disabled = false;
      if (!r.ok) { say('Could not send your suggestion. Please try again.', 'err'); return; }
      form.reset(); setRating(0, false);
      say('Thank you! Your suggestion has been sent.', 'ok');
    }, function () {
      busy = false; sendBtn.disabled = false;
      say('Connection problem. Please try again.', 'err');
    });
  });
})();

/* Instagram phone widget: followers / following counts tick upward. */
(function () {
  var flw = document.querySelector('[data-ig-count="followers"]');
  var flg = document.querySelector('[data-ig-count="following"]');
  if (!flw && !flg) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  function tick(el, start, max, ms) {
    if (!el) return;
    var n = start;
    setInterval(function () {
      n = n >= max ? start : n + 1;
      el.textContent = String(n);
    }, ms);
  }
  tick(flw, 140, 999, 180);
  tick(flg, 0, 350, 420);
})();
