/* Behaviour collector (owner 04.12.2026): «Custom Behavior Collector: meaningful interactions, reading time, scroll depth,
   clicks and navigation. First-party anonymous visitor profiles with consent-compliant tracking. Capture meaningful
   behavioral events efficiently, without excessive requests or server load.»

   Per page view it measures active reading time, the deepest point of the article text that came into view and a few
   meaningful clicks. Events wait in memory and leave at most twice: once after 15 s (so a bounce is still seen) and once
   when the page is hidden or closed. Sinks: window.ccEvents + the "cc:flush" event on document (always, local), and a
   PostHog batch (only when <meta name="cc-ph"> exists AND the reader allowed analytics; anonymous events, no cookies).
   The reading sequence goes into the reader profile of journey.js (ccJ.seq), under the same consent rule.
   Docs: growth/seo/BEHAVIOR_AND_POSTHOG.md */
(function () {
  "use strict";
  var CAP = 1800, IDLE = 30000, EARLY = 15000, SESSION = 18e5, MAXSEQ = 30, MAXEV = 60;
  var doc = document, root = doc.documentElement;

  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* storage unavailable */ } }
  function ss(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  // same rule as journey.js: analytics allowed in the banner text that mentions the reading memory
  function consent() { return ls("cc-consent") === "granted" && ls("cc-consent-v") === "2"; }
  function uuid() {
    var c = window.crypto;
    if (c && c.randomUUID) return c.randomUUID();
    var b = new Uint8Array(16), i, h = "";
    if (c && c.getRandomValues) c.getRandomValues(b); else for (i = 0; i < 16; i++) b[i] = Math.random() * 256;
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    for (i = 0; i < 16; i++) h += (b[i] + 256).toString(16).slice(1) + (i === 3 || i === 5 || i === 7 || i === 9 ? "-" : "");
    return h;
  }
  function fnv(s) {
    var h = 2166136261, i;
    for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  // ---- anonymous id: created only after consent, removed when there is none; never derived from the device
  var aid = "";
  function ensureAid() {
    if (aid) return aid;
    if (!consent()) return "";
    aid = ls("cc-aid") || "";
    if (aid.length < 16) { aid = uuid(); lsSet("cc-aid", aid); }
    return aid;
  }
  function dropAid() { aid = ""; lsDel("cc-aid"); }
  if (consent()) ensureAid(); else dropAid();

  // ---- experiments: a stable bucket from a hash, no SDK, no request
  var exp = {};
  window.ccExp = function (name, variants) {
    if (exp[name]) return exp[name];
    var seed = ensureAid();
    if (!seed) { seed = ss("cc-xs"); if (!seed) { seed = uuid(); ssSet("cc-xs", seed); } }   // no consent: one bucket per tab session
    return (exp[name] = variants[fnv(seed + "|" + name) % variants.length]);
  };
  root.dataset.expSmart = window.ccExp("smart_order", ["rules", "reco"]);   // read by the recommendation script

  // ---- the reader profile of journey.js (reading sequence)
  var J = window.ccJ || {}, prof = J.profile ? J.profile() : null;
  var art = doc.querySelector("article[data-jid]");
  var id = art ? art.getAttribute("data-jid") : "", cat = art ? (art.getAttribute("data-jcat") || "") : "";
  var prose = art ? art.querySelector(".prose") : null;
  var active = 0, depth = 0, base = 0, ent = null, ref = "";

  if (art) {
    var cur = ss("cc-ref");
    if (cur === id) ref = ss("cc-ref0") || ""; else { ref = cur || ""; ssSet("cc-ref0", ref); ssSet("cc-ref", id); }
    if (prof) {
      if (!Array.isArray(prof.seq)) prof.seq = [];
      var last = prof.seq[prof.seq.length - 1];
      if (last && last.id === id && Date.now() - last.t < SESSION) { ent = last; base = last.s || 0; }   // reload: continue the same entry
      else { ent = { id: id, cat: cat, t: Date.now(), s: 0, d: 0 }; prof.seq.push(ent); if (prof.seq.length > MAXSEQ) prof.seq.splice(0, prof.seq.length - MAXSEQ); }
      if (J.save) J.save();
    }
  }
  function syncSeq() {
    if (!ent) return;
    ent.s = Math.round(base + active);
    ent.d = Math.max(ent.d || 0, depth);
    if (J.save) J.save();
  }

  // ---- active reading time: visible tab and some input within the last 30 s; a 1 s tick, capped at 30 minutes
  var act = Date.now(), prev = act;
  function touch() { act = Date.now(); }
  ["scroll", "pointermove", "pointerdown", "keydown", "touchstart", "wheel"].forEach(function (n) { window.addEventListener(n, touch, { passive: true }); });
  setInterval(function () {
    var n = Date.now(), dt = n - prev;
    prev = n;
    if (doc.visibilityState !== "hidden" && n - act < IDLE) active = Math.min(CAP, active + Math.min(dt, 2000) / 1000);
  }, 1000);

  // ---- scroll depth: the share of the article text (other pages: the document) that has come into view
  var queued = false;
  function measure() {
    queued = false;
    var pct;
    if (prose) {
      var r = prose.getBoundingClientRect();
      if (r.height < 1) return;
      pct = (window.innerHeight - r.top) / r.height;
    } else pct = (window.scrollY + window.innerHeight) / Math.max(root.scrollHeight, 1);
    pct = Math.round(Math.max(0, Math.min(1, pct)) * 100);
    if (pct > depth) depth = pct;
  }
  window.addEventListener("scroll", function () { if (!queued) { queued = true; requestAnimationFrame(measure); } }, { passive: true });
  requestAnimationFrame(measure);

  // ---- event buffer
  var buf = [], done = false, clicks = 0;
  var all = window.ccEvents = window.ccEvents || [];
  function push(e) { if (done || buf.length >= MAXEV) return; e.ts = Date.now(); buf.push(e); }
  push({ e: "page" });

  function box() { return doc.querySelector("[data-smart]"); }
  function shown() { var b = box(); return b ? [].filter.call(b.querySelectorAll(".smart-i"), function (c) { return !c.hidden; }) : []; }
  function mode() { var b = box(); return (b && b.getAttribute("data-mode")) || ""; }

  function click(e, extra) {
    if (clicks++ >= 25) return;
    for (var k in extra) e[k] = extra[k];
    push(e);
  }
  function path(a) { return a.pathname || ""; }
  doc.addEventListener("click", function (ev) {
    var t = ev.target, a = t && t.closest ? t.closest("a, button") : null, el;
    if (!a) return;
    if ((el = a.closest("[data-tool-link]"))) return click({ e: "tool" }, { to: path(el) });
    if (a.closest("[data-jr-save]")) return click({ e: "save" }, { k: a.getAttribute("aria-pressed") === "true" ? "on" : "off" });
    if (a.closest("[data-sub], [data-subpop-yes]")) return click({ e: "sub" }, { k: a.hasAttribute("data-subpop-yes") ? "popup" : "link" });
    if (a.tagName !== "A") return;
    if ((el = a.closest(".smart-i")) && a.closest("[data-smart]")) {
      var pos = shown().indexOf(el) + 1;
      return click({ e: "reco_click" }, { pos: pos > 0 ? pos : undefined, mode: mode(), to: el.getAttribute("data-id") || "" });
    }
    if (a.closest("[data-next-step]")) return click({ e: "click" }, { k: "step", to: path(a) });
    if (a.closest("[data-next]")) return click({ e: "click" }, { k: "next", to: path(a) });
    if (a.closest("ul.langs, .langswitch-list")) return click({ e: "lang" }, { to: a.getAttribute("hreflang") || "" });
    if (a.host && a.host !== location.host && /^https?:$/.test(a.protocol)) {
      if (a.closest(".prose")) click({ e: "click" }, { k: "out", to: a.hostname });   // host only, never the whole address
      return;
    }
    if (a.getAttribute("href") && a.getAttribute("href").charAt(0) !== "#") click({ e: "click" }, { k: "nav", to: path(a) });
  }, { capture: true, passive: true });

  // recommendation impressions: the items that are visible when the block scrolls into view, once
  function impressions() {
    var m = mode();
    shown().forEach(function (c, i) { push({ e: "reco_show", to: c.getAttribute("data-id") || "", pos: i + 1, mode: m }); });
  }
  function watchBlock() {
    var b = box();
    if (!b || !window.IntersectionObserver) return;
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (x) { return x.isIntersecting; })) { io.disconnect(); impressions(); }
    }, { rootMargin: "0px 0px -20% 0px" });
    io.observe(b);
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", watchBlock); else watchBlock();   // after site.js has ordered the block

  // ---- Core 2.0 (assets/core.js): the "Breaking" strip. One cc_home_block when it enters the viewport (and the seen map is
  // updated), one cc_home_block_click per click on a source, the archive link or an arrow. Same sinks and consent rule as cc_reco_*.
  var core = window.ccCore, strip = core && core.state ? doc.querySelector("section.bk") : null;
  function bk(name, extra) {
    var x = { block: "breaking", pos: core.state.pos, score: core.state.score, bucket: core.state.bucket, explored: core.state.explored, top_item: core.state.top_item };
    for (var k in extra) x[k] = extra[k];
    push({ e: name, x: x });
    if (window.gtag) window.gtag("event", "cc_" + name, x);
    try { doc.dispatchEvent(new CustomEvent("cc-reco", { detail: { event: "cc_" + name, properties: x } })); } catch (e) { /* old browser */ }
  }
  if (strip) {
    var sid = function (c) { return c.id.replace(/^s-/, ""); };
    var watchStrip = function () {
      if (!window.IntersectionObserver) return;
      var io = new IntersectionObserver(function (es) {
        if (!es.some(function (x) { return x.isIntersecting; })) return;
        io.disconnect();
        var sc = strip.querySelector(".bk-scroll"), r = sc.getBoundingClientRect();
        core.mark([].filter.call(strip.querySelectorAll(".bk-card:not([hidden])"), function (c) {
          var b = c.getBoundingClientRect();
          return b.right > r.left + 4 && b.left < r.right - 4;
        }).map(sid));
        bk("home_block");
      }, { threshold: 0.4 });
      io.observe(strip);
    };
    if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", watchStrip); else watchStrip();
    strip.addEventListener("click", function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest("a, button") : null;
      if (!a || !strip.contains(a)) return;
      var what = a.closest(".bk-src") ? "source" : a.classList.contains("bk-all") ? "archive" : a.closest(".bk-nav") ? "arrow" : "";
      if (!what) return;
      var card = a.closest(".bk-card"), item = card ? sid(card) : "";
      if (what === "source" && item) core.mark([], item);
      bk("home_block_click", { clicked: what, item: item });
    }, true);
  }

  // ---- sinks
  var ph = null, meta = doc.querySelector('meta[name="cc-ph"]');
  if (meta) {
    var cfg = (meta.getAttribute("content") || ""), cut = cfg.lastIndexOf("|");
    if (cut > 0 && /^https?:\/\//.test(cfg)) ph = { url: cfg.slice(0, cut).replace(/\/+$/, "") + "/batch/", key: cfg.slice(cut + 1) };
  }
  // real readers only, as for the counters: the live site and not a Lighthouse run; a test browser on a local copy may send (tests replace the host)
  if (ph && !(location.hostname === "cryptoczechia.com" ? !/Lighthouse/i.test(navigator.userAgent) : navigator.webdriver === true)) ph = null;
  var NAMES = { page: "cc_page", read: "cc_read", click: "cc_click", reco_show: "cc_reco_show", reco_click: "cc_reco_click", sub: "cc_sub", save: "cc_save", tool: "cc_tool", lang: "cc_click", home_block: "cc_home_block", home_block_click: "cc_home_block_click" };

  function props(e) {
    var p = {
      $current_url: location.origin + location.pathname,   // never the query string
      $process_person_profile: false,                       // anonymous events, no person profile
      article_id: e.id, category: e.cat, lang: e.lang, source: e.src, seconds: e.s, depth: e.d,
      position: e.pos, mode: e.mode, ref: e.ref, target: e.to, kind: e.e === "lang" ? "lang" : e.k
    };
    Object.keys(e.x || {}).forEach(function (n) { p[n] = e.x[n]; });
    Object.keys(e.exp || {}).forEach(function (n) { p["$feature/" + n] = e.exp[n]; });
    Object.keys(p).forEach(function (k) { if (p[k] === undefined || p[k] === "" || p[k] === null) delete p[k]; });
    return p;
  }
  function send(batch) {
    if (!ph || !ph.key) return;
    var did = ensureAid();
    if (!did) { dropAid(); return; }   // no consent: nothing leaves, and no identifier stays
    var body = JSON.stringify({
      api_key: ph.key,
      batch: batch.map(function (e) { return { event: NAMES[e.e], distinct_id: did, timestamp: new Date(e.ts).toISOString(), properties: props(e) }; })
    });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(ph.url, new Blob([body], { type: "text/plain;charset=UTF-8" }))) return;
    } catch (e) { /* fall through to fetch */ }
    try { fetch(ph.url, { method: "POST", body: body, keepalive: true, headers: { "Content-Type": "text/plain;charset=UTF-8" } }).catch(function () { /* optional */ }); } catch (e) { /* optional */ }
  }

  function flush(final) {
    if (final) {
      if (done) return;
      var s = Math.round(active);
      if (art || s >= 1) push({ e: "read", s: s, d: depth });
      done = true;
    }
    if (!buf.length) return;
    var batch = buf, src = ss("cc-srcv") || "direct", lang = (root.lang || "").slice(0, 2);
    buf = [];
    batch.forEach(function (e) {
      e.id = id; e.cat = cat; e.lang = lang; e.src = src; e.path = location.pathname; e.ref = ref; e.exp = exp;
      all.push(e);
    });
    try { doc.dispatchEvent(new CustomEvent("cc:flush", { detail: batch })); } catch (e) { /* old browser */ }
    send(batch);
  }
  function leave() { measure(); syncSeq(); flush(true); }

  setTimeout(function () { if (!done && doc.visibilityState !== "hidden") { measure(); syncSeq(); flush(false); } }, EARLY);
  doc.addEventListener("visibilitychange", function () { if (doc.visibilityState === "hidden") leave(); });
  window.addEventListener("pagehide", leave);
})();
