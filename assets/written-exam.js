/* hocambune WEB-35: Written Exam v4 (exams pages) */
(function () {
  var KEY = "hocambune_cydem";
  var tip = document.getElementById("wx-tip");
  function views() { return [].slice.call(document.querySelectorAll(".wx-view")); }
  function active() { return views().filter(function (v) { return !v.hidden; })[0]; }
  function cydOn() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } }


  /* WEB-46/WEB-48: Term 1 · Exam 2 exam PDF, Word and Answer Key for the selected scenario (ÇYDEM-aware on Grades 5-7) */
  var GRADE = (location.pathname.match(/grade-(\d+)/) || [])[1] || '';
  function pdfSync(v) {
    if (!GRADE) return;
    var t = v.querySelector('.wx-segb[data-term].active').dataset.term;
    var x = v.querySelector('.wx-segb[data-exam].active').dataset.exam;
    var ok = t === '1' && x === '2';
    var cur = v.querySelector('.wx-sp.active');
    var s = cur ? +cur.dataset.s : 1;
    var grp = GRADE + (v.dataset.cyd === '1' ? '-cydem' : '') + '-d1-y2';
    var base = '../../../../dosyalar/yazili/d1-y2/' + grp + '-senaryo' + s;
    /* WEB-46 PDF; WEB-48 Word (.docx) + Answer Key, all Term 1 · Exam 2 only */
    [['.wx-pdf', 'PDF', base + '.pdf', false],
     ['.wx-word', 'Word (.docx)', base + '.docx', true],
     ['.wx-key', 'Answer Key', base + '-cevap-anahtari.pdf', false]].forEach(function (d) {
      var el = v.querySelector(d[0]);
      if (!el) return;
      if (ok) {
        var a = el;
        if (el.tagName !== 'A') {
          a = document.createElement('a');
          a.className = el.className;
          a.innerHTML = '<span>' + d[1] + '</span>';
          el.parentNode.replaceChild(a, el);
        }
        a.setAttribute('href', d[2]);
        if (d[3]) {
          a.setAttribute('download', '');
          a.removeAttribute('target');
          a.removeAttribute('rel');
        } else {
          a.setAttribute('target', '_blank');
          a.setAttribute('rel', 'noopener noreferrer');
        }
        a.removeAttribute('aria-disabled');
        a.removeAttribute('title');
      } else if (el.tagName === 'A') {
        var sp = document.createElement('span');
        sp.className = el.className;
        sp.setAttribute('aria-disabled', 'true');
        sp.setAttribute('title', 'Soon');
        sp.innerHTML = '<span>' + d[1] + '</span><em>Soon</em>';
        el.parentNode.replaceChild(sp, el);
      }
    });
  }

  function select(v, s) {
    v.querySelectorAll(".wx-sp").forEach(function (b) {
      var on = +b.dataset.s === s; b.classList.toggle("active", on); b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    v.querySelectorAll("[data-s]").forEach(function (c) {
      if (c.classList.contains("wx-sp")) return;
      c.classList.toggle("on", +c.dataset.s === s);
    });
    var btn = v.querySelector('.wx-sp[data-s="' + s + '"]');
    var q = btn ? btn.dataset.q : "";
    v.querySelector(".wx-smt").textContent = "Scenario " + s + " · " + v.dataset.label;
    v.querySelector(".wx-smm").textContent = q + " Qs";
    pdfSync(v);
  }

  function terms(v) {
    var t = v.querySelector('.wx-segb[data-term].active').dataset.term;
    var x = v.querySelector('.wx-segb[data-exam].active').dataset.exam;
    var ok = t === "1" && x === "2";
    v.classList.toggle("wx-na", !ok);
    v.querySelector(".wx-scroll").hidden = !ok;
    v.querySelector(".wx-cap").style.visibility = ok ? "" : "hidden";
    v.querySelector(".wx-soon").hidden = ok;
    v.querySelector(".wx-sgrid").hidden = !ok;
    v.querySelector(".wx-sempty").hidden = ok;
    v.querySelectorAll(".wx-b").forEach(function (b) {
      if (b.classList.contains("wx-tbl")) return;
      b.style.visibility = "";
    });
    if (!ok) {
      pdfSync(v);
      v.querySelector(".wx-smt").textContent = "Term " + t + " · Exam " + x;
      v.querySelector(".wx-smm").textContent = "Coming soon";
    } else {
      var cur = v.querySelector(".wx-sp.active");
      select(v, cur ? +cur.dataset.s : 1);
    }
    hideTip();
  }

  function showCyd(on) {
    var vs = views();
    if (vs.length < 2) return;
    vs.forEach(function (v) { v.hidden = (v.dataset.cyd === "1") !== on; });
    var note = document.getElementById("wx-note"); if (note) note.hidden = !on;
    var sw = document.getElementById("cydem-toggle"); if (sw && sw.getAttribute("aria-checked") !== (on ? "true" : "false")) sw.setAttribute("aria-checked", on ? "true" : "false");
    hideTip();
  }

  function hideTip() { if (tip) tip.hidden = true; }
  function showTip(p) {
    if (!tip) return;
    tip.textContent = p.getAttribute("data-tip") || "";
    tip.hidden = false;
    var r = p.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    var left = r.right + 10, top = r.top + r.height / 2 - h / 2;
    if (left + w > window.innerWidth - 8) left = r.left - w - 10;
    if (left < 8) { left = Math.max(8, Math.min(r.left, window.innerWidth - w - 8)); top = r.bottom + 8; if (top + h > window.innerHeight - 8) top = r.top - h - 8; }
    top = Math.max(8, Math.min(top, window.innerHeight - h - 8));
    tip.style.left = Math.round(left) + "px"; tip.style.top = Math.round(top) + "px";
  }

  document.addEventListener("DOMContentLoaded", function () {
    views().forEach(function (v) { terms(v); });
    views().forEach(function (v) {
      v.querySelectorAll(".wx-sp").forEach(function (b) { b.addEventListener("click", function () { select(v, +b.dataset.s); }); });
      v.querySelectorAll(".wx-segb").forEach(function (b) {
        b.addEventListener("click", function () {
          var attr = b.hasAttribute("data-term") ? "data-term" : "data-exam";
          v.querySelectorAll(".wx-segb[" + attr + "]").forEach(function (o) { o.classList.toggle("active", o === b); o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
          terms(v);
        });
      });
    });
    var sw = document.getElementById("cydem-toggle");
    if (sw) {
      showCyd(cydOn());
      /* cydem-toggle.js owns the click + localStorage; follow its aria-checked so both stay in sync */
      new MutationObserver(function () { showCyd(sw.getAttribute("aria-checked") === "true"); }).observe(sw, { attributes: true, attributeFilter: ["aria-checked"] });
      window.addEventListener("storage", function (e) { if (e.key === KEY) showCyd(cydOn()); });
    }
    document.querySelectorAll(".wx-pill").forEach(function (p) {
      p.addEventListener("mouseenter", function () { showTip(p); });
      p.addEventListener("mouseleave", hideTip);
      p.addEventListener("focus", function () { showTip(p); });
      p.addEventListener("blur", hideTip);
      p.addEventListener("click", function () { showTip(p); });
    });
    window.addEventListener("scroll", hideTip, true);
  });
})();
