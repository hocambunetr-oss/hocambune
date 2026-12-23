/**
 * hocambune-idle-teachers.js (v31)
 * Tek 5 sn bekleme yöneticisi: Serkan Hoca (sol kenar) veya Selenay Hoca (sağ kenar),
 * her beklemede rastgele biri, aynı anda ikisi değil. Shadow DOM, bağımlılıksız.
 * Kullanım: <script defer src=".../hocambune-idle-teachers.js" data-idle-ms="5000"
 *   data-serkan-base=".../assets/idle-serkan" data-selenay-base=".../assets/idle-selenay"></script>
 * Test: window.HocambuneIdleTeachers.trigger('serkan' | 'selenay'), .dismiss(), .getActive()
 */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.HocambuneIdleTeachers) return;

  var scriptEl = document.currentScript;
  var defaultBase = "./";
  if (scriptEl && scriptEl.src) {
    try {
      var u = new URL(scriptEl.src, window.location.href);
      defaultBase = u.href.substring(0, u.href.lastIndexOf("/") + 1);
    } catch (_) {}
  }

  function normBase(b, fallbackName) {
    b = b || defaultBase + fallbackName + "/";
    if (!b.endsWith("/")) b += "/";
    return b;
  }

  var idleMs = parseInt((scriptEl && scriptEl.getAttribute("data-idle-ms")) || "5000", 10);
  if (!Number.isFinite(idleMs) || idleMs < 500) idleMs = 5000;

  var reducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function supportsVp9AlphaWebm() {
    var ua = navigator.userAgent || "";
    var isSafari = /^((?!chrome|android|crios|fxios).)*safari/i.test(ua);
    var isIOS = /iP(hone|ad|od)/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (isSafari || isIOS) return false;
    var v = document.createElement("video");
    return !!(v.canPlayType && v.canPlayType('video/webm; codecs="vp9"'));
  }

  var useWebm = !reducedMotion && supportsVp9AlphaWebm();

  // Önbellek kırma: mobil tarayıcılar güncel medyayı alsın.
  var MEDIA_V = "?v=34";
  var PRELOAD_TIMEOUT_MS = 5000;

  var CONFIGS = {
    serkan: {
      name: "serkan",
      height: "25vh",
      minH: "110px",
      maxH: "300px",
      bottom: "0",
      base: normBase(scriptEl && scriptEl.getAttribute("data-serkan-base"), "idle-serkan"),
      side: "left",
      aspect: "288 / 400",
      enterMs: 3920,
      exitMs: 4330
    },
    selenay: {
      name: "selenay",
      height: "26vh",
      minH: "114px",
      maxH: "311px",
      bottom: "-0.9vh",
      base: normBase(scriptEl && scriptEl.getAttribute("data-selenay-base"), "idle-selenay"),
      side: "right",
      aspect: "300 / 400",
      enterMs: 3920,
      exitMs: 4250
    }
  };

  function makeCharacter(cfg) {
    var prefix = cfg.name + "-hoca-";
    var ASSETS = {
      enterWebm: cfg.base + prefix + "enter.webm" + MEDIA_V,
      idleWebm:  cfg.base + prefix + "idle.webm" + MEDIA_V,
      exitWebm:  cfg.base + prefix + "exit.webm" + MEDIA_V,
      enterWebp: cfg.base + prefix + "enter.webp" + MEDIA_V,
      idleWebp:  cfg.base + prefix + "idle.webp" + MEDIA_V,
      exitWebp:  cfg.base + prefix + "exit.webp" + MEDIA_V,
      poster:    cfg.base + prefix + "poster.png"
    };

    var c = {
      name: cfg.name,
      state: "hidden", // hidden | entering | idling | exiting
      loaded: false,
      host: null,
      stage: null,
      videos: {},
      fallbackImg: null,
      seqTimer: null,
      assets: ASSETS,
      webpPreload: null,
      webmPreload: null
    };

    function clearSeqTimer() {
      if (c.seqTimer) { clearTimeout(c.seqTimer); c.seqTimer = null; }
    }
    c.clearSeqTimer = clearSeqTimer;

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
      c.stage.appendChild(v);
      return v;
    }

    // Medya yalnızca karakter seçildiğinde yüklenir (sayfa açılışında iki karakterin medyası inmez).
    function setupMedia() {
      if (c.loaded) return;
      c.loaded = true;
      if (reducedMotion) {
        c.fallbackImg = document.createElement("img");
        c.fallbackImg.className = "layer fade";
        c.fallbackImg.alt = "";
        c.fallbackImg.src = ASSETS.poster;
        c.stage.appendChild(c.fallbackImg);
        return;
      }
      if (useWebm) {
        c.videos.enter = makeVideo(ASSETS.enterWebm, false);
        c.videos.idle = makeVideo(ASSETS.idleWebm, true);
        c.videos.exit = makeVideo(ASSETS.exitWebm, false);
        c.videos.enter.addEventListener("ended", function () {
          if (c.state === "entering") startIdleLoop();
        });
        c.videos.exit.addEventListener("ended", function () {
          if (c.state === "exiting") finishHide();
        });
      } else {
        c.fallbackImg = document.createElement("img");
        c.fallbackImg.className = "layer";
        c.fallbackImg.alt = "";
        c.fallbackImg.decoding = "async";
        c.stage.appendChild(c.fallbackImg);
      }
    }

    function mount() {
      if (c.host) return;
      var host = document.createElement("div");
      host.id = "hocambune-idle-" + cfg.name + "-host";
      host.setAttribute("aria-hidden", "true");
      host.style.cssText =
        "position:fixed;" + cfg.side + ":0;bottom:" + cfg.bottom + ";z-index:9999;pointer-events:none;margin:0;padding:0;line-height:0;";
      var shadow = host.attachShadow({ mode: "open" });
      var style = document.createElement("style");
      style.textContent = [
        ":host { all: initial; position: fixed; " + cfg.side + ": 0; bottom: " + cfg.bottom + "; z-index: 9999; pointer-events: none; }",
        ".stage {",
        "  position: relative;",
        "  height: " + cfg.height + ";",
        "  min-height: " + cfg.minH + ";",
        "  max-height: " + cfg.maxH + ";",
        "  aspect-ratio: " + cfg.aspect + ";",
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
      c.stage = document.createElement("div");
      c.stage.className = "stage";
      shadow.appendChild(style);
      shadow.appendChild(c.stage);
      c.host = host;
    }

    function ensureMounted() {
      mount();
      if (!c.host.parentNode && document.body) document.body.appendChild(c.host);
    }

    function setActiveVideo(name) {
      var keys = ["enter", "idle", "exit"];
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (!c.videos[k]) continue;
        if (k === name) {
          c.videos[k].classList.add("active");
        } else {
          c.videos[k].classList.remove("active");
          try { c.videos[k].pause(); } catch (_) {}
        }
      }
    }

    function startEnter() {
      ensureMounted();
      setupMedia();
      clearSeqTimer();
      if (c.state === "entering" || c.state === "idling") return;
      c.state = "entering";
      c.stage.classList.add("mounted");

      if (reducedMotion) {
        c.state = "idling";
        c.fallbackImg.classList.add("active");
        return;
      }
      if (useWebm) {
        try {
          c.videos.enter.currentTime = 0;
          setActiveVideo("enter");
          var p = c.videos.enter.play();
          if (p && typeof p.catch === "function") p.catch(function () { startIdleLoop(); });
        } catch (_) {
          startIdleLoop();
        }
      } else {
        restartWebp(ASSETS.enterWebp);
        c.fallbackImg.classList.add("active");
        c.seqTimer = setTimeout(function () {
          if (c.state === "entering") startIdleLoop();
        }, cfg.enterMs);
      }
    }

    function startIdleLoop() {
      clearSeqTimer();
      c.state = "idling";
      c.stage.classList.add("mounted");
      if (useWebm) {
        try {
          c.videos.idle.currentTime = 0;
          setActiveVideo("idle");
          var p = c.videos.idle.play();
          if (p && typeof p.catch === "function") p.catch(function () {});
        } catch (_) {}
      } else if (c.fallbackImg) {
        restartWebp(ASSETS.idleWebp);
        c.fallbackImg.classList.add("active");
      }
    }

    function startExit() {
      if (c.state !== "entering" && c.state !== "idling") return;
      clearSeqTimer();
      c.state = "exiting";
      if (reducedMotion) {
        c.fallbackImg.classList.remove("active");
        c.seqTimer = setTimeout(finishHide, 360);
        return;
      }
      if (useWebm) {
        try {
          c.videos.exit.currentTime = 0;
          setActiveVideo("exit");
          var p = c.videos.exit.play();
          if (p && typeof p.catch === "function") p.catch(function () { finishHide(); });
        } catch (_) {
          finishHide();
        }
      } else if (c.fallbackImg) {
        restartWebp(ASSETS.exitWebp);
        c.fallbackImg.classList.add("active");
        c.seqTimer = setTimeout(finishHide, cfg.exitMs);
      }
    }

    function finishHide() {
      clearSeqTimer();
      c.state = "hidden";
      if (useWebm) {
        setActiveVideo(null);
      } else if (c.fallbackImg) {
        c.fallbackImg.classList.remove("active");
      }
      c.stage.classList.remove("mounted");
      onCharacterHidden(c);
    }

    // Animasyonlu WebP'yi ilk kareden başlat; önceden yüklenen URL aynı kalır (yeniden indirme yok).
    function restartWebp(url) {
      if (c.fallbackImg.getAttribute("src") === url) {
        var fresh = c.fallbackImg.cloneNode(false);
        fresh.removeAttribute("src");
        c.fallbackImg.parentNode.replaceChild(fresh, c.fallbackImg);
        c.fallbackImg = fresh;
      }
      c.fallbackImg.src = url;
    }

    // WebP modu: 3 klibi önceden belleğe al ve çöz; karakter başına bir kez.
    function preloadWebp() {
      if (c.webpPreload) return c.webpPreload;
      var urls = [ASSETS.enterWebp, ASSETS.idleWebp, ASSETS.exitWebp];
      var keep = []; // Image nesneleri bellekte kalsın (GC yüklemeyi yarıda kesmesin)
      c.webpPreload = Promise.all(urls.map(function (url) {
        return new Promise(function (resolve) {
          var img = new Image();
          keep.push(img);
          var done = false;
          function finish() { if (!done) { done = true; resolve(img); } }
          img.onload = function () {
            // decode() yalnızca ipucu: animasyonlu WebP'de hiç sonuçlanmayabildiği için beklenmez.
            if (typeof img.decode === "function") {
              try { var d = img.decode(); if (d && typeof d.catch === "function") d.catch(function () {}); } catch (_) {}
            }
            finish();
          };
          img.onerror = finish;
          setTimeout(finish, PRELOAD_TIMEOUT_MS);
          img.src = url;
        });
      }));
      c.webpImages = keep;
      return c.webpPreload;
    }

    // WebM modu: 3 videoyu tamponla; hepsi hazır olana ya da süre dolana kadar bekle.
    function preloadWebm() {
      if (c.webmPreload) return c.webmPreload;
      ensureMounted();
      setupMedia();
      var keys = ["enter", "idle", "exit"];
      c.webmPreload = Promise.all(keys.map(function (k) {
        var v = c.videos[k];
        return new Promise(function (resolve) {
          if (!v || v.readyState >= 3) { resolve(); return; }
          var done = false;
          function finish() {
            if (done) return;
            done = true;
            v.removeEventListener("canplaythrough", finish);
            v.removeEventListener("canplay", finish);
            v.removeEventListener("error", finish);
            resolve();
          }
          v.addEventListener("canplaythrough", finish);
          v.addEventListener("canplay", finish);
          v.addEventListener("error", finish);
          try { v.preload = "auto"; v.load(); } catch (_) {}
          setTimeout(finish, PRELOAD_TIMEOUT_MS);
        });
      }));
      return c.webmPreload;
    }

    c.preload = function () {
      if (reducedMotion) return Promise.resolve();
      return useWebm ? preloadWebm() : preloadWebp();
    };

    c.isVisible = function () { return c.state !== "hidden"; };
    c.startEnter = startEnter;
    c.startExit = startExit;
    return c;
  }

  var chars = { serkan: makeCharacter(CONFIGS.serkan), selenay: makeCharacter(CONFIGS.selenay) };
  var active = null; // şu an ekranda olan / çıkan karakter
  var idleTimer = null;
  var ignoreActivityUntil = 0;
  var lastShown = null;

  function anyVisible() {
    return chars.serkan.isVisible() || chars.selenay.isVisible();
  }

  function resetIdleTimer() {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = null;
    if (document.hidden) return;
    idleTimer = setTimeout(function () { idleTimer = null; showRandom(); }, idleMs);
  }

  function pickRandom() {
    // Rastgele; iki seçenek de eşit olasılıklı.
    return Math.random() < 0.5 ? "serkan" : "selenay";
  }

  var pending = null; // ön yükleme sürerken gösterilecek karakter
  var pendingSeq = 0;

  function cancelPending() {
    if (!pending) return;
    pending = null;
    pendingSeq++;
  }

  function show(name) {
    if (anyVisible() || pending) return false; // aynı anda ikisi asla
    var c = chars[name];
    if (!c) return false;
    lastShown = name;
    if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
    var seq = ++pendingSeq;
    pending = c;
    c.preload().then(function () {
      if (pending !== c || seq !== pendingSeq) return; // kullanıcı hareket ettiyse bu turu gösterme
      pending = null;
      if (anyVisible()) { resetIdleTimer(); return; }
      active = c;
      c.startEnter();
    }, function () {
      if (pending !== c || seq !== pendingSeq) return;
      pending = null;
      if (anyVisible()) { resetIdleTimer(); return; }
      active = c;
      c.startEnter();
    });
    return true;
  }

  function showRandom() {
    if (anyVisible() || pending) return;
    show(pickRandom());
  }

  function onCharacterHidden(c) {
    if (active === c) active = null;
    resetIdleTimer();
  }

  function onUserActivity() {
    if (Date.now() < ignoreActivityUntil) return;
    if (pending) cancelPending();
    if (active && (active.state === "entering" || active.state === "idling")) {
      active.startExit();
    }
    resetIdleTimer();
  }

  var events = ["mousemove", "keydown", "scroll", "pointerdown", "touchstart", "wheel"];
  for (var i = 0; i < events.length; i++) {
    window.addEventListener(events[i], onUserActivity, { passive: true });
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (pending) cancelPending();
      if (idleTimer) { clearTimeout(idleTimer); idleTimer = null; }
      if (active && (active.state === "entering" || active.state === "idling")) active.startExit();
    } else {
      resetIdleTimer();
    }
  });

  resetIdleTimer();

  window.HocambuneIdleTeachers = {
    trigger: function (name) {
      if (name !== "serkan" && name !== "selenay") return false;
      ignoreActivityUntil = Date.now() + 400;
      return show(name);
    },
    triggerNow: function () {
      ignoreActivityUntil = Date.now() + 400;
      if (anyVisible() || pending) return false;
      return show(pickRandom());
    },
    dismiss: function () {
      if (pending) cancelPending();
      if (active) active.startExit();
      resetIdleTimer();
    },
    getActive: function () {
      var out = [];
      if (chars.serkan.isVisible()) out.push("serkan");
      if (chars.selenay.isVisible()) out.push("selenay");
      return out;
    },
    getState: function () {
      return { serkan: chars.serkan.state, selenay: chars.selenay.state, lastShown: lastShown };
    },
    setIdleMs: function (ms) {
      var val = parseInt(ms, 10);
      if (Number.isFinite(val) && val >= 500) { idleMs = val; resetIdleTimer(); }
    }
  };
})();
