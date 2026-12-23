/* hocambune v23: ÇYDEM toggle (Grades 5, 6, 7, 9, 10). State kept in localStorage "hocambune_cydem" ('1' / '0'). */
(function () {
  var KEY = "hocambune_cydem", root = document.documentElement;
  function on() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } }
  function apply(v) {
    root.classList.toggle("cydem-on", v);
    var sw = document.getElementById("cydem-toggle");
    if (sw) sw.setAttribute("aria-checked", v ? "true" : "false");
  }
  apply(on());
  document.addEventListener("DOMContentLoaded", function () {
    apply(on());
    var sw = document.getElementById("cydem-toggle");
    if (sw) sw.addEventListener("click", function () {
      var v = !on();
      try { localStorage.setItem(KEY, v ? "1" : "0"); } catch (e) {}
      apply(v);
    });
  });
  window.addEventListener("storage", function (e) { if (e.key === KEY) apply(on()); });
})();
