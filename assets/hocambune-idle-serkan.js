/**
 * hocambune-idle-serkan.js (v2 — gerçek 3B yürüyerek giriş/çıkış)
 * 25vh sol kenar 3B Pixar idle karakter bileşeni (Shadow DOM, bağımlılıksız)
 * Kullanım: <script src="/path/to/hocambune-idle-serkan.js" defer></script>
 * Opsiyonel: data-idle-ms="5000" data-asset-base="/assets/idle/"
 */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.HocambuneIdleSerkan) return;

  var scriptEl = document.currentScript;
  var defaultBase = "./";
  if (scriptEl && scriptEl.src) {
    try {
      var u = new URL(scriptEl.src, window.location.href);
      defaultBase = u.href.substring(0, u.href.lastIndexOf("/") + 1);
    } catch (_) {}
  }

  var assetBase = (scriptEl && scriptEl.getAttribute("data-asset-base")) || defaultBase;
  if (!assetBase.endsWith("/")) assetBase += "/";

  var idleMs = parseInt((scriptEl && scriptEl.getAttribute("data-idle-ms")) || "5000", 10);
  if (!Number.isFinite(idleMs) || idleMs < 500) idleMs = 5000;

  var ASSETS = {
    enterWebm: assetBase + "serkan-hoca-enter.webm",
    idleWebm:  assetBase + "serkan-hoca-idle.webm",
    exitWebm:  assetBase + "serkan-hoca-exit.webm",
    enterWebp: assetBase + "serkan-hoca-enter.webp",
    idleWebp:  assetBase + "serkan-hoca-idle.webp",
    exitWebp:  assetBase + "serkan-hoca-exit.webp",
    poster:    assetBase + "serkan-hoca-poster.png"
  };

  var ENTER_MS = 3920;
  var EXIT_MS = 4330;

  var reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function supportsVp9AlphaWebm() {
    var ua = navigator.userAgent || "";
    var isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(ua);
    if (isSafari) return false;
    var v = document.createElement("video");
    return !!(v.canPlayType && v.canPlayType('video/webm; codecs="vp9"'));
  }

  var useWebm = !reducedMotion && supportsVp9AlphaWebm();

  var host = document.createElement("div");
  host.id = "hocambune-idle-serkan-host";
  host.setAttribute("aria-hidden", "true");
  host.style.cssText =
    "position:fixed;left:0;bottom:0;z-index:9999;pointer-events:none;margin:0;padding:0;line-height:0;";

  var shadow = host.attachShadow({ mode: "open" });

  var style = document.createElement("style");
  style.textContent = [
    ":host { all: initial; position: fixed; left: 0; bottom: 0; z-index: 9999; pointer-events: none; }",
    ".stage {",
    "  position: relative;",
    "  height: 25vh;",
    "  min-height: 110px;",
    "  max-height: 300px;",
    "  aspect-ratio: 288 / 400;",
    "  pointer-events: none;",
    "  user-select: none;",
    "  visibility: hidden;",
    "}",
    ".stage.mounted { visibility: visible; }",
    ".layer {",
    "  position: absolute;",
    "  left: 0;",
    "  bottom: 0;",
    "  height: 100%;",
    "  width: 100%;",
    "  object-fit: contain;",
    "  opacity: 0;",
    "  pointer-events: none;",
    "  filter: drop-shadow(0 5px 8px rgba(15, 23, 42, 0.14));",
    "}",
    ".layer.active { opacity: 1; }",
    ".layer.fade { transition: opacity 0.35s ease; }"
  ].join("\n");

  var stage = document.createElement("div");
  stage.className = "stage";

  var videos = {};
  var fallbackImg = null;
  var state = "hidden"; // hidden | entering | idling | exiting
  var idleTimer = null;
  var seqTimer = null;
  var ignoreActivityUntil = 0;

  function clearSeqTimer() {
    if (seqTimer) {
      clearTimeout(seqTimer);
      seqTimer = null;
    }
  }

  function makeVideo(srcUrl, loop) {
    var v = document.createElement("video");
    v.className = "layer";
    v.muted = true;
    v.loop = !!loop;
    v.playsInline = true;
    v.preload = "auto";
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");
    if (loop) v.setAttribute("loop", "");
    var s = document.createElement("source");
    s.src = srcUrl;
    s.type = 'video/webm; codecs="vp9"';
    v.appendChild(s);
    stage.appendChild(v);
    return v;
  }

  function setupMedia() {
    if (reducedMotion) {
      fallbackImg = document.createElement("img");
      fallbackImg.className = "layer fade";
      fallbackImg.alt = "";
      fallbackImg.src = ASSETS.poster;
      stage.appendChild(fallbackImg);
      return;
    }

    if (useWebm) {
      videos.enter = makeVideo(ASSETS.enterWebm, false);
      videos.idle = makeVideo(ASSETS.idleWebm, true);
      videos.exit = makeVideo(ASSETS.exitWebm, false);

      videos.enter.addEventListener("ended", function () {
        if (state === "entering") startIdleLoop();
      });
      videos.exit.addEventListener("ended", function () {
        if (state === "exiting") finishHide();
      });
    } else {
      fallbackImg = document.createElement("img");
      fallbackImg.className = "layer";
      fallbackImg.alt = "";
      fallbackImg.decoding = "async";
      stage.appendChild(fallbackImg);
    }
  }

  setupMedia();
  shadow.appendChild(style);
  shadow.appendChild(stage);

  function ensureMounted() {
    if (!host.parentNode && document.body) {
      document.body.appendChild(host);
    }
  }
  if (document.body) {
    ensureMounted();
  } else {
    document.addEventListener("DOMContentLoaded", ensureMounted, { once: true });
  }

  function setActiveVideo(name) {
    var keys = ["enter", "idle", "exit"];
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!videos[k]) continue;
      if (k === name) {
        videos[k].classList.add("active");
      } else {
        videos[k].classList.remove("active");
        try { videos[k].pause(); } catch (_) {}
      }
    }
  }

  function startEnter() {
    ensureMounted();
    clearSeqTimer();
    if (state === "entering" || state === "idling") return;
    state = "entering";
    stage.classList.add("mounted");

    if (reducedMotion) {
      state = "idling";
      fallbackImg.classList.add("active");
      return;
    }

    if (useWebm) {
      try {
        videos.enter.currentTime = 0;
        setActiveVideo("enter");
        var p = videos.enter.play();
        if (p && typeof p.catch === "function") {
          p.catch(function () { startIdleLoop(); });
        }
      } catch (_) {
        startIdleLoop();
      }
    } else {
      fallbackImg.src = ASSETS.enterWebp + "?t=" + Date.now();
      fallbackImg.classList.add("active");
      seqTimer = setTimeout(function () {
        if (state === "entering") startIdleLoop();
      }, ENTER_MS);
    }
  }

  function startIdleLoop() {
    clearSeqTimer();
    state = "idling";
    stage.classList.add("mounted");

    if (useWebm) {
      try {
        videos.idle.currentTime = 0;
        setActiveVideo("idle");
        var p = videos.idle.play();
        if (p && typeof p.catch === "function") p.catch(function () {});
      } catch (_) {}
    } else if (fallbackImg) {
      fallbackImg.src = ASSETS.idleWebp;
      fallbackImg.classList.add("active");
    }
  }

  function startExit() {
    if (state !== "entering" && state !== "idling") return;
    clearSeqTimer();
    state = "exiting";

    if (reducedMotion) {
      fallbackImg.classList.remove("active");
      seqTimer = setTimeout(finishHide, 360);
      return;
    }

    if (useWebm) {
      try {
        videos.exit.currentTime = 0;
        setActiveVideo("exit");
        var p = videos.exit.play();
        if (p && typeof p.catch === "function") {
          p.catch(function () { finishHide(); });
        }
      } catch (_) {
        finishHide();
      }
    } else if (fallbackImg) {
      fallbackImg.src = ASSETS.exitWebp + "?t=" + Date.now();
      fallbackImg.classList.add("active");
      seqTimer = setTimeout(finishHide, EXIT_MS);
    }
  }

  function finishHide() {
    clearSeqTimer();
    state = "hidden";
    if (useWebm) {
      setActiveVideo(null);
    } else if (fallbackImg) {
      fallbackImg.classList.remove("active");
    }
    stage.classList.remove("mounted");
    resetIdleTimer();
  }

  function resetIdleTimer() {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(startEnter, idleMs);
  }

  function onUserActivity() {
    if (Date.now() < ignoreActivityUntil) return;
    if (state === "entering" || state === "idling") {
      startExit();
    }
    resetIdleTimer();
  }

  var events = ["mousemove", "keydown", "scroll", "pointerdown", "touchstart", "wheel"];
  for (var i = 0; i < events.length; i++) {
    window.addEventListener(events[i], onUserActivity, { passive: true });
  }

  resetIdleTimer();

  window.HocambuneIdleSerkan = {
    triggerNow: function () {
      ignoreActivityUntil = Date.now() + 400;
      if (idleTimer) clearTimeout(idleTimer);
      startEnter();
    },
    dismiss: function () {
      startExit();
      resetIdleTimer();
    },
    setIdleMs: function (ms) {
      var val = parseInt(ms, 10);
      if (Number.isFinite(val) && val >= 500) {
        idleMs = val;
        resetIdleTimer();
      }
    }
  };
})();
