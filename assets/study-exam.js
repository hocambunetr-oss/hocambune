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
  document.addEventListener("DOMContentLoaded", function () {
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
