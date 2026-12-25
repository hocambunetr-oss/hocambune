/* hocambune WEB-47: Students Study Exam page — outcome code tooltip only */
(function () {
  var tip = document.getElementById("wx-tip");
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
  /* WEB-57 v2: Term & Exam buttons in the right panel — Term 1 · Exam 2 shows the Study Exam, other picks show Coming soon */
  var term = "1", exam = "2";
  function views() { return [].slice.call(document.querySelectorAll(".page-sx .sx-view")); }
  function terms() {
    var ok = term === "1" && exam === "2";
    views().forEach(function (v) {
      v.querySelectorAll(".sx-tctrl .wx-segb").forEach(function (b) {
        var on = b.hasAttribute("data-term") ? b.dataset.term === term : b.dataset.exam === exam;
        b.classList.toggle("active", on); b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      var left = v.querySelector(".sx-left");
      left.querySelector(".wx-scroll").hidden = !ok;
      left.querySelector(".wx-cap").style.visibility = ok ? "" : "hidden";
      left.querySelector(".sx-soon").hidden = ok;
      v.querySelectorAll(".sx-subcard .wx-b").forEach(function (b) {
        if (b.classList.contains("sx-html")) return;
        if (ok) { b.removeAttribute("aria-disabled"); b.removeAttribute("title"); var em = b.querySelector("em"); if (em) em.remove(); if (b.dataset.href) { b.setAttribute("href", b.dataset.href); } }
        else {
          if (b.hasAttribute("href")) b.dataset.href = b.getAttribute("href");
          b.removeAttribute("href");
          b.setAttribute("aria-disabled", "true"); b.setAttribute("title", "Soon");
          if (!b.querySelector("em")) { var e = document.createElement("em"); e.textContent = "Soon"; b.appendChild(e); }
        }
      });
      var smt = v.querySelector(".wx-smt"), smm = v.querySelector(".wx-smm");
      if (!smt.dataset.orig) { smt.dataset.orig = smt.textContent; smm.dataset.orig = smm.textContent; }
      smt.textContent = ok ? smt.dataset.orig : "Term " + term + " · Exam " + exam;
      smm.textContent = ok ? smm.dataset.orig : "Coming soon";
      v.classList.toggle("wx-na", !ok);
    });
    hideTip();
  }
  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll(".sx-tctrl .wx-segb").forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.hasAttribute("data-term")) term = b.dataset.term; else exam = b.dataset.exam;
        terms();
      });
    });
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest(".page-sx .wx-b[aria-disabled='true']");
      if (a) e.preventDefault();
    }, true);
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
