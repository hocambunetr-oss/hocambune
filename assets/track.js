/* hocambune privacy-friendly visit counter.
   Stores only: event_type, path, label, role, created_at. No cookies, no IP, no user-agent, no ids. */
(function () {
  var loc = window.location;
  if (loc.protocol === 'file:') return;
  if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/.test(loc.hostname)) return;
  if (/^\/admin(\/|$)/.test(loc.pathname)) return;
  var cfg = window.HOCAMBUNE_AUTH || {};
  var URL_ = cfg.SUPABASE_URL || 'https://ogayiyypyljdswjfrncu.supabase.co';
  var KEY = cfg.SUPABASE_ANON_KEY || 'sb_publishable_YSfK5xQnVL3G_lSQQOlI0w_dbDTMnVt';
  if (!URL_ || !KEY || !window.fetch) return;

  /* Owner accounts are not counted in site statistics. */
  function ownerSignedIn() {
    try {
      var skip = ['sserkan.ddemir@gmail.com', 'hocambunetr@gmail.com'];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!/^sb-.*-auth-token$/.test(k)) continue;
        var raw = localStorage.getItem(k) || '';
        if (raw.indexOf('base64-') === 0) {
          raw = decodeURIComponent(Array.prototype.map.call(atob(raw.slice(7)), function (c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
          }).join(''));
        }
        var o = JSON.parse(raw);
        var u = (o && o.user) || (o && o.currentSession && o.currentSession.user) || null;
        var em = String((u && u.email) || '').trim().toLowerCase();
        if (skip.indexOf(em) !== -1) return true;
      }
    } catch (e) {}
    return false;
  }
  if (ownerSignedIn()) return;

  function role() {
    var p = loc.pathname;
    if (/^\/teachers(\/|$)/.test(p)) return 'teachers';
    if (/^\/students(\/|$)/.test(p)) return 'students';
    return 'public';
  }
  function clean(path) {
    path = String(path || '/').replace(/\/index\.html$/, '/');
    return path.slice(0, 250);
  }
  function send(row) {
    try {
      fetch(URL_ + '/rest/v1/page_events', {
        method: 'POST',
        keepalive: true,
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json', apikey: KEY, Prefer: 'return=minimal' },
        body: JSON.stringify(row)
      }).catch(function () {});
    } catch (e) {}
  }

  send({ event_type: 'pageview', path: clean(loc.pathname), label: null, role: role() });

  document.addEventListener('click', function (ev) {
    var t = ev.target;
    var a = t && t.closest ? t.closest('a[href]') : null;
    if (!a) return;
    var u;
    try { u = new URL(a.getAttribute('href'), loc.href); } catch (e) { return; }
    if (u.origin !== loc.origin) return;
    if (u.pathname.indexOf('/dosyalar/') !== 0 || !/\.(pdf|html)$/i.test(u.pathname)) return;
    var label = (a.getAttribute('aria-label') || a.textContent || '').replace(/\s+/g, ' ').trim();
    if (!label) label = u.pathname.split('/').pop();
    send({ event_type: 'file_click', path: clean(u.pathname), label: label.slice(0, 120), role: role() });
  }, true);
})();
