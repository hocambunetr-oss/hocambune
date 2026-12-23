/* hocambune Admin Dashboard (/admin/). English UI. Admin check = RLS on public.admin_users + get_admin_stats RPC. */
(function () {
  var cfg = window.HOCAMBUNE_AUTH || {};
  var sb = null;
  if (cfg.ready && cfg.ready() && window.supabase && window.supabase.createClient) {
    try {
      sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
      });
    } catch (e) { sb = null; }
  }
  var ADMIN_URL = window.location.origin + '/admin/';
  var $ = function (id) { return document.getElementById(id); };
  var views = ['v-loading', 'v-signin', 'v-denied', 'v-dash'];
  var days = 30;
  var busyLoad = false;

  function show(id) {
    views.forEach(function (v) { $(v).hidden = v !== id; });
    $('a-bar-actions').hidden = id !== 'v-dash';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return (Number(n) || 0).toLocaleString('en-US'); }
  function fmtDate(iso) {
    try { return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Istanbul' }); }
    catch (e) { return ''; }
  }
  function title(s) { s = String(s || '').trim(); return s ? s.replace(/\b\w/g, function (c) { return c.toUpperCase(); }) : 'Teacher'; }

  function fileLabel(path, label) {
    var f = String(path || '').split('/').pop().replace(/\.(pdf|html)$/i, '');
    if (label && label.indexOf('·') > 0) return label.split('·').slice(0, 2).join('·').trim();
    return (label && label.length < 40 ? label : f) || path;
  }

  function render(d) {
    var t = d.totals || {};
    $('k-today').textContent = num(t.today_views);
    $('k-period').textContent = num(t.period_views);
    $('k-files').textContent = num(t.period_file_clicks);
    $('k-teachers').textContent = num(t.registered_teachers);
    $('k-period-sub').textContent = days === 7 ? 'Last 7 days' : days === 30 ? 'Last 30 days' : 'All time';
    $('k-files-sub').textContent = $('k-period-sub').textContent + ' · ' + num(t.all_time_file_clicks) + ' all time';
    $('a-who').textContent = d.admin_email || '';

    var daily = d.daily || [];
    var max = Math.max(1, daily.reduce(function (m, x) { return Math.max(m, x.views || 0, x.clicks || 0); }, 0));
    $('a-chart').innerHTML = daily.map(function (x) {
      var dt = new Date(x.day + 'T12:00:00Z');
      var lab = dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
      var hv = Math.round(((x.views || 0) / max) * 100), hc = Math.round(((x.clicks || 0) / max) * 100);
      return '<div class="a-day" title="' + esc(lab) + ': ' + num(x.views) + ' views, ' + num(x.clicks) + ' file opens">' +
        '<div class="a-bars"><i class="v" style="height:' + hv + '%"></i><i class="c" style="height:' + hc + '%"></i></div>' +
        '<span>' + esc(String(dt.getUTCDate())) + '<br>' + esc(dt.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })) + '</span></div>';
    }).join('');
    $('a-chart-max').textContent = 'max ' + num(max);

    function rows(list, kind, empty) {
      if (!list || !list.length) return '<tr><td class="a-empty" colspan="3">' + empty + '</td></tr>';
      return list.map(kind === 'files' ? function (x, i) {
        return '<tr><td class="a-rank">' + (i + 1) + '</td><td class="a-name" title="' + esc(x.path) + '"><b>' + esc(fileLabel(x.path, x.label)) + '</b><small>' + esc(x.path) + '</small></td><td class="a-num">' + num(x.clicks) + '</td></tr>';
      } : function (x, i) {
        return '<tr><td class="a-rank">' + (i + 1) + '</td><td class="a-name" title="' + esc(x.path) + '">' + esc(x.path) + '</td><td class="a-num">' + num(x.views) + '</td></tr>';
      }).join('');
    }
    $('t-pages').innerHTML = rows(d.top_pages, 'pages', 'No page views yet.');
    $('t-files').innerHTML = rows(d.top_files, 'files', 'No file or game opens yet.');
    var rt = d.recent_teachers || [];
    $('l-teachers').innerHTML = rt.length ? rt.map(function (x) {
      return '<li><span>' + esc(title(x.full_name)) + '</span><time>' + esc(fmtDate(x.created_at)) + '</time></li>';
    }).join('') : '<li class="a-empty">No registered teachers yet.</li>';
  }

  function load() {
    if (busyLoad) return;
    busyLoad = true;
    $('a-refresh').disabled = true;
    sb.rpc('get_admin_stats', { days: days }).then(function (r) {
      busyLoad = false;
      $('a-refresh').disabled = false;
      if (r.error) {
        if (/forbidden/i.test(r.error.message || '')) { show('v-denied'); return; }
        $('a-err').textContent = 'Could not load statistics. Please press Refresh.';
        $('a-err').hidden = false;
        return;
      }
      $('a-err').hidden = true;
      render(r.data || {});
      show('v-dash');
    }, function () {
      busyLoad = false;
      $('a-refresh').disabled = false;
      $('a-err').textContent = 'Connection problem. Please press Refresh.';
      $('a-err').hidden = false;
    });
  }

  function route(session) {
    if (!session || !session.user) { show('v-signin'); return; }
    $('d-email').textContent = session.user.email || '';
    sb.from('admin_users').select('email').limit(1).then(function (r) {
      if (!r.error && r.data && r.data.length) { load(); }
      else { show('v-denied'); }
    }, function () { show('v-denied'); });
  }


  /* Logout must always succeed locally, even if the Supabase logout request fails or hangs. */
  function clearAuthStorage() {
    [window.localStorage, window.sessionStorage].forEach(function (st) {
      try {
        var keys = [];
        for (var i = 0; i < st.length; i++) keys.push(st.key(i));
        keys.forEach(function (k) {
          if (k && (/^sb-/.test(k) || k === 'hb_oauth_teachers' || k === 'hb_admin_skip')) st.removeItem(k);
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
  $('a-google').addEventListener('click', function () {
    if (!sb) { $('s-msg').textContent = 'Sign-in is not available right now.'; $('s-msg').hidden = false; return; }
    $('a-google').disabled = true;
    sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: ADMIN_URL, queryParams: { prompt: 'select_account' } } }).then(function (r) {
      if (r && r.error) { $('a-google').disabled = false; $('s-msg').textContent = r.error.message; $('s-msg').hidden = false; }
    });
  });
  document.querySelectorAll('[data-logout]').forEach(function (b) {
    b.addEventListener('click', function () {
      b.disabled = true;
      signOutSafely().then(function () { window.location.replace(window.location.origin + '/'); });
    });
  });
  document.querySelectorAll('[data-days]').forEach(function (b) {
    b.addEventListener('click', function () {
      days = parseInt(b.getAttribute('data-days'), 10);
      document.querySelectorAll('[data-days]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      load();
    });
  });
  /* Registered Teachers list (admin-only RPC get_admin_teachers). */
  var modal = $('m-teachers');
  var modalReturn = null;
  var modalSeq = 0;
  function fmtDateTime(iso) {
    try {
      return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });
    } catch (e) { return ''; }
  }
  function teachersMsg(text, retry) {
    $('m-teachers-count').hidden = true;
    $('t-all-teachers').innerHTML = '<tr><td class="a-empty" colspan="4">' + esc(text) +
      (retry ? ' <button type="button" class="a-pill" id="m-teachers-retry">Try again</button>' : '') + '</td></tr>';
    var rb = $('m-teachers-retry');
    if (rb) rb.addEventListener('click', loadTeachers);
  }
  function loadTeachers() {
    var seq = ++modalSeq;
    teachersMsg('Loading…', false);
    if (!sb) { teachersMsg('Could not load teachers.', true); return; }
    sb.rpc('get_admin_teachers').then(function (r) {
      if (seq !== modalSeq || modal.hidden) return;
      if (r.error) { teachersMsg('Could not load teachers.', true); return; }
      var list = Array.isArray(r.data) ? r.data : [];
      if (!list.length) { teachersMsg('No registered teachers yet.', false); return; }
      $('m-teachers-count').textContent = num(list.length) + (list.length === 1 ? ' teacher' : ' teachers');
      $('m-teachers-count').hidden = false;
      $('t-all-teachers').innerHTML = list.map(function (x, i) {
        return '<tr><td class="a-rank">' + (i + 1) + '</td><td class="a-name">' + esc(String(x.full_name || '').trim() || 'Teacher') + '</td><td class="a-name">' + esc(x.email || '—') + '</td><td>' + esc(fmtDateTime(x.created_at)) + '</td></tr>';
      }).join('');
    }, function () {
      if (seq !== modalSeq || modal.hidden) return;
      teachersMsg('Connection problem.', true);
    });
  }
  function openTeachers() {
    if (!modal || $('v-dash').hidden) return;
    modalReturn = document.activeElement;
    modal.hidden = false;
    $('m-teachers-close').focus();
    loadTeachers();
  }
  function closeTeachers() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    modalSeq++;
    if (modalReturn && modalReturn.focus) { try { modalReturn.focus(); } catch (e) {} }
  }
  if (modal) {
    $('b-teachers').addEventListener('click', openTeachers);
    $('m-teachers-close').addEventListener('click', closeTeachers);
    modal.addEventListener('click', function (ev) { if (ev.target === modal) closeTeachers(); });
    document.addEventListener('keydown', function (ev) {
      if (modal.hidden) return;
      if (ev.key === 'Escape') { ev.preventDefault(); closeTeachers(); }
      else if (ev.key === 'Tab') {
        var f = modal.querySelectorAll('button:not([disabled])');
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
        else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
      }
    });
  }

  $('a-refresh').addEventListener('click', load);
  $('a-site').addEventListener('click', function () { try { sessionStorage.setItem('hb_admin_skip', '1'); } catch (e) {} });

  if (!sb) { show('v-signin'); return; }
  sb.auth.getSession().then(function (res) { route(res && res.data && res.data.session); }, function () { show('v-signin'); });
  sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT') show('v-signin'); });
})();
