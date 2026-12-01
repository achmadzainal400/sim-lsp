/* SIM-LSP Custom Uploaded Theme, Motion Hooks & SFX Engine */
(function () {
  "use strict";

  const LOCAL_THEME_KEY = "simlsp_local_theme_v1";
  const GLOBAL_THEME_CACHE_KEY = "simlsp_global_theme_cache_v1";
  const SFX_PREFS_KEY = "simlsp_theme_sfx_prefs_v1";
  const IDB_NAME = "simlsp_theme_store_v1";
  const IDB_VERSION = 1;
  const MAX_LOCAL_CSS_BYTES = 512 * 1024;
  const MAX_GLOBAL_CSS_BYTES = 200 * 1024;
  const MAX_INLINE_LOCAL_STORAGE_BYTES = 320 * 1024;
  const MAX_SFX_FILE_BYTES = 512 * 1024;
  const SFX_EVENTS = [
    { key: "tap", label: "Sentuh / Klik Tombol", desc: "Tombol, kartu, dan kontrol" },
    { key: "nav", label: "Pindah Menu / Tab", desc: "Navigasi sidebar & mobile" },
    { key: "open", label: "Buka Modal / Panel", desc: "Detail tiket, dialog, drawer" },
    { key: "close", label: "Tutup Modal / Panel", desc: "Menutup detail atau menu" },
    { key: "success", label: "Berhasil / Tersimpan", desc: "Simpan data & laporan terkirim" },
    { key: "error", label: "Peringatan / Gagal", desc: "Validasi atau aksi ditolak" },
    { key: "notify", label: "Notifikasi Masuk", desc: "Lonceng & pemberitahuan baru" }
  ];
  const ALLOWED_IMPORT_HOSTS = new Set([
    "fonts.googleapis.com",
    "fonts.gstatic.com",
    "fonts.bunny.net",
    "rsms.me",
    "cdn.jsdelivr.net"
  ]);
  const DEFAULT_THEME_COLOR = "#102c3a";

  let safeMode = isSafeModeRequested();
  let localThemeState = readJsonStorage(LOCAL_THEME_KEY, null);
  let globalThemeCache = readJsonStorage(GLOBAL_THEME_CACHE_KEY, null);
  let localLargeCssCache = "";
  let sfxPrefs = normalizeSfxPrefs(readJsonStorage(SFX_PREFS_KEY, null));
  let customSfxMap = {};
  let themeCssSfxConfig = { preset: "none", volume: 0.45, urls: {} };
  let audioCtx = null;
  let idbPromise = null;
  let lastAnimatedView = "";
  let lastSeenUnreadBadge = -1;
  let globalUploadBusy = false;
  let transitionCleanupTimer = null;

  function isSafeModeRequested() {
    try {
      const url = new URL(window.location.href);
      return url.searchParams.get("safe_theme") === "1" || url.hash === "#safe-theme";
    } catch (_) {
      return false;
    }
  }

  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJsonStorage(key, value) {
    try {
      if (value === null || value === undefined) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_) {
      return false;
    }
  }

  function normalizeSfxPrefs(value) {
    const mode = value && ["follow", "on", "mute"].includes(value.mode) ? value.mode : "follow";
    const vol = value && Number.isFinite(Number(value.volume)) ? Math.min(1, Math.max(0, Number(value.volume))) : null;
    return { mode: mode, volume: vol };
  }

  function saveSfxPrefs() {
    writeJsonStorage(SFX_PREFS_KEY, sfxPrefs);
  }

  function formatBytes(bytes) {
    const n = Number(bytes || 0);
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
    return (n / (1024 * 1024)).toFixed(2) + " MB";
  }

  function utf8ByteLength(text) {
    try {
      return new TextEncoder().encode(String(text || "")).length;
    } catch (_) {
      return String(text || "").length;
    }
  }

  function safeToast(msg) {
    if (typeof toast === "function") toast(msg);
  }

  function safeEsc(value) {
    if (typeof esc === "function") return esc(value);
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }

  function safeDateText(value) {
    if (!value) return "—";
    if (typeof dateText === "function") return dateText(value, true);
    return String(value);
  }

  function openThemeDb() {
    if (idbPromise) return idbPromise;
    if (typeof indexedDB === "undefined") return Promise.resolve(null);
    idbPromise = new Promise(function (resolve) {
      try {
        const req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = function () {
          const dbConn = req.result;
          if (!dbConn.objectStoreNames.contains("themes")) dbConn.createObjectStore("themes");
          if (!dbConn.objectStoreNames.contains("sfx")) dbConn.createObjectStore("sfx");
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { resolve(null); };
      } catch (_) {
        resolve(null);
      }
    });
    return idbPromise;
  }

  async function idbGet(storeName, key) {
    const dbConn = await openThemeDb();
    if (!dbConn) return null;
    return new Promise(function (resolve) {
      try {
        const tx = dbConn.transaction(storeName, "readonly");
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { resolve(null); };
      } catch (_) {
        resolve(null);
      }
    });
  }

  async function idbSet(storeName, key, val) {
    const dbConn = await openThemeDb();
    if (!dbConn) return false;
    return new Promise(function (resolve) {
      try {
        const tx = dbConn.transaction(storeName, "readwrite");
        const req = val === null || val === undefined ? tx.objectStore(storeName).delete(key) : tx.objectStore(storeName).put(val, key);
        req.onsuccess = function () { resolve(true); };
        req.onerror = function () { resolve(false); };
      } catch (_) {
        resolve(false);
      }
    });
  }

  function sanitizeThemeCss(rawCss) {
    let css = String(rawCss || "").replace(/\0/g, "").replace(/\r\n/g, "\n");
    const warnings = [];
    if (!css.trim()) throw new Error("File CSS kosong.");

    if (/<\/style/i.test(css)) {
      css = css.replace(/<\/style/gi, "/* blocked-style-close */");
      warnings.push("Tag </style> dibersihkan.");
    }
    if (/expression\s*\(|-moz-binding\s*:|behavior\s*:/i.test(css)) {
      css = css
        .replace(/expression\s*\(/gi, "/* blocked */(")
        .replace(/-moz-binding\s*:[^;}]*/gi, "")
        .replace(/behavior\s*:[^;}]*/gi, "");
      warnings.push("Sintaks CSS lama berisiko dibersihkan.");
    }
    css = css.replace(/url\(\s*(['"]?)\s*(javascript:|vbscript:|data\s*:\s*(?:text\/html|application\/(?:x-)?javascript))[^)]*\)/gi, function () {
      warnings.push("URL skrip di dalam CSS diblokir.");
      return "url(about:invalid)";
    });
    css = css.replace(/@import\s+(?:url\(\s*)?(['"]?)([^'")\s]+)\1\s*\)?([^;]*);/gi, function (full, _q, target) {
      const cleaned = String(target || "").trim();
      if (cleaned.startsWith("./") || cleaned.startsWith("../")) return full;
      try {
        const parsed = new URL(cleaned, window.location.origin);
        if (parsed.protocol === "https:" && ALLOWED_IMPORT_HOSTS.has(parsed.hostname.toLowerCase())) {
          return full;
        }
      } catch (_) {}
      warnings.push("@import dari host eksternal non-font dilewati (" + cleaned.slice(0, 40) + ").");
      return "/* @import eksternal diblokir demi keamanan */";
    });

    const openBraces = (css.match(/\{/g) || []).length;
    const closeBraces = (css.match(/\}/g) || []).length;
    if (openBraces !== closeBraces) {
      warnings.push("Jumlah kurung kurawal { } tidak seimbang (" + openBraces + " vs " + closeBraces + ").");
    }

    return { css: css, warnings: warnings };
  }

  function ensureStyleNodes() {
    const head = document.head || document.documentElement;
    if (!head) return { customEl: null, guardEl: null };

    let customEl = document.getElementById("simlspCustomThemeStyle");
    if (!customEl) {
      customEl = document.createElement("style");
      customEl.id = "simlspCustomThemeStyle";
      head.appendChild(customEl);
    }

    let guardEl = document.getElementById("simlspThemeGuardStyle");
    if (!guardEl) {
      guardEl = document.createElement("style");
      guardEl.id = "simlspThemeGuardStyle";
      guardEl.textContent =
        "#simlspThemeRecoveryBar{position:fixed!important;right:14px!important;bottom:14px!important;z-index:2147483640!important;display:flex!important;align-items:center!important;gap:8px!important;visibility:visible!important;opacity:1!important;pointer-events:auto!important}" +
        "#simlspThemeRecoveryBar[hidden]{display:none!important}" +
        "#simlspThemeRecoveryBar button,[data-theme-safe-reset]{pointer-events:auto!important;visibility:visible!important;opacity:1!important}";
      head.appendChild(guardEl);
    } else if (guardEl.previousElementSibling !== customEl) {
      head.appendChild(guardEl);
    }

    return { customEl: customEl, guardEl: guardEl };
  }

  function ensureBackdropNode() {
    if (!document.body) return null;
    let node = document.getElementById("simlspThemeBackdrop");
    if (!node) {
      node = document.createElement("div");
      node.id = "simlspThemeBackdrop";
      node.className = "simlsp-theme-backdrop";
      node.setAttribute("aria-hidden", "true");
      document.body.insertBefore(node, document.body.firstChild);
    }
    return node;
  }

  function ensureTransitionNode() {
    if (!document.body) return null;
    let node = document.getElementById("simlspThemeTransition");
    if (!node) {
      node = document.createElement("div");
      node.id = "simlspThemeTransition";
      node.className = "simlsp-theme-transition";
      node.setAttribute("aria-hidden", "true");
      document.body.appendChild(node);
    }
    return node;
  }

  function ensureRecoveryBar() {
    if (!document.body) return null;
    let bar = document.getElementById("simlspThemeRecoveryBar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "simlspThemeRecoveryBar";
      bar.className = "theme-recovery-bar";
      bar.hidden = !safeMode;
      bar.innerHTML =
        '<span>Mode aman tema aktif (tema kustom dijeda).</span>' +
        '<button type="button" class="theme-recovery-reset" data-action="themeResetLocal">Hapus tema pribadi</button>' +
        '<button type="button" class="theme-recovery-exit" data-action="themeExitSafeMode">Aktifkan lagi</button>';
      document.body.appendChild(bar);
    }
    bar.hidden = !safeMode;
    return bar;
  }

  function currentGlobalTheme() {
    if (typeof db !== "undefined" && db && typeof db.globalThemeCss === "string") {
      if (db.globalThemeCss.trim()) {
        return {
          name: String(db.globalThemeName || "Tema Global"),
          css: db.globalThemeCss,
          updatedAt: String(db.globalThemeUpdatedAt || ""),
          updatedBy: String(db.globalThemeUpdatedBy || "")
        };
      }
      return null;
    }
    if (globalThemeCache && typeof globalThemeCache.css === "string" && globalThemeCache.css.trim()) {
      return globalThemeCache;
    }
    return null;
  }

  function currentLocalTheme() {
    if (!localThemeState || typeof localThemeState !== "object") return null;
    const css = localThemeState.inIdb ? localLargeCssCache : String(localThemeState.css || "");
    if (!css.trim() && !localThemeState.inIdb) return null;
    return {
      name: String(localThemeState.name || "Tema Pribadi"),
      css: css,
      updatedAt: String(localThemeState.updatedAt || ""),
      inIdb: !!localThemeState.inIdb
    };
  }

  function resolveActiveTheme() {
    if (safeMode) return { scope: "safe", name: "Mode Aman", css: "", updatedAt: "" };
    const local = currentLocalTheme();
    if (local && local.css.trim()) {
      return { scope: "local", name: local.name, css: local.css, updatedAt: local.updatedAt };
    }
    const global = currentGlobalTheme();
    if (global && global.css.trim()) {
      return { scope: "global", name: global.name, css: global.css, updatedAt: global.updatedAt, updatedBy: global.updatedBy };
    }
    return { scope: "default", name: "Modern Circuit 3D", css: "", updatedAt: "" };
  }

  function stripCssQuotes(value) {
    return String(value || "").trim().replace(/^['"]|['"]$/g, "").trim();
  }

  function extractCssUrl(rawValue) {
    const text = String(rawValue || "").trim();
    if (!text || text === "none") return "";
    const match = text.match(/^url\(\s*(['"]?)(.+?)\1\s*\)$/i);
    if (!match) return "";
    const url = match[2].trim();
    if (url.startsWith("data:audio/") || url.startsWith("./") || url.startsWith("../")) return url;
    try {
      const parsed = new URL(url, window.location.origin);
      if (parsed.protocol === "https:") return parsed.href;
    } catch (_) {}
    return "";
  }

  function refreshComputedThemeHooks() {
    const root = document.documentElement;
    const styles = getComputedStyle(root);

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      const customColor = stripCssQuotes(styles.getPropertyValue("--simlsp-theme-color"));
      const navyColor = stripCssQuotes(styles.getPropertyValue("--navy"));
      const active = resolveActiveTheme();
      const targetColor = active.scope === "safe"
        ? DEFAULT_THEME_COLOR
        : (customColor || navyColor || DEFAULT_THEME_COLOR);
      themeColorMeta.setAttribute("content", targetColor);
    }

    const preset = stripCssQuotes(styles.getPropertyValue("--simlsp-sfx-preset")).toLowerCase() || "none";
    const enabledRaw = stripCssQuotes(styles.getPropertyValue("--simlsp-sfx-enabled")).toLowerCase();
    const volRaw = parseFloat(stripCssQuotes(styles.getPropertyValue("--simlsp-sfx-volume")));
    const urls = {};
    SFX_EVENTS.forEach(function (ev) {
      const extracted = extractCssUrl(styles.getPropertyValue("--simlsp-sfx-" + ev.key));
      if (extracted) urls[ev.key] = extracted;
    });

    themeCssSfxConfig = {
      preset: enabledRaw === "0" || enabledRaw === "false" || enabledRaw === "off" ? "none" : preset,
      volume: Number.isFinite(volRaw) ? Math.min(1, Math.max(0, volRaw)) : 0.45,
      urls: urls
    };
  }

  function normalizeThemeCssForRuntime(css) {
    let normalized = String(css || "")
      .replace(/#content\s*\.simlsp-view-enter\s*:{1,2}before\b/gi, ".simlsp-theme-transition.is-active::before")
      .replace(/#content\s*\.simlsp-view-enter\s*:{1,2}after\b/gi, ".simlsp-theme-transition.is-active::after");

    const hasCircuitCardAnimation = /@keyframes\s+cyberCardIn\b/i.test(normalized);
    const reportRowAlreadyAnimated = /(?:^|})\s*[^{}]*\.report-row[^{}]*\{[^{}]*\banimation(?:-name)?\s*:/i.test(normalized);
    if (hasCircuitCardAnimation && !reportRowAlreadyAnimated) {
      normalized += "\n\n/* Compatibility: animate queue rows with the Cyber Circuit card entrance. */\n" +
        "#content .report-row{animation:cyberCardIn .45s cubic-bezier(.22,1,.36,1) both;animation-delay:calc(var(--simlsp-stagger,0)*40ms)}\n";
    }
    return normalized;
  }

  function applyActiveTheme() {
    const nodes = ensureStyleNodes();
    const backdrop = ensureBackdropNode();
    ensureTransitionNode();
    ensureRecoveryBar();
    const active = resolveActiveTheme();
    const root = document.documentElement;
    const builtInTheme = document.getElementById("simlspBuiltInThemeStylesheet");

    if (builtInTheme) builtInTheme.disabled = active.scope === "safe";
    if (backdrop) backdrop.style.display = active.scope === "safe" ? "none" : "block";

    if (nodes.customEl) {
      nodes.customEl.textContent = normalizeThemeCssForRuntime(active.css || "");
    }
    if (active.scope === "local" || active.scope === "global") {
      root.setAttribute("data-simlsp-theme", "custom");
      root.setAttribute("data-simlsp-theme-scope", active.scope);
    } else {
      root.removeAttribute("data-simlsp-theme");
      root.removeAttribute("data-simlsp-theme-scope");
    }

    refreshComputedThemeHooks();
  }

  function syncGlobalThemeCacheFromDb() {
    if (typeof db === "undefined" || !db) return;
    if (typeof db.globalThemeCss === "string" && db.globalThemeCss.trim()) {
      const next = {
        name: String(db.globalThemeName || "Tema Global"),
        css: db.globalThemeCss,
        updatedAt: String(db.globalThemeUpdatedAt || ""),
        updatedBy: String(db.globalThemeUpdatedBy || "")
      };
      globalThemeCache = next;
      writeJsonStorage(GLOBAL_THEME_CACHE_KEY, next);
    } else {
      globalThemeCache = null;
      writeJsonStorage(GLOBAL_THEME_CACHE_KEY, null);
    }
    applyActiveTheme();
  }

  async function hydrateAsyncThemeAssets() {
    if (localThemeState && localThemeState.inIdb) {
      const saved = await idbGet("themes", "localCss");
      if (saved && typeof saved.css === "string") {
        localLargeCssCache = saved.css;
        applyActiveTheme();
        if (typeof currentView !== "undefined" && currentView === "settings" && typeof render === "function") {
          render();
        }
      }
    }
    const entries = await Promise.all(SFX_EVENTS.map(async function (ev) {
      const row = await idbGet("sfx", ev.key);
      return [ev.key, row];
    }));
    entries.forEach(function (pair) {
      if (pair[1] && pair[1].dataUrl) customSfxMap[pair[0]] = pair[1];
    });
  }

  function getAudioContext() {
    if (audioCtx) {
      if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
        audioCtx.resume().catch(function () {});
      }
      return audioCtx;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try {
      audioCtx = new Ctx();
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function playSynthTone(ctx, opts) {
    const now = ctx.currentTime + (opts.delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type || "sine";
    osc.frequency.setValueAtTime(opts.freq || 440, now);
    if (opts.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + (opts.dur || 0.08));
    }
    const peak = Math.max(0.001, Math.min(0.4, (opts.vol || 0.4) * 0.28));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (opts.dur || 0.08));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (opts.dur || 0.08) + 0.02);
  }

  function playPresetSfx(preset, eventKey, volume) {
    const ctx = getAudioContext();
    if (!ctx) return;

    const presets = {
      ios: {
        tap: [{ type: "triangle", freq: 920, endFreq: 420, dur: 0.028 }],
        nav: [{ type: "sine", freq: 680, endFreq: 860, dur: 0.045 }],
        open: [{ type: "sine", freq: 440, endFreq: 690, dur: 0.07 }],
        close: [{ type: "sine", freq: 620, endFreq: 380, dur: 0.065 }],
        success: [
          { type: "sine", freq: 659, dur: 0.075, delay: 0 },
          { type: "sine", freq: 880, dur: 0.11, delay: 0.065 },
          { type: "sine", freq: 1175, dur: 0.16, delay: 0.13 }
        ],
        error: [
          { type: "triangle", freq: 240, endFreq: 180, dur: 0.09, delay: 0 },
          { type: "triangle", freq: 195, endFreq: 140, dur: 0.12, delay: 0.1 }
        ],
        notify: [
          { type: "sine", freq: 880, dur: 0.09, delay: 0 },
          { type: "sine", freq: 1318, dur: 0.18, delay: 0.08 }
        ]
      },
      android: {
        tap: [{ type: "sine", freq: 520, endFreq: 310, dur: 0.024 }],
        nav: [{ type: "sine", freq: 580, endFreq: 740, dur: 0.04 }],
        open: [{ type: "triangle", freq: 390, endFreq: 590, dur: 0.06 }],
        close: [{ type: "triangle", freq: 540, endFreq: 340, dur: 0.055 }],
        success: [
          { type: "sine", freq: 523, dur: 0.07, delay: 0 },
          { type: "sine", freq: 784, dur: 0.14, delay: 0.06 }
        ],
        error: [
          { type: "sawtooth", freq: 210, endFreq: 130, dur: 0.14 }
        ],
        notify: [
          { type: "triangle", freq: 740, dur: 0.08, delay: 0 },
          { type: "triangle", freq: 988, dur: 0.15, delay: 0.07 }
        ]
      },
      glass: {
        tap: [{ type: "sine", freq: 1240, endFreq: 980, dur: 0.032 }],
        nav: [{ type: "sine", freq: 980, endFreq: 1320, dur: 0.055 }],
        open: [{ type: "sine", freq: 740, endFreq: 1180, dur: 0.085 }],
        close: [{ type: "sine", freq: 1080, endFreq: 680, dur: 0.075 }],
        success: [
          { type: "sine", freq: 880, dur: 0.09, delay: 0 },
          { type: "sine", freq: 1320, dur: 0.16, delay: 0.07 }
        ],
        error: [{ type: "sine", freq: 310, endFreq: 190, dur: 0.13 }],
        notify: [
          { type: "sine", freq: 1175, dur: 0.1, delay: 0 },
          { type: "sine", freq: 1568, dur: 0.18, delay: 0.08 }
        ]
      },
      pop: {
        tap: [{ type: "sine", freq: 360, endFreq: 720, dur: 0.035 }],
        nav: [{ type: "sine", freq: 440, endFreq: 860, dur: 0.045 }],
        open: [{ type: "sine", freq: 320, endFreq: 680, dur: 0.07 }],
        close: [{ type: "sine", freq: 620, endFreq: 280, dur: 0.06 }],
        success: [
          { type: "sine", freq: 480, endFreq: 720, dur: 0.06, delay: 0 },
          { type: "sine", freq: 720, endFreq: 1080, dur: 0.09, delay: 0.055 }
        ],
        error: [{ type: "triangle", freq: 290, endFreq: 150, dur: 0.12 }],
        notify: [
          { type: "sine", freq: 660, endFreq: 990, dur: 0.08, delay: 0 },
          { type: "sine", freq: 880, endFreq: 1320, dur: 0.11, delay: 0.07 }
        ]
      },
      retro: {
        tap: [{ type: "square", freq: 620, endFreq: 420, dur: 0.03 }],
        nav: [{ type: "square", freq: 520, endFreq: 780, dur: 0.045 }],
        open: [{ type: "square", freq: 440, endFreq: 880, dur: 0.06 }],
        close: [{ type: "square", freq: 740, endFreq: 370, dur: 0.06 }],
        success: [
          { type: "square", freq: 523, dur: 0.06, delay: 0 },
          { type: "square", freq: 659, dur: 0.06, delay: 0.06 },
          { type: "square", freq: 1046, dur: 0.12, delay: 0.12 }
        ],
        error: [
          { type: "sawtooth", freq: 220, dur: 0.08, delay: 0 },
          { type: "sawtooth", freq: 165, dur: 0.14, delay: 0.08 }
        ],
        notify: [
          { type: "square", freq: 784, dur: 0.07, delay: 0 },
          { type: "square", freq: 1046, dur: 0.12, delay: 0.07 }
        ]
      },
      chime: {
        tap: [{ type: "triangle", freq: 840, dur: 0.04 }],
        nav: [{ type: "sine", freq: 720, dur: 0.06 }],
        open: [{ type: "sine", freq: 587, dur: 0.08 }],
        close: [{ type: "sine", freq: 440, dur: 0.08 }],
        success: [
          { type: "sine", freq: 587, dur: 0.1, delay: 0 },
          { type: "sine", freq: 880, dur: 0.18, delay: 0.08 }
        ],
        error: [{ type: "triangle", freq: 260, endFreq: 170, dur: 0.15 }],
        notify: [
          { type: "sine", freq: 988, dur: 0.12, delay: 0 },
          { type: "sine", freq: 1318, dur: 0.22, delay: 0.09 }
        ]
      }
    };

    const alias = preset === "material" ? "android" : preset === "soft" ? "chime" : preset;
    const bank = presets[alias];
    if (!bank) return;
    const notes = bank[eventKey] || bank.tap;
    notes.forEach(function (note) {
      playSynthTone(ctx, Object.assign({}, note, { vol: volume }));
    });
  }

  function playSfx(eventKey) {
    if (safeMode || sfxPrefs.mode === "mute") return;
    const vol = sfxPrefs.volume !== null ? sfxPrefs.volume : themeCssSfxConfig.volume;
    if (vol <= 0) return;

    const customAudio = customSfxMap[eventKey];
    if (customAudio && customAudio.dataUrl) {
      try {
        const audio = new Audio(customAudio.dataUrl);
        audio.volume = vol;
        Promise.resolve(audio.play()).catch(function () {});
        return;
      } catch (_) {}
    }

    const cssUrl = themeCssSfxConfig.urls && themeCssSfxConfig.urls[eventKey];
    if (cssUrl) {
      try {
        const audio = new Audio(cssUrl);
        audio.volume = vol;
        Promise.resolve(audio.play()).catch(function () {});
        return;
      } catch (_) {}
    }

    let preset = themeCssSfxConfig.preset;
    if ((!preset || preset === "none") && sfxPrefs.mode === "on") {
      preset = "ios";
    }
    if (preset && preset !== "none") {
      playPresetSfx(preset, eventKey, vol);
    }
  }

  function maxAnimationMs(elements) {
    let maxMs = 0;
    elements.forEach(function (item) {
      if (!item || !item.el) return;
      try {
        const st = getComputedStyle(item.el, item.pseudo || null);
        const durs = String(st.animationDuration || "0s").split(",");
        const delays = String(st.animationDelay || "0s").split(",");
        const names = String(st.animationName || "none").split(",");
        names.forEach(function (name, idx) {
          if (name.trim() === "none") return;
          const parseT = function (v) {
            const raw = String(v || "0s").trim();
            return raw.endsWith("ms") ? parseFloat(raw) || 0 : (parseFloat(raw) || 0) * 1000;
          };
          const total = parseT(durs[idx % durs.length]) + parseT(delays[idx % delays.length]);
          if (total > maxMs) maxMs = total;
        });
      } catch (_) {}
    });
    return maxMs;
  }

  function applyMotionHooks(viewChanged) {
    if (typeof currentView !== "undefined" && document.body) {
      document.body.dataset.view = authReady && appSession && userProfile ? currentView : "login";
    }
    const content = document.getElementById("content");
    const transitionEl = ensureTransitionNode();
    if (!content) return;

    if (safeMode) {
      clearTimeout(transitionCleanupTimer);
      content.classList.remove("simlsp-view-enter");
      if (transitionEl) transitionEl.classList.remove("is-active");
    } else if (viewChanged) {
      clearTimeout(transitionCleanupTimer);
      content.classList.remove("simlsp-view-enter");
      if (transitionEl) transitionEl.classList.remove("is-active");
      void content.offsetWidth;
      content.classList.add("simlsp-view-enter");
      if (transitionEl) transitionEl.classList.add("is-active");
      const maxMs = maxAnimationMs([
        { el: content },
        { el: content, pseudo: "::before" },
        { el: content, pseudo: "::after" },
        { el: transitionEl },
        { el: transitionEl, pseudo: "::before" },
        { el: transitionEl, pseudo: "::after" }
      ]);
      const clearAfter = Math.max(120, Math.min(5000, maxMs + 80));
      transitionCleanupTimer = window.setTimeout(function () {
        content.classList.remove("simlsp-view-enter");
        if (transitionEl) transitionEl.classList.remove("is-active");
      }, clearAfter);
    }

    const items = content.querySelectorAll(".stat-card, .settings-card, .citizen-cta, .report-mini, .report-row, .asset-area-group");
    items.forEach(function (el, index) {
      el.style.setProperty("--simlsp-stagger", String(Math.min(index, 24)));
    });
  }

  function renderThemeSettingsGroup() {
    const active = resolveActiveTheme();
    const local = currentLocalTheme();
    const global = currentGlobalTheme();
    const manager = typeof isManager === "function" && isManager();
    const effectivePreset = themeCssSfxConfig.preset && themeCssSfxConfig.preset !== "none" ? themeCssSfxConfig.preset : "Tidak diatur tema";
    const volPercent = Math.round((sfxPrefs.volume !== null ? sfxPrefs.volume : themeCssSfxConfig.volume) * 100);

    const activeLabel = active.scope === "safe"
      ? "Mode Aman (Tema dijeda)"
      : active.scope === "local"
        ? "Tema Pribadi: " + active.name
        : active.scope === "global"
          ? "Tema Global Admin: " + active.name
          : "Tema Bawaan Aplikasi: Modern Circuit 3D";

    const activeDetail = active.scope === "local"
      ? "Aktif di perangkat ini (menimpa tema global; aturan lain mengikuti tema aplikasi) · " + formatBytes(utf8ByteLength(active.css)) + (active.updatedAt ? " · " + safeDateText(active.updatedAt) : "")
      : active.scope === "global"
        ? "Diterapkan oleh Admin (" + (active.updatedBy || "Sarpras/Admin") + ") · " + formatBytes(utf8ByteLength(active.css)) + (active.updatedAt ? " · " + safeDateText(active.updatedAt) : "")
        : active.scope === "safe"
          ? "Buka ulang normal atau tekan Aktifkan lagi untuk keluar dari mode aman."
          : "Tema Modern Circuit 3D bawaan aplikasi sedang digunakan.";

    const localPanel =
      '<div class="theme-subpanel">' +
        '<h3>Tema Pribadi (Perangkat Ini)</h3>' +
        '<p>Berlaku hanya di perangkat/browser ini dan menimpa tema global. CSS mengubah bagian yang ditulis; bagian lain tetap memakai tema aplikasi, termasuk efek latar dan transisi.</p>' +
        '<label class="theme-file-label">' +
          '<span>📤 Unggah file tema pribadi (.css)</span>' +
          '<input type="file" id="localThemeCssInput" accept=".css,text/css">' +
        '</label>' +
        '<div class="small-note">' + (local ? 'Tersimpan: <strong>' + safeEsc(local.name) + '</strong> (' + formatBytes(utf8ByteLength(local.css)) + ')' : 'Belum ada tema pribadi pada perangkat ini.') + '</div>' +
        '<div class="action-row">' +
          '<button type="button" class="btn secondary small" data-action="themeDownloadTemplate">Unduh template .css</button>' +
          '<button type="button" class="btn secondary small" data-action="themeExportActiveCss">Ekspor paket .css aktif</button>' +
          '<button type="button" class="btn danger small" data-theme-safe-reset="1" data-action="themeResetLocal" ' + (local ? "" : "disabled") + '>Hapus tema pribadi</button>' +
        '</div>' +
      '</div>';

    const globalPanel = manager
      ? '<div class="theme-subpanel">' +
          '<h3>Tema Global Bawaan (Semua Pengguna)</h3>' +
          '<p>Diunggah oleh Sarpras/Admin atau Pemilik Sistem dan disinkronkan via Supabase ke semua Warga &amp; Admin yang belum memakai tema pribadi. Maksimal 200 KB.</p>' +
          '<label class="theme-file-label' + (globalUploadBusy ? " is-disabled" : "") + '">' +
            '<span>' + (globalUploadBusy ? "⏳ Menyimpan tema global…" : "☁️ Unggah tema global (.css)") + '</span>' +
            '<input type="file" id="globalThemeCssInput" accept=".css,text/css"' + (globalUploadBusy ? " disabled" : "") + '>' +
          '</label>' +
          '<div class="small-note">' + (global ? 'Tema global aktif: <strong>' + safeEsc(global.name) + '</strong> (' + formatBytes(utf8ByteLength(global.css)) + ')' : 'Belum ada tema global (semua pengguna memakai bawaan aplikasi).') + '</div>' +
          '<div class="action-row">' +
            '<button type="button" class="btn danger small" data-theme-safe-reset="1" data-action="themeClearGlobal" ' + (global && !globalUploadBusy ? "" : "disabled") + '>Hapus tema global</button>' +
          '</div>' +
        '</div>'
      : '<div class="theme-subpanel">' +
          '<h3>Tema Global Bawaan (Dari Admin)</h3>' +
          '<p>Tema bawaan dari Sarpras/Admin otomatis diterapkan saat tersedia. Anda tetap dapat menimpanya dengan mengunggah tema pribadi di sebelah.</p>' +
          '<div class="small-note">' + (global ? 'Tema global tersedia: <strong>' + safeEsc(global.name) + '</strong> · oleh ' + safeEsc(global.updatedBy || "Admin") : 'Saat ini belum ada tema global dari Admin.') + '</div>' +
        '</div>';

    const sfxRows = SFX_EVENTS.map(function (ev) {
      const custom = customSfxMap[ev.key];
      const hasCssUrl = !!(themeCssSfxConfig.urls && themeCssSfxConfig.urls[ev.key]);
      const sourceText = custom
        ? "Audio kustom: " + safeEsc(custom.name || "file") + " (" + formatBytes(custom.size) + ")"
        : hasCssUrl
          ? "Dari URL/data CSS tema"
          : "Mengikuti preset CSS (" + safeEsc(effectivePreset) + ")";
      return (
        '<div class="theme-sfx-event-row">' +
          '<div class="theme-sfx-event-copy">' +
            '<strong>' + safeEsc(ev.label) + '</strong>' +
            '<small>' + sourceText + '</small>' +
          '</div>' +
          '<div class="theme-sfx-event-actions">' +
            '<button type="button" class="btn secondary small" data-action="themeTestSfx" data-sfx-event="' + ev.key + '">Tes</button>' +
            '<label class="btn secondary small theme-sfx-mini-pick">Audio<input type="file" data-sfx-upload="' + ev.key + '" accept="audio/*,.mp3,.wav,.ogg,.m4a,.webm"></label>' +
            (custom ? '<button type="button" class="btn danger small" data-action="themeClearSfx" data-sfx-event="' + ev.key + '">×</button>' : '') +
          '</div>' +
        '</div>'
      );
    }).join("");

    const sfxPanel =
      '<div class="theme-sfx-box">' +
        '<div class="theme-sfx-controls">' +
          '<div class="field">' +
            '<label for="themeSfxModeSelect">Suara SFX antarmuka</label>' +
            '<select id="themeSfxModeSelect">' +
              '<option value="follow"' + (sfxPrefs.mode === "follow" ? " selected" : "") + '>Ikuti file tema CSS (preset: ' + safeEsc(effectivePreset) + ')</option>' +
              '<option value="on"' + (sfxPrefs.mode === "on" ? " selected" : "") + '>Selalu aktif (fallback iOS)</option>' +
              '<option value="mute"' + (sfxPrefs.mode === "mute" ? " selected" : "") + '>Bisukan (Mute) di perangkat ini</option>' +
            '</select>' +
          '</div>' +
          '<div class="field">' +
            '<label for="themeSfxVolumeRange">Volume SFX (<span id="themeSfxVolumeLabel">' + volPercent + '%</span>)</label>' +
            '<input id="themeSfxVolumeRange" type="range" min="0" max="100" step="5" value="' + volPercent + '">' +
          '</div>' +
          '<button type="button" class="btn secondary small" data-action="themeTestSfx" data-sfx-event="success">Tes suara</button>' +
        '</div>' +
        '<details class="theme-sfx-custom-details">' +
          '<summary>Atur / unggah file suara SFX kustom per aksi (MP3, WAV, OGG)</summary>' +
          '<p class="small-note" style="margin:6px 0 0">Opsional: suara yang diunggah di sini disimpan di perangkat ini. Klik "Ekspor paket .css aktif" di atas bila ingin menggabungkan CSS + audio ke satu file .css untuk dibagikan atau dijadikan Tema Global.</p>' +
          '<div class="theme-sfx-event-grid">' + sfxRows + '</div>' +
        '</details>' +
      '</div>';

    return (
      '<section class="settings-group" id="themeCustomizerGroup">' +
        '<div class="settings-group-head">' +
          '<h2>Tema tampilan &amp; SFX</h2>' +
          '<p>Unggah file .css untuk mengubah warna, font, radius, animasi, transisi, atau SFX. Bagian yang tidak diatur dalam file tetap mengikuti tema aplikasi.</p>' +
        '</div>' +
        '<div class="grid settings-grid">' +
          '<section class="card settings-card theme-settings-card" id="themeCustomizerCard">' +
            '<div class="theme-settings-head">' +
              '<div class="theme-settings-head-copy">' +
                '<div class="stat-icon">🎨</div>' +
                '<div><h2>Unggah Tema Kustom (.css)</h2><p>Gunakan CSS sebagai lapisan gaya; aturan yang ditulis menimpa tema aplikasi, sedangkan efek bawaan tetap berjalan jika tidak ditimpa. Tekan <strong>Alt+Shift+T</strong> atau buka <code>?safe_theme=1</code> kapan saja untuk Mode Aman.</p></div>' +
              '</div>' +
              (safeMode ? '<button type="button" class="btn small" data-theme-safe-reset="1" data-action="themeExitSafeMode">Keluar Mode Aman</button>' : '<button type="button" class="btn secondary small" data-action="themeEnterSafeMode">Jeda Tema (Mode Aman)</button>') +
            '</div>' +
            '<div class="theme-status-box">' +
              '<div class="theme-status-row"><strong>Status aktif: ' + safeEsc(activeLabel) + '</strong><span class="badge ' + (active.scope === "default" ? "" : "work") + '">' + safeEsc(active.scope.toUpperCase()) + '</span></div>' +
              '<div class="theme-status-meta">' + safeEsc(activeDetail) + '</div>' +
            '</div>' +
            '<div class="theme-panels">' + localPanel + globalPanel + '</div>' +
            sfxPanel +
          '</section>' +
        '</div>' +
      '</section>'
    );
  }

  function injectThemeSettingsSection() {
    const content = document.getElementById("content");
    if (!content || document.getElementById("themeCustomizerGroup")) return;
    const anchor = document.getElementById("phase1ProfileHeading") || content.lastElementChild;
    const html = renderThemeSettingsGroup();
    const groups = content.querySelectorAll(":scope > .settings-group");
    if (groups.length >= 1) {
      groups[groups.length - 1].insertAdjacentHTML("beforebegin", html);
    } else if (anchor) {
      anchor.insertAdjacentHTML("beforebegin", html);
    } else {
      content.insertAdjacentHTML("beforeend", html);
    }
  }

  function readFileAsText(file) {
    if (file.text) return file.text();
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || "")); };
      reader.onerror = function () { reject(new Error("File gagal dibaca.")); };
      reader.readAsText(file);
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || "")); };
      reader.onerror = function () { reject(new Error("File audio gagal dibaca.")); };
      reader.readAsDataURL(file);
    });
  }

  async function handleLocalThemeUpload(file) {
    if (!file) return;
    if (!/\.css$/i.test(file.name) && file.type !== "text/css") {
      safeToast("Pilih file tema berekstensi .css.");
      playSfx("error");
      return;
    }
    if (file.size > MAX_LOCAL_CSS_BYTES) {
      safeToast("Ukuran file tema pribadi maksimal 512 KB.");
      playSfx("error");
      return;
    }
    try {
      const raw = await readFileAsText(file);
      const cleaned = sanitizeThemeCss(raw);
      const bytes = utf8ByteLength(cleaned.css);
      if (bytes > MAX_LOCAL_CSS_BYTES) {
        safeToast("Ukuran CSS setelah diproses melebihi 512 KB.");
        playSfx("error");
        return;
      }
      const meta = {
        name: file.name,
        updatedAt: new Date().toISOString(),
        inIdb: bytes > MAX_INLINE_LOCAL_STORAGE_BYTES
      };
      if (meta.inIdb) {
        const storedIdb = await idbSet("themes", "localCss", { css: cleaned.css, name: file.name });
        if (!storedIdb) throw new Error("Penyimpanan perangkat tidak mencukupi untuk tema besar.");
        localLargeCssCache = cleaned.css;
        writeJsonStorage(LOCAL_THEME_KEY, meta);
      } else {
        await idbSet("themes", "localCss", null);
        localLargeCssCache = "";
        const saved = writeJsonStorage(LOCAL_THEME_KEY, Object.assign({ css: cleaned.css }, meta));
        if (!saved) {
          const fallbackIdb = await idbSet("themes", "localCss", { css: cleaned.css, name: file.name });
          if (!fallbackIdb) throw new Error("Penyimpanan browser penuh.");
          meta.inIdb = true;
          localLargeCssCache = cleaned.css;
          writeJsonStorage(LOCAL_THEME_KEY, meta);
        }
      }
      localThemeState = meta.inIdb ? meta : Object.assign({ css: cleaned.css }, meta);
      safeMode = false;
      applyActiveTheme();
      if (typeof render === "function") render();
      playSfx("success");
      safeToast(cleaned.warnings.length
        ? "Tema pribadi diterapkan dengan catatan: " + cleaned.warnings[0]
        : "Tema pribadi diterapkan. Tekan Alt+Shift+T jika ingin Mode Aman.");
    } catch (error) {
      playSfx("error");
      safeToast(error && error.message ? error.message : "Tema pribadi gagal diterapkan.");
    }
  }

  async function resetLocalTheme() {
    localThemeState = null;
    localLargeCssCache = "";
    writeJsonStorage(LOCAL_THEME_KEY, null);
    await idbSet("themes", "localCss", null);
    safeMode = false;
    applyActiveTheme();
    if (typeof render === "function") render();
    playSfx("close");
    safeToast("Tema pribadi dihapus.");
  }

  async function handleGlobalThemeUpload(file) {
    if (!file) return;
    if (typeof isManager !== "function" || !isManager()) {
      safeToast("Hanya Sarpras/Admin atau Pemilik Sistem yang dapat mengatur tema global.");
      playSfx("error");
      return;
    }
    if (typeof sharedDataReady === "undefined" || !sharedDataReady) {
      safeToast("Sinkronisasi Supabase belum aktif. Muat ulang data bersama terlebih dahulu.");
      playSfx("error");
      return;
    }
    if (!/\.css$/i.test(file.name) && file.type !== "text/css") {
      safeToast("Pilih file tema berekstensi .css.");
      playSfx("error");
      return;
    }
    if (file.size > MAX_GLOBAL_CSS_BYTES) {
      safeToast("Ukuran file tema global maksimal 200 KB.");
      playSfx("error");
      return;
    }
    globalUploadBusy = true;
    if (typeof render === "function") render();
    try {
      const raw = await readFileAsText(file);
      const cleaned = sanitizeThemeCss(raw);
      if (utf8ByteLength(cleaned.css) > MAX_GLOBAL_CSS_BYTES) {
        throw new Error("Ukuran CSS tema global melebihi 200 KB.");
      }
      const prev = {
        css: db.globalThemeCss || "",
        name: db.globalThemeName || "",
        updatedAt: db.globalThemeUpdatedAt || "",
        updatedBy: db.globalThemeUpdatedBy || ""
      };
      db.globalThemeCss = cleaned.css;
      db.globalThemeName = file.name;
      db.globalThemeUpdatedAt = new Date().toISOString();
      db.globalThemeUpdatedBy = typeof currentActor !== "undefined" ? String(currentActor || "Admin") : "Admin";
      if (!saveDb()) {
        db.globalThemeCss = prev.css;
        db.globalThemeName = prev.name;
        db.globalThemeUpdatedAt = prev.updatedAt;
        db.globalThemeUpdatedBy = prev.updatedBy;
        throw new Error("Tema gagal disimpan ke penyimpanan lokal.");
      }
      if (typeof syncSharedData === "function") {
        const synced = await syncSharedData();
        if (!synced) {
          throw new Error("Tema tersimpan lokal, namun gagal dikirim ke Supabase.");
        }
      }
      syncGlobalThemeCacheFromDb();
      playSfx("success");
      safeToast(cleaned.warnings.length
        ? "Tema global disimpan dengan catatan: " + cleaned.warnings[0]
        : "Tema global berhasil diunggah dan disinkronkan ke semua pengguna.");
    } catch (error) {
      playSfx("error");
      safeToast(error && error.message ? error.message : "Tema global gagal diunggah.");
    } finally {
      globalUploadBusy = false;
      if (typeof render === "function") render();
    }
  }

  async function clearGlobalTheme() {
    if (typeof isManager !== "function" || !isManager()) return;
    if (typeof sharedDataReady === "undefined" || !sharedDataReady) {
      safeToast("Sinkronisasi Supabase belum aktif.");
      playSfx("error");
      return;
    }
    if (!confirm("Hapus tema global bawaan? Pengguna yang tidak memakai tema pribadi akan kembali ke tampilan standar SIM-LSP.")) return;
    globalUploadBusy = true;
    if (typeof render === "function") render();
    try {
      db.globalThemeCss = "";
      db.globalThemeName = "";
      db.globalThemeUpdatedAt = "";
      db.globalThemeUpdatedBy = "";
      saveDb();
      if (typeof syncSharedData === "function") await syncSharedData();
      syncGlobalThemeCacheFromDb();
      playSfx("close");
      safeToast("Tema global dihapus.");
    } catch (error) {
      playSfx("error");
      safeToast(error && error.message ? error.message : "Gagal menghapus tema global.");
    } finally {
      globalUploadBusy = false;
      if (typeof render === "function") render();
    }
  }

  async function handleCustomSfxUpload(eventKey, file) {
    if (!file || !eventKey) return;
    if (file.size > MAX_SFX_FILE_BYTES) {
      safeToast("Ukuran satu file audio SFX maksimal 512 KB.");
      playSfx("error");
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      if (!dataUrl.startsWith("data:audio/")) {
        throw new Error("Pilih file audio MP3, WAV, OGG, M4A, atau WebM.");
      }
      const item = { name: file.name, size: file.size, type: file.type, dataUrl: dataUrl };
      const ok = await idbSet("sfx", eventKey, item);
      if (!ok) throw new Error("Gagal menyimpan audio SFX di perangkat.");
      customSfxMap[eventKey] = item;
      if (typeof render === "function") render();
      playSfx(eventKey);
      safeToast("Audio SFX untuk aksi \"" + eventKey + "\" disimpan.");
    } catch (error) {
      playSfx("error");
      safeToast(error && error.message ? error.message : "Audio SFX gagal disimpan.");
    }
  }

  async function clearCustomSfx(eventKey) {
    delete customSfxMap[eventKey];
    await idbSet("sfx", eventKey, null);
    if (typeof render === "function") render();
    safeToast("Audio SFX kustom dihapus.");
  }

  function buildStarterCssTemplate() {
    return [
      "/* ==========================================================================",
      "   SIM-LSP Starter Theme Template (.css)",
      "   Unggah file ini di Pengaturan -> Tema tampilan & SFX.",
      "   Semua variabel di bawah bebas diubah agar tampil ala iOS / Android.",
      "   ========================================================================== */",
      "",
      "/* Opsional: impor font dari Google Fonts / Bunny Fonts */",
      "/* @import url(\"https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap\"); */",
      "",
      ":root {",
      "  /* 1. Warna utama & permukaan */",
      "  --bg: #0f172a;",
      "  --paper: rgba(30, 41, 59, 0.78);",
      "  --ink: #f1f5f9;",
      "  --muted: #94a3b8;",
      "  --navy: #0b1220;",
      "  --teal: #38bdf8;",
      "  --teal-dark: #0284c7;",
      "  --mint: rgba(56, 189, 248, 0.16);",
      "  --line: rgba(148, 163, 184, 0.22);",
      "  --shadow: 0 18px 42px rgba(2, 6, 23, 0.45);",
      "  --simlsp-theme-color: #0b1220; /* Warna status bar Android/PWA */",
      "",
      "  /* 2. Tipografi & ukuran sudut (radius) tombol, kartu, input, modal */",
      "  --font-sans: \"Plus Jakarta Sans\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif;",
      "  --radius: 22px;",
      "  --card-radius: 22px;",
      "  --btn-radius: 999px;",
      "  --input-radius: 14px;",
      "  --modal-radius: 28px;",
      "  --badge-radius: 999px;",
      "",
      "  /* 3. SFX Tema bawaan engine (pilihan: none | ios | android | glass | pop | retro | chime) */",
      "  --simlsp-sfx-preset: ios;",
      "  --simlsp-sfx-volume: 0.45;",
      "  /* Opsional URL audio kustom per event:",
      "  --simlsp-sfx-tap: url(\"data:audio/wav;base64,...\");",
      "  --simlsp-sfx-nav: url(\"...\");",
      "  --simlsp-sfx-open: url(\"...\");",
      "  --simlsp-sfx-close: url(\"...\");",
      "  --simlsp-sfx-success: url(\"...\");",
      "  --simlsp-sfx-error: url(\"...\");",
      "  --simlsp-sfx-notify: url(\"...\");",
      "  */",
      "}",
      "",
      "/* 4. Latar bergerak / wallpaper animasi (#simlspThemeBackdrop selalu di belakang app) */",
      ".simlsp-theme-backdrop {",
      "  display: block;",
      "  background:",
      "    radial-gradient(circle at 18% 20%, rgba(56, 189, 248, 0.28), transparent 45%),",
      "    radial-gradient(circle at 82% 78%, rgba(168, 85, 247, 0.25), transparent 45%),",
      "    linear-gradient(145deg, #090d16, #0f172a);",
      "  background-size: 160% 160%;",
      "  animation: simlspAuroraShift 14s ease-in-out infinite alternate;",
      "}",
      "",
      "body { background: transparent; }",
      "",
      "/* 5. Efek kaca (glassmorphism) ala iOS / Material You */",
      ".topbar {",
      "  background: rgba(15, 23, 42, 0.72);",
      "  backdrop-filter: blur(20px) saturate(160%);",
      "  border-bottom-color: var(--line);",
      "}",
      ".card, .stat-card, .content-panel, .modal, .citizen-cta, .citizen-latest-card, .identity {",
      "  background: var(--paper);",
      "  backdrop-filter: blur(18px) saturate(140%);",
      "  border-color: var(--line);",
      "  color: var(--ink);",
      "}",
      ".field input, .field select, .field textarea, .toolbar input, .toolbar select {",
      "  background: rgba(15, 23, 42, 0.65);",
      "  border-color: var(--line);",
      "  color: var(--ink);",
      "}",
      ".btn.secondary { background: rgba(255, 255, 255, 0.08); color: var(--ink); border-color: var(--line); }",
      ".report-row:hover, .my-report-row:hover { background: rgba(255, 255, 255, 0.05); }",
      ".detail-item, .action-box, .report-progress, .theme-status-box, .theme-subpanel, .theme-sfx-box { background: rgba(15, 23, 42, 0.55); border-color: var(--line); }",
      "",
      "/* 6. Transisi halaman, animasi berurutan kartu (--simlsp-stagger), & efek sentuh (.simlsp-pressing) */",
      "#content.simlsp-view-enter {",
      "  animation: simlspPageSlideIn 0.36s cubic-bezier(0.22, 1, 0.36, 1) both;",
      "}",
      ".stat-card, .settings-card, .citizen-cta {",
      "  animation: simlspCardPop 0.4s cubic-bezier(0.22, 1, 0.36, 1) both;",
      "  animation-delay: calc(var(--simlsp-stagger, 0) * 38ms);",
      "  transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.2s ease;",
      "}",
      ".modal-backdrop.show .modal.simlsp-modal-enter {",
      "  animation: simlspSheetUp 0.34s cubic-bezier(0.22, 1, 0.36, 1) both;",
      "}",
      ".btn, .nav button, .citizen-cta {",
      "  transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s ease, box-shadow 0.2s ease;",
      "}",
      ".simlsp-pressing { transform: scale(0.965) !important; }",
      "",
      "@keyframes simlspAuroraShift {",
      "  from { background-position: 0% 20%; }",
      "  to { background-position: 100% 80%; }",
      "}",
      "@keyframes simlspPageSlideIn {",
      "  from { opacity: 0; transform: translateY(12px) scale(0.992); }",
      "  to { opacity: 1; transform: translateY(0) scale(1); }",
      "}",
      "@keyframes simlspCardPop {",
      "  from { opacity: 0; transform: translateY(14px) scale(0.97); }",
      "  to { opacity: 1; transform: translateY(0) scale(1); }",
      "}",
      "@keyframes simlspSheetUp {",
      "  from { opacity: 0; transform: translateY(28px) scale(0.98); }",
      "  to { opacity: 1; transform: translateY(0) scale(1); }",
      "}"
    ].join("\n");
  }

  function downloadTextFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || "text/css;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function exportActiveThemeBundle() {
    const active = resolveActiveTheme();
    let baseCss = active.css;
    if (!baseCss && active.scope === "default") {
      const builtInLink = document.getElementById("simlspBuiltInThemeStylesheet");
      const href = builtInLink && builtInLink.getAttribute("href");
      if (href) {
        try {
          const resp = await fetch(href);
          if (resp.ok) baseCss = await resp.text();
        } catch (_) {}
      }
    }
    if (!baseCss) baseCss = buildStarterCssTemplate();
    const customVars = [];
    SFX_EVENTS.forEach(function (ev) {
      const item = customSfxMap[ev.key];
      if (item && item.dataUrl) {
        customVars.push("  --simlsp-sfx-" + ev.key + ": url(\"" + item.dataUrl + "\");");
      }
    });
    const bundled = customVars.length
      ? baseCss + "\n\n/* Paket audio SFX tersemat */\n:root {\n" + customVars.join("\n") + "\n}\n"
      : baseCss;
    downloadTextFile("sim-lsp-theme-bundle.css", bundled, "text/css;charset=utf-8");
    playSfx("success");
    safeToast("Paket tema .css berhasil diekspor.");
  }

  function bindUiHooks() {
    if (typeof render === "function") {
      const baseRender = render;
      render = function () {
        const prevView = typeof currentView !== "undefined" ? currentView : "";
        baseRender.apply(this, arguments);
        if (typeof authReady !== "undefined" && authReady && appSession && userProfile && typeof currentView !== "undefined") {
          if (currentView === "settings") {
            injectThemeSettingsSection();
          }
          const changed = currentView !== lastAnimatedView || prevView !== currentView;
          lastAnimatedView = currentView;
          applyMotionHooks(changed);
        } else {
          lastAnimatedView = "";
          applyMotionHooks(false);
        }
      };
    }

    if (typeof toast === "function") {
      const baseToast = toast;
      toast = function (message) {
        baseToast.apply(this, arguments);
        const text = String(message || "").toLowerCase();
        if (/gagal|ditolak|tidak dapat|belum|salah|penuh|kosong|diblokir|konflik/.test(text)) {
          playSfx("error");
        } else if (/berhasil|disimpan|tersimpan|dikirim|diperbarui|selesai|diterapkan|diaktifkan|diunggah|dihapus/.test(text)) {
          playSfx("success");
        } else {
          playSfx("notify");
        }
      };
    }

    if (typeof showDetail === "function") {
      const baseShowDetail = showDetail;
      showDetail = function () {
        const res = baseShowDetail.apply(this, arguments);
        const modal = document.querySelector("#modalBackdrop .modal");
        if (modal) {
          modal.classList.remove("simlsp-modal-enter");
          void modal.offsetWidth;
          modal.classList.add("simlsp-modal-enter");
          window.setTimeout(function () {
            modal.classList.remove("simlsp-modal-enter");
          }, 900);
        }
        playSfx("open");
        return res;
      };
    }

    if (typeof hideDetail === "function") {
      const baseHideDetail = hideDetail;
      hideDetail = function () {
        const backdrop = document.getElementById("modalBackdrop");
        const wasOpen = backdrop && backdrop.classList.contains("show");
        const res = baseHideDetail.apply(this, arguments);
        if (wasOpen) playSfx("close");
        return res;
      };
    }

    if (typeof setMobileDrawer === "function") {
      const baseSetMobileDrawer = setMobileDrawer;
      setMobileDrawer = function (open) {
        const sidebar = document.getElementById("appSidebar");
        const wasOpen = sidebar && sidebar.classList.contains("open");
        const res = baseSetMobileDrawer.apply(this, arguments);
        if (open && !wasOpen) playSfx("open");
        else if (!open && wasOpen) playSfx("close");
        return res;
      };
    }

    document.addEventListener("pointerdown", function (event) {
      const target = event.target.closest(".btn, .nav button, .mobile-nav button, .citizen-cta, .report-mini, .report-row, .asset-profile-card, .icon-btn");
      if (!target) return;
      target.classList.add("simlsp-pressing");
      window.setTimeout(function () {
        target.classList.remove("simlsp-pressing");
      }, 170);
    }, { passive: true });

    document.addEventListener("click", function (event) {
      const navBtn = event.target.closest("#sideNav button[data-view], #mobileNav button[data-view]");
      if (navBtn) {
        playSfx("nav");
        return;
      }

      const actionBtn = event.target.closest("[data-action]");
      if (actionBtn) {
        const action = actionBtn.getAttribute("data-action");
        if (action === "themeResetLocal") {
          void resetLocalTheme();
          return;
        }
        if (action === "themeClearGlobal") {
          void clearGlobalTheme();
          return;
        }
        if (action === "themeDownloadTemplate") {
          downloadTextFile("sim-lsp-theme-template.css", buildStarterCssTemplate(), "text/css;charset=utf-8");
          playSfx("success");
          safeToast("Template tema .css diunduh.");
          return;
        }
        if (action === "themeExportActiveCss") {
          void exportActiveThemeBundle();
          return;
        }
        if (action === "themeEnterSafeMode") {
          safeMode = true;
          applyActiveTheme();
          if (typeof render === "function") render();
          safeToast("Mode Aman aktif. Tema kustom dijeda sementara.");
          return;
        }
        if (action === "themeExitSafeMode") {
          safeMode = false;
          applyActiveTheme();
          if (typeof render === "function") render();
          playSfx("open");
          safeToast("Tema kustom diaktifkan kembali.");
          return;
        }
        if (action === "themeTestSfx") {
          const evKey = actionBtn.getAttribute("data-sfx-event") || "success";
          const prevMode = sfxPrefs.mode;
          if (prevMode === "mute") {
            safeToast("SFX sedang dibisukan. Ubah pilihan suara terlebih dahulu untuk mendengar tes.");
            return;
          }
          if (!themeCssSfxConfig.preset || themeCssSfxConfig.preset === "none") {
            if (!customSfxMap[evKey] && !(themeCssSfxConfig.urls && themeCssSfxConfig.urls[evKey]) && prevMode === "follow") {
              playPresetSfx("ios", evKey, sfxPrefs.volume !== null ? sfxPrefs.volume : 0.45);
              return;
            }
          }
          playSfx(evKey);
          return;
        }
        if (action === "themeClearSfx") {
          const evKey = actionBtn.getAttribute("data-sfx-event");
          if (evKey) void clearCustomSfx(evKey);
          return;
        }
      }

      const tapTarget = event.target.closest(".btn, .citizen-cta, .report-mini, .report-row, .asset-profile-card, .icon-btn, summary");
      if (tapTarget && !tapTarget.closest("[data-action='themeTestSfx']")) {
        playSfx("tap");
      }
    });

    document.addEventListener("change", function (event) {
      const target = event.target;
      if (!target) return;
      if (target.id === "localThemeCssInput") {
        void handleLocalThemeUpload(target.files && target.files[0]);
        target.value = "";
        return;
      }
      if (target.id === "globalThemeCssInput") {
        void handleGlobalThemeUpload(target.files && target.files[0]);
        target.value = "";
        return;
      }
      if (target.id === "themeSfxModeSelect") {
        sfxPrefs.mode = ["follow", "on", "mute"].includes(target.value) ? target.value : "follow";
        saveSfxPrefs();
        if (sfxPrefs.mode !== "mute") playSfx("tap");
        return;
      }
      if (target.id === "themeSfxVolumeRange") {
        const val = Math.min(100, Math.max(0, Number(target.value || 0)));
        sfxPrefs.volume = val / 100;
        saveSfxPrefs();
        const label = document.getElementById("themeSfxVolumeLabel");
        if (label) label.textContent = val + "%";
        playSfx("tap");
        return;
      }
      const sfxUploadKey = target.getAttribute && target.getAttribute("data-sfx-upload");
      if (sfxUploadKey) {
        void handleCustomSfxUpload(sfxUploadKey, target.files && target.files[0]);
        target.value = "";
      }
    });

    document.addEventListener("input", function (event) {
      if (event.target && event.target.id === "themeSfxVolumeRange") {
        const val = Math.min(100, Math.max(0, Number(event.target.value || 0)));
        const label = document.getElementById("themeSfxVolumeLabel");
        if (label) label.textContent = val + "%";
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.altKey && event.shiftKey && String(event.key || "").toLowerCase() === "t") {
        event.preventDefault();
        safeMode = !safeMode;
        applyActiveTheme();
        if (typeof render === "function") render();
        safeToast(safeMode ? "Mode Aman tema aktif (Alt+Shift+T)." : "Tema kustom diaktifkan kembali.");
      }
    });

    const badgeObserver = new MutationObserver(function () {
      const badgeEl = document.getElementById("phase1NotificationBadge");
      if (!badgeEl) return;
      const count = badgeEl.hidden ? 0 : Number(badgeEl.textContent || 0);
      if (lastSeenUnreadBadge >= 0 && count > lastSeenUnreadBadge) {
        playSfx("notify");
      }
      lastSeenUnreadBadge = count;
    });
    if (document.body) {
      badgeObserver.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["hidden"] });
    }
  }

  window.simlspThemeSyncGlobal = syncGlobalThemeCacheFromDb;
  window.simlspThemePlaySfx = playSfx;
  window.simlspThemeApply = applyActiveTheme;

  applyActiveTheme();
  bindUiHooks();
  void hydrateAsyncThemeAssets();
})();
