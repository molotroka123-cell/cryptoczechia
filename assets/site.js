/* Counters count real readers only: the live site (not a local copy, not a Lighthouse speed test). Automated test browsers
   on a local copy may count because the tests replace the counter service. Added 04.12.2026 after local speed tests inflated the totals. */
window.ccCountOk = (function () {
  var live = location.hostname === "cryptoczechia.com";
  if (live) return !/Lighthouse/i.test(navigator.userAgent);
  return navigator.webdriver === true;
})();

/* CryptoCzechia — minimal progressive enhancement. No tracking. */
(function () {
  "use strict";
  var doc = document, lang = doc.body.getAttribute("data-lang") || "cs";
  var LOCALES = { cs: "cs-CZ", en: "en-GB", ru: "ru-RU" };
  var MSG = {
    cs: { upd: "Aktualizováno", fail: "Data se nepodařilo načíst" },
    en: { upd: "Updated", fail: "Could not load data" },
    ru: { upd: "Обновлено", fail: "Не удалось загрузить данные" }
  }[lang] || { upd: "Updated", fail: "Could not load data" };

  /* ---------- mobile navigation ---------- */
  var burger = doc.querySelector(".burger"), nav = doc.getElementById("main-nav");
  if (burger && nav) {
    var setOpen = function (open) {
      burger.setAttribute("aria-expanded", open ? "true" : "false");
      nav.classList.toggle("open", open);
      doc.body.classList.toggle("nav-open", open);
      burger.querySelector(".vh").textContent = open ? burger.dataset.close : burger.dataset.open;
      if (open) { var first = nav.querySelector("a"); if (first) first.focus(); }
    };
    burger.addEventListener("click", function () { setOpen(burger.getAttribute("aria-expanded") !== "true"); });
    doc.addEventListener("click", function (e) {
      if (nav.classList.contains("open") && !nav.contains(e.target) && !burger.contains(e.target)) setOpen(false);
    });
    doc.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) { setOpen(false); burger.focus(); }
    });
    window.matchMedia("(min-width: 1081px)").addEventListener("change", function (m) { if (m.matches) setOpen(false); });
  }

  /* ---------- reading progress ---------- */
  var bar = doc.querySelector(".progress span"), post = doc.querySelector(".post");
  if (bar && post) {
    var ticking = false;
    var update = function () {
      var r = post.getBoundingClientRect(), total = r.height - window.innerHeight;
      var p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
      bar.style.transform = "scaleX(" + p + ")";
      ticking = false;
    };
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* ---------- live markets (CoinGecko public API) ---------- */
  var boxes = doc.querySelectorAll("[data-markets]");
  if (!boxes.length) return;
  var IDS = "bitcoin,ethereum,tether,usd-coin,solana,ripple";
  var API = "https://api.coingecko.com/api/v3";
  var cur = "eur", last = null, chart = {}, snapTs = null;
  /* server-rendered snapshot (build time): shown immediately and kept if the API is unavailable */
  try {
    var sn = JSON.parse(boxes[0].getAttribute("data-snap") || "null");
    if (sn && sn.px && Object.keys(sn.px).length) {
      last = sn.px;
      if (sn.at) snapTs = Date.parse(sn.at.replace(" ", "T") + ":00Z");
    }
  } catch (e) { /* no snapshot */ }
  try { var saved = localStorage.getItem("cc-cur"); if (saved === "eur" || saved === "czk") cur = saved; } catch (e) { /* storage unavailable */ }

  function fmt(v) {
    if (v == null || isNaN(v)) return "—";
    var digits = v >= 1000 ? 0 : v >= 10 ? 2 : 4;
    try {
      return new Intl.NumberFormat(LOCALES[lang], { style: "currency", currency: cur.toUpperCase(), minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
    } catch (e) { return v.toFixed(digits) + " " + cur.toUpperCase(); }
  }
  function pct(v) {
    if (v == null || isNaN(v)) return "—";
    return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(2).replace(".", lang === "en" ? "." : ",") + " %";
  }
  function setChg(el, v) {
    el.textContent = pct(v);
    el.classList.toggle("up", v > 0);
    el.classList.toggle("down", v < 0);
  }
  function fetchJSON(url) {
    var ctrl = "AbortController" in window ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    return fetch(url, ctrl ? { signal: ctrl.signal } : {}).then(function (r) {
      clearTimeout(t);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }
  function status(ok, ts) {
    var now = new Date(ts || Date.now());
    boxes.forEach(function (b) {
      b.classList.toggle("failed", !ok);
      var s = b.querySelector("[data-mk-status]");
      if (s) s.textContent = ok ? MSG.upd + " " + now.toLocaleTimeString(LOCALES[lang], { hour: "2-digit", minute: "2-digit" }) : MSG.fail;
    });
  }
  function render() {
    doc.querySelectorAll("[data-cur-label]").forEach(function (el) { el.textContent = "(" + cur.toUpperCase() + ")"; });
    doc.querySelectorAll(".cur-toggle button").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.cur === cur ? "true" : "false"); });
    doc.querySelectorAll("[data-coin]").forEach(function (row) {
      var d = last && last[row.dataset.coin];
      var px = row.querySelector('[data-field="price"]'), ch = row.querySelector('[data-field="change"]');
      if (px) px.textContent = d ? fmt(d[cur]) : "—";
      if (ch) setChg(ch, d ? d[cur + "_24h_change"] : null);
    });
    drawChart();
  }
  /* small shared cache so moving between pages does not hit the API rate limit */
  function cacheGet(key, maxAge) {
    try {
      var c = JSON.parse(localStorage.getItem(key) || "null");
      if (c && Date.now() - c.t < maxAge) return c;
    } catch (e) { /* ignore */ }
    return null;
  }
  function cacheSet(key, obj) { try { localStorage.setItem(key, JSON.stringify(obj)); } catch (e) { /* ignore */ } }
  function loadPrices() {
    var c = cacheGet("cc-px", 55000);
    if (c) { last = c.d; render(); status(true, c.t); return Promise.resolve(); }
    return fetchJSON(API + "/simple/price?ids=" + IDS + "&vs_currencies=eur,czk&include_24hr_change=true")
      .then(function (data) { last = data; cacheSet("cc-px", { t: Date.now(), d: data }); render(); status(true); })
      .catch(function () {
        var stale = cacheGet("cc-px", 30 * 60000);
        if (stale && !last) { last = stale.d; render(); status(true, stale.t); return; }
        render();
        if (last) status(true, snapTs || Date.now()); else status(false);
      });
  }
  function loadChart() {
    if (!doc.querySelector("[data-btc-chart]")) return;
    var c = cur;
    if (!chart[c]) { var cc = cacheGet("cc-chart-" + c, 60 * 60000); if (cc) chart[c] = cc; }
    if (chart[c] && Date.now() - chart[c].t < 10 * 60 * 1000) { drawChart(); return; }
    fetchJSON(API + "/coins/bitcoin/market_chart?vs_currency=" + c + "&days=7")
      .then(function (d) {
        var pts = (d.prices || []).map(function (p) { return p[1]; });
        var step = Math.max(1, Math.floor(pts.length / 120));
        chart[c] = { t: Date.now(), pts: pts.filter(function (v, i) { return i % step === 0 || i === pts.length - 1; }) };
        cacheSet("cc-chart-" + c, chart[c]); drawChart();
      })
      .catch(function () { /* keep empty chart */ });
  }
  function drawChart() {
    var data = chart[cur];
    doc.querySelectorAll("[data-btc-chart]").forEach(function (svg) {
      var fig = svg.closest(".chart");
      var title = svg.querySelector("title");
      while (svg.lastChild && svg.lastChild !== title) svg.removeChild(svg.lastChild);
      if (!data || data.pts.length < 2) {
        fig.querySelector("[data-chart-min]").textContent = "—";
        fig.querySelector("[data-chart-max]").textContent = "—";
        fig.querySelector("[data-chart-change]").textContent = "—";
        fig.hidden = true; /* no empty chart with dashes; it appears once data arrives */
        return;
      }
      fig.hidden = false;
      var pts = data.pts, min = Math.min.apply(null, pts), max = Math.max.apply(null, pts), span = max - min || 1;
      var W = 300, H = 110, n = pts.length;
      var line = pts.map(function (v, i) { return (i / (n - 1) * W).toFixed(1) + "," + (H - 6 - (v - min) / span * (H - 12)).toFixed(1); });
      var down = pts[n - 1] < pts[0], ns = "http://www.w3.org/2000/svg";
      var area = doc.createElementNS(ns, "polygon");
      area.setAttribute("points", "0," + H + " " + line.join(" ") + " " + W + "," + H);
      area.setAttribute("class", "chart-area" + (down ? " down" : ""));
      var pl = doc.createElementNS(ns, "polyline");
      pl.setAttribute("points", line.join(" "));
      pl.setAttribute("class", "chart-line" + (down ? " down" : ""));
      svg.appendChild(area); svg.appendChild(pl);
      fig.querySelector("[data-chart-min]").textContent = fmt(min);
      fig.querySelector("[data-chart-max]").textContent = fmt(max);
      setChg(fig.querySelector("[data-chart-change]"), (pts[n - 1] / pts[0] - 1) * 100);
    });
  }
  doc.addEventListener("click", function (e) {
    var b = e.target.closest(".cur-toggle button");
    if (!b || b.dataset.cur === cur) return;
    cur = b.dataset.cur;
    try { localStorage.setItem("cc-cur", cur); } catch (err) { /* ignore */ }
    render(); loadChart();
  });
  render();
  /* the snapshot is already on screen; fetch fresh prices when the browser is idle (at the latest after 2.5 s) so the API calls do not compete with the first paint */
  (window.requestIdleCallback || function (f) { return setTimeout(f, 1200); })(function () { loadPrices(); loadChart(); }, { timeout: 2500 });
  setInterval(function () { if (!doc.hidden) loadPrices(); }, 60000);
  setInterval(function () { if (!doc.hidden) loadChart(); }, 10 * 60000);
})();

/* Home hero: rotate the top articles. Pauses on hover, focus and in a hidden tab; no auto-rotation with reduced motion. */
(function () {
  "use strict";
  var box = document.querySelector("[data-hero]");
  if (!box) return;
  var slides = box.querySelectorAll(".hero-slide");
  var dots = document.querySelectorAll(".hero-dots button");
  if (slides.length < 2) return;
  var cur = 0, timer = 0, hold = false;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function show(n) {
    cur = (n + slides.length) % slides.length;
    for (var i = 0; i < slides.length; i++) {
      slides[i].classList.toggle("is-on", i === cur);
      if (dots[i]) { if (i === cur) dots[i].setAttribute("aria-current", "true"); else dots[i].removeAttribute("aria-current"); }
    }
  }
  function stop() { if (timer) clearInterval(timer); timer = 0; }
  function start() { stop(); if (!reduce) timer = setInterval(function () { if (!hold && !document.hidden) show(cur + 1); }, 7000); }
  for (var d = 0; d < dots.length; d++) (function (n) { dots[n].addEventListener("click", function () { show(n); start(); }); })(d);
  var hero = box.closest(".hero") || box;
  hero.addEventListener("pointerenter", function () { hold = true; });
  hero.addEventListener("pointerleave", function () { hold = false; });
  hero.addEventListener("focusin", function () { hold = true; });
  hero.addEventListener("focusout", function () { hold = false; });
  var x0 = null;
  box.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) { show(cur + (dx < 0 ? 1 : -1)); start(); }
  }, { passive: true });
  start();
})();

/* Article view counter: one count per article per browser session; the number stays hidden if the counter is unreachable. */
(function () {
  "use strict";
  var el = document.querySelector("[data-views]");
  if (!el || !window.fetch) return;
  var key = "a-" + el.getAttribute("data-views"), seen = false;
  try { seen = sessionStorage.getItem("cc-v-" + key) === "1"; } catch (e) { /* ignore */ }
  fetch("https://abacus.jasoncameron.dev/" + (seen || !window.ccCountOk ? "get" : "hit") + "/cryptoczechia/" + key)
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || typeof d.value !== "number") return;
      try { sessionStorage.setItem("cc-v-" + key, "1"); } catch (e) { /* ignore */ }
      el.querySelector("b").textContent = d.value.toLocaleString(document.documentElement.lang || "en");
      el.hidden = false;
    }).catch(function () { /* counter unreachable: leave hidden */ });
})();

/* Interactive price chart: timeframes, currencies, hover/touch read-out. Data from CoinGecko, cached for 5 minutes. */
(function () {
  "use strict";
  var boxes = document.querySelectorAll("[data-ichart]");
  if (!boxes.length || !window.fetch) return;
  var API = "https://api.coingecko.com/api/v3", NS = "http://www.w3.org/2000/svg";
  var lang = document.documentElement.lang || "en", mem = {};
  var W = 600, H = 220, PAD = 10;
  function money(v, cur) {
    var d = v >= 1000 ? 0 : v >= 10 ? 2 : 4;
    return v.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d }) + " " + cur.toUpperCase();
  }
  function when(ts, days) {
    var o = days <= 1 ? { hour: "2-digit", minute: "2-digit" }
      : days <= 30 ? { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }
      : { day: "numeric", month: "short", year: "numeric" };
    return new Date(ts).toLocaleString(lang, o);
  }
  function getData(coin, cur, days) {
    var key = coin + "|" + cur + "|" + days, hit = mem[key];
    if (!hit) { try { hit = JSON.parse(sessionStorage.getItem("cc-ic-" + key)); } catch (e) { hit = null; } }
    if (hit && Date.now() - hit.t < 5 * 60000) { mem[key] = hit; return Promise.resolve(hit.p); }
    return fetch(API + "/coins/" + coin + "/market_chart?vs_currency=" + cur + "&days=" + days)
      .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
      .then(function (d) {
        var all = d.prices || [], step = Math.max(1, Math.floor(all.length / 240));
        var p = all.filter(function (v, i) { return i % step === 0 || i === all.length - 1; });
        if (p.length < 2) throw new Error("empty");
        mem[key] = { t: Date.now(), p: p };
        try { sessionStorage.setItem("cc-ic-" + key, JSON.stringify(mem[key])); } catch (e) { /* ignore */ }
        return p;
      })
      .catch(function () {
        /* live data unavailable (usually rate limited): use the copy saved on the site by tools/chart_snapshot.py */
        return fetch("/assets/charts/" + coin + "-" + cur + "-" + days + ".json")
          .then(function (r) { if (!r.ok) throw new Error("no snapshot"); return r.json(); })
          .then(function (d) { if (!d.p || d.p.length < 2) throw new Error("empty"); return d.p; });
      });
  }
  Array.prototype.forEach.call(boxes, function (box) {
    var coin = box.dataset.coin, cur = box.dataset.cur, days = +box.dataset.days, pts = null, req = 0;
    var svg = box.querySelector("svg"), plot = box.querySelector(".ic-plot");
    var elPrice = box.querySelector(".ic-price"), elChg = box.querySelector(".ic-chg"), elWhen = box.querySelector(".ic-when");
    var elX = box.querySelector(".ic-x"), elDot = box.querySelector(".ic-dot"), elMsg = box.querySelector(".ic-msg");
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function xy(i, lo, hi) {
      return [i / (pts.length - 1) * W, PAD + (1 - (pts[i][1] - lo) / ((hi - lo) || 1)) * (H - 2 * PAD)];
    }
    function head(i) {
      var first = pts[0][1], v = pts[i][1], ch = (v / first - 1) * 100;
      elPrice.textContent = money(v, cur);
      elChg.textContent = (ch >= 0 ? "+" : "") + ch.toLocaleString(lang, { maximumFractionDigits: 2 }) + " %";
      elChg.className = "ic-chg " + (ch >= 0 ? "up" : "down");
      elWhen.textContent = when(pts[i][0], days);
    }
    function draw() {
      var lo = Infinity, hi = -Infinity, i;
      for (i = 0; i < pts.length; i++) { lo = Math.min(lo, pts[i][1]); hi = Math.max(hi, pts[i][1]); }
      var up = pts[pts.length - 1][1] >= pts[0][1], color = up ? "#16A34A" : "#EF4444", d = "";
      for (i = 0; i < pts.length; i++) { var q = xy(i, lo, hi); d += (i ? "L" : "M") + q[0].toFixed(1) + "," + q[1].toFixed(1); }
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      var area = document.createElementNS(NS, "path");
      area.setAttribute("d", d + "L" + W + "," + H + "L0," + H + "Z"); area.setAttribute("fill", color); area.setAttribute("fill-opacity", ".12");
      var line = document.createElementNS(NS, "path");
      line.setAttribute("d", d); line.setAttribute("class", "ic-line"); line.setAttribute("stroke", color);
      svg.appendChild(area); svg.appendChild(line);
      if (!reduce && line.getTotalLength) {
        var len = line.getTotalLength();
        line.style.strokeDasharray = len; line.style.strokeDashoffset = len;
        line.getBoundingClientRect();
        line.style.transition = "stroke-dashoffset .7s cubic-bezier(.23, 1, .32, 1)"; line.style.strokeDashoffset = "0";
      }
      elDot.style.background = color;
      box.querySelector(".ic-min").textContent = box.dataset.min + ": " + money(lo, cur);
      box.querySelector(".ic-max").textContent = box.dataset.max + ": " + money(hi, cur);
      box._lo = lo; box._hi = hi;
      head(pts.length - 1);
    }
    function load() {
      var my = ++req;
      box.classList.add("is-loading"); elMsg.hidden = true;
      getData(coin, cur, days).then(function (p) {
        if (my !== req) return;
        pts = p; box.classList.remove("is-loading"); draw();
      }).catch(function () {
        if (my !== req) return;
        box.classList.remove("is-loading");
        if (!pts) { elMsg.textContent = box.dataset.err; elMsg.hidden = false; }
      });
    }
    function press(sel, attr, val) {
      Array.prototype.forEach.call(box.querySelectorAll(sel), function (b) { b.setAttribute("aria-pressed", b.getAttribute(attr) === String(val) ? "true" : "false"); });
    }
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.days) { days = +b.dataset.days; press("[data-days]", "data-days", days); pts = null; load(); }
      if (b.dataset.cur) { cur = b.dataset.cur; press("[data-cur]", "data-cur", cur); pts = null; load(); }
    });
    function probe(e) {
      if (!pts) return;
      var r = plot.getBoundingClientRect(), f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      var i = Math.round(f * (pts.length - 1)), q = xy(i, box._lo, box._hi);
      elX.hidden = false; elDot.hidden = false;
      elX.style.left = (q[0] / W * r.width) + "px";
      elDot.style.left = (q[0] / W * r.width) + "px"; elDot.style.top = (q[1] / H * r.height) + "px";
      head(i);
    }
    plot.addEventListener("pointermove", probe);
    plot.addEventListener("pointerdown", probe);
    plot.addEventListener("pointerleave", function () { elX.hidden = true; elDot.hidden = true; if (pts) head(pts.length - 1); });
    (window.requestIdleCallback || function (f) { return setTimeout(f, 1200); })(function () { if (!pts) load(); }, { timeout: 2500 });   /* first fetch when idle */
  });
})();


/* Instagram reel: the official player is loaded only after the reader taps (no third-party requests before that). */
(function () {
  "use strict";
  Array.prototype.forEach.call(document.querySelectorAll("[data-reel]"), function (fig) {
    var btn = fig.querySelector(".reel-play"), id = fig.getAttribute("data-reel");
    if (!btn || !/^[A-Za-z0-9_-]{5,20}$/.test(id)) return;
    btn.addEventListener("click", function () {
      var f = document.createElement("iframe");
      f.src = "https://www.instagram.com/reel/" + id + "/embed/";
      f.title = fig.getAttribute("aria-label") || "Instagram";
      f.loading = "lazy"; f.allow = "autoplay; encrypted-media; picture-in-picture"; f.setAttribute("allowfullscreen", "");
      f.className = "reel-frame";
      btn.replaceWith(f);
    });
  });
})();

/* Visit source counter: one anonymous count per browser session, by where the visitor came from (utm_source or the referring site).
   No cookies, no identifiers: only the totals per source are stored by the counter. Read by tools/views_snapshot.py. */
(function () {
  "use strict";
  if (!window.fetch) return;
  try { if (sessionStorage.getItem("cc-src")) return; sessionStorage.setItem("cc-src", "1"); } catch (e) { return; }
  var KNOWN = { telegram: 1, rss: 1, tumblr: 1, dzen: 1, substack: 1, reddit: 1, facebook: 1, instagram: 1, x: 1, google: 1, newsletter: 1, pult: 1 };
  var src = "", m = /[?&]utm_source=([a-z0-9_-]{1,24})/i.exec(location.search);
  if (m) src = m[1].toLowerCase();
  if (!src) {
    var h = "";
    try { h = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; } catch (e) { h = ""; }
    if (!h) src = "direct";
    else if (h === location.hostname.replace(/^www\./, "")) return;
    else if (/google\./.test(h)) src = "google";
    else if (/seznam\.cz$/.test(h)) src = "seznam";
    else if (/bing\.com$/.test(h)) src = "bing";
    else if (/yandex\.|ya\.ru$/.test(h)) src = "yandex";
    else if (/duckduckgo\.com$/.test(h)) src = "duckduckgo";
    else if (/(^|\.)t\.me$|telegram\.org$/.test(h)) src = "telegram";
    else if (/facebook\.com$|fb\.com$/.test(h)) src = "facebook";
    else if (/instagram\.com$/.test(h)) src = "instagram";
    else if (/(^|\.)x\.com$|twitter\.com$|(^|\.)t\.co$/.test(h)) src = "x";
    else if (/reddit\.com$/.test(h)) src = "reddit";
    else if (/chatgpt\.com$|openai\.com$|perplexity\.ai$|claude\.ai$/.test(h)) src = "ai";
    else src = "other";
  }
  if (!KNOWN[src] && !/^(direct|seznam|bing|yandex|duckduckgo|ai|other)$/.test(src)) src = "other";
  try { sessionStorage.setItem("cc-srcv", src); } catch (e) { /* ignore */ }   // the smart block orders articles by it
  if (window.ccCountOk) fetch("https://abacus.jasoncameron.dev/hit/cryptoczechia/s-" + src).catch(function () { /* the counter is optional */ });
})();

/* Subscribe pop-up: after 35 seconds or half a page of reading, never over the consent banner, at most once in two weeks. */
(function () {
  "use strict";
  var box = document.querySelector("[data-subpop]");
  if (!box) return;
  var KEY = "cc-subpop", DAY = 86400000;
  try { if (Date.now() - Number(localStorage.getItem(KEY) || 0) < 14 * DAY) return; } catch (e) { return; }
  var shown = false;
  function busy() { return !!document.querySelector(".consent, .as-on"); }
  function hide(remember) {
    box.classList.remove("is-on");
    setTimeout(function () { box.hidden = true; }, 240);
    if (remember) { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) { /* ignore */ } }
  }
  function show() {
    if (shown) return;
    if (busy()) { setTimeout(show, 8000); return; }
    shown = true;
    box.hidden = false;
    requestAnimationFrame(function () { requestAnimationFrame(function () { box.classList.add("is-on"); }); });
    if (window.gtag) window.gtag("event", "subpop_show");
  }
  box.querySelector("[data-subpop-no]").addEventListener("click", function () { hide(true); });
  box.querySelector("[data-subpop-yes]").addEventListener("click", function () { if (window.gtag) window.gtag("event", "subpop_click"); hide(true); });
  setTimeout(show, 35000);
  window.addEventListener("scroll", function onScroll() {
    var d = document.documentElement;
    if ((window.scrollY + window.innerHeight) / d.scrollHeight > 0.5) { window.removeEventListener("scroll", onScroll); show(); }
  }, { passive: true });
})();

/* Smart "read next" block (smart_page.py): the same set of links for everyone, ordered by where the visitor came from.
   Search and AI assistants: the same topic first, the most read first within it, and the third place for a same-topic article few have read.
   Direct, Pult, newsletter: most read first, topics this reader opened before ahead of the rest. Telegram, social, RSS, other sites:
   same category first, then most read. Articles already opened in this browser go last (the list comes from journey.js). */
(function () {
  "use strict";
  var box = document.querySelector("[data-smart]");
  if (!box) return;
  var cells = Array.prototype.slice.call(box.querySelectorAll(".smart-i"));
  if (cells.length < 2) return;
  var src = "direct", J = window.ccJ || { read: [], cats: {} }, read = J.read || [], id = box.getAttribute("data-id");
  try { src = sessionStorage.getItem("cc-srcv") || "direct"; } catch (e) { /* ignore */ }
  var mode = /^(google|seznam|bing|yandex|duckduckgo|ai)$/.test(src) ? "discover" : /^(direct|pult|newsletter)$/.test(src) ? "top" : "near";
  var cat = box.getAttribute("data-cat");
  function v(el) { return Number(el.getAttribute("data-views")) || 0; }
  function isRead(el) { return read.indexOf(el.getAttribute("data-id")) >= 0; }
  function same(el) { return el.getAttribute("data-cat") === cat; }
  function liked(el) { return ((J.cats || {})[el.getAttribute("data-cat")] || 0) >= 2; }
  cells.forEach(function (el, i) { el._i = i; });
  cells.sort(function (a, b) {
    var ra = isRead(a), rb = isRead(b);
    if (ra !== rb) return ra ? 1 : -1;
    if (mode !== "top") {   // relevance first for search and social visitors (council 04.12): the same topic, then the most read
      if (same(a) !== same(b)) return same(a) ? -1 : 1;
    } else if (liked(a) !== liked(b)) return liked(a) ? -1 : 1;
    return (v(b) - v(a)) || a._i - b._i;
  });
  if (mode === "discover" && cells.length > 3) {   // one place for a relevant article that few have found yet; the strongest two stay in front
    var rest = cells.slice(3).filter(function (el) { return same(el) && !isRead(el); });
    if (rest.length && same(cells[2])) {
      var low = rest.reduce(function (m, el) { return v(el) < v(m) ? el : m; }, rest[0]);
      if (v(low) < v(cells[2])) { cells.splice(cells.indexOf(low), 1); cells.splice(2, 0, low); }
    }
  }
  var grid = cells[0].parentNode;
  cells.forEach(function (el, i) { el.hidden = i >= 3; grid.appendChild(el); });
  box.setAttribute("data-ranker", "rules");
  if (root_exp_reco() && window.ccReco) window.ccReco.ready(function (ok) {   // recommender (assets/reco.js, bucket "reco"): same links, other order
    if (!ok) return;
    var ids = window.ccReco.rank(cells, { id: id, cat: cat, mode: mode, read: read, cats: J.cats || {}, seq: J.seq || [] });
    if (!ids || ids.length !== cells.length) return;
    cells.sort(function (a, b) { return ids.indexOf(a.getAttribute("data-id")) - ids.indexOf(b.getAttribute("data-id")); });
    cells.forEach(function (el, i) { el.hidden = i >= 3; grid.appendChild(el); });
    box.setAttribute("data-ranker", "reco");
    if (bar && !step && cells[0]) { bar.href = cells[0].getAttribute("data-href"); bar.querySelector("b").textContent = cells[0].getAttribute("data-title"); }
  });
  function root_exp_reco() { return document.documentElement.dataset.expSmart === "reco"; }
  var h = box.querySelector(".sec-title"), label = box.getAttribute("data-h-" + mode);
  if (h && label) h.textContent = label;
  box.setAttribute("data-mode", mode);
  function count(what) {
    try { if (window.ccCountOk) fetch("https://abacus.jasoncameron.dev/hit/cryptoczechia/f-" + what).catch(function () {}); } catch (e) { /* optional */ }
    if (window.gtag) window.gtag("event", "smart_click", { mode: mode, place: what });
  }
  box.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("a")) count("smart-" + mode); });
  // "Next" bar: appears near the end of the article, never together with the subscribe pop-up or the consent banner
  var bar = document.querySelector("[data-next]"), first = cells[0];
  var step = document.querySelector("[data-next-step]");
  if (step) step.addEventListener("click", function () { count("step"); });
  if (!bar || !first || step) return;   // an article with an editor-picked next step does not need the bar
  bar.href = first.getAttribute("data-href");
  bar.querySelector("b").textContent = first.getAttribute("data-title");
  bar.addEventListener("click", function () { count("next"); });
  var on = false;
  function busy() { return !!document.querySelector(".consent, .as-on, .subpop.is-on"); }
  function tick() {
    var d = document.documentElement, p = (window.scrollY + window.innerHeight) / d.scrollHeight;
    var r = box.getBoundingClientRect(), want = p > 0.62 && r.top > window.innerHeight && !busy();
    if (want === on) return;
    on = want;
    if (on) { bar.hidden = false; requestAnimationFrame(function () { bar.classList.add("is-on"); }); }
    else { bar.classList.remove("is-on"); setTimeout(function () { if (!on) bar.hidden = true; }, 220); }
  }
  window.addEventListener("scroll", tick, { passive: true });
  setInterval(tick, 1500);
})();

/* ---------- breaking strip (breaking_page.py): hide at view time what is older than 24 h; never reveals anything ---------- */
(function () {
  "use strict";
  var strip = document.querySelector("[data-bk]");
  if (!strip) return;
  var cards = strip.querySelectorAll(".bk-card"), now = Date.now(), left = 0;
  Array.prototype.forEach.call(cards, function (c) {
    var at = Date.parse(c.getAttribute("data-at") || ""), age = now - at;
    if (isNaN(at)) { if (!c.hidden) left++; return; }
    if (age > 24 * 36e5) c.hidden = true;
    var live = c.querySelector("[data-bk-live]");
    if (live && age >= 2 * 36e5) live.hidden = true;
    if (!c.hidden) left++;
  });
  if (!left) { strip.hidden = true; return; }
  var sc = strip.querySelector(".bk-scroll"), prev = strip.querySelector("[data-bk-prev]"), next = strip.querySelector("[data-bk-next]");
  if (!sc || !prev || !next) return;
  function sync() {
    prev.disabled = sc.scrollLeft < 4;
    next.disabled = sc.scrollLeft + sc.clientWidth >= sc.scrollWidth - 4;
  }
  function go(dir) {
    var c = sc.querySelector(".bk-card:not([hidden])"), step = c ? c.getBoundingClientRect().width + 12 : sc.clientWidth;
    var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    sc.scrollBy({ left: dir * step, behavior: calm ? "auto" : "smooth" });
  }
  prev.addEventListener("click", function () { go(-1); });
  next.addEventListener("click", function () { go(1); });
  sc.addEventListener("scroll", sync, { passive: true });
  window.addEventListener("resize", sync);
  sync();
})();

/* ---------- breaking archive (breaking_page.py): tag / level filters kept in the URL hash, day labels, relative time, copy link.
   Without this script every item stays visible (the filter bar and the copy buttons are `hidden` until it runs). ---------- */
(function () {
  "use strict";
  var root = document.querySelector("[data-bka]");
  if (!root) return;
  var T = {};
  try { T = JSON.parse(root.getAttribute("data-i") || "{}"); } catch (e) { /* defaults below */ }
  var items = [].slice.call(root.querySelectorAll(".bk-item")), days = [].slice.call(root.querySelectorAll(".bk-day"));
  var chips = [].slice.call(root.querySelectorAll("[data-bk-tag]")), only = root.querySelector("[data-bk-only]");
  var bar = root.querySelector("[data-bk-bar]"), count = root.querySelector("[data-bk-count]"), empty = root.querySelector("[data-bk-empty]");
  var state = { tag: "all", only: false };
  function fill(s, o) { return String(s || "").replace(/\{(\w+)\}/g, function (m, k) { return o[k]; }); }

  function pragueDay(ms) {
    try { return new Date(ms).toLocaleDateString("en-CA", { timeZone: "Europe/Prague" }); } catch (e) { return ""; }
  }
  function labels() {
    var today = pragueDay(Date.now());
    if (!/^\d{4}-\d\d-\d\d$/.test(today)) return;
    var yest = new Date(Date.parse(today + "T12:00:00Z") - 864e5).toISOString().slice(0, 10);
    days.forEach(function (d) {
      var el = d.querySelector("[data-bk-dl]"), day = d.getAttribute("data-day");
      if (el) el.textContent = day === today ? (T.today || "") : day === yest ? (T.yesterday || "") : "";
    });
  }
  function relative() {
    var now = Date.now();
    items.forEach(function (it) {
      var el = it.querySelector("[data-bk-rel]"), at = Date.parse(it.getAttribute("data-at") || ""), age = now - at, txt = "";
      if (el && !isNaN(at) && age >= 0 && age < 24 * 36e5) {
        txt = age < 36e5 ? fill(T.ago_m, { n: Math.max(1, Math.floor(age / 6e4)) }) : fill(T.ago_h, { n: Math.floor(age / 36e5) });
      }
      if (el) el.textContent = txt;
    });
  }

  function apply(animate) {
    var shown = 0, n = { all: 0 };
    items.forEach(function (it) {
      var tag = it.getAttribute("data-tag"), lvOk = !state.only || it.getAttribute("data-level") === "breaking";
      if (lvOk) { n.all++; n[tag] = (n[tag] || 0) + 1; }
      var show = lvOk && (state.tag === "all" || tag === state.tag), was = !it.hidden;
      it.hidden = !show;
      if (show) shown++;
      if (animate && show && !was) { it.classList.remove("bk-in"); void it.offsetWidth; it.classList.add("bk-in"); }
    });
    days.forEach(function (d) { d.hidden = !d.querySelector(".bk-item:not([hidden])"); });
    chips.forEach(function (c) {
      var t = c.getAttribute("data-bk-tag"), nn = c.querySelector("[data-n]");
      c.setAttribute("aria-pressed", t === state.tag ? "true" : "false");
      if (nn) nn.textContent = n[t] || 0;
    });
    if (only) only.setAttribute("aria-pressed", state.only ? "true" : "false");
    var filtered = state.tag !== "all" || state.only;
    if (count) { count.hidden = !filtered; count.textContent = filtered ? fill(T.count, { a: shown, b: items.length }) : ""; }
    if (empty) empty.hidden = shown > 0;
  }

  function fromHash() {
    var h = (location.hash || "").replace(/^#/, ""), tag = "all", lv = false;
    if (h && document.getElementById(h)) { state = { tag: "all", only: false }; return; }   // an item anchor: show everything
    h.split("&").forEach(function (kv) {
      var p = kv.split("=");
      if (p[0] === "tag" && chips.some(function (c) { return c.getAttribute("data-bk-tag") === p[1]; })) tag = p[1];
      if (p[0] === "only" && p[1] === "1") lv = true;
    });
    state = { tag: tag, only: lv };
  }
  function toHash() {
    var parts = [];
    if (state.tag !== "all") parts.push("tag=" + state.tag);
    if (state.only) parts.push("only=1");
    try { history.replaceState(null, "", location.pathname + location.search + (parts.length ? "#" + parts.join("&") : "")); } catch (e) { /* ignore */ }
  }
  function set(next) { state = next; apply(true); toHash(); }

  chips.forEach(function (c) {
    c.addEventListener("click", function () { set({ tag: c.getAttribute("data-bk-tag"), only: state.only }); });
  });
  if (only) only.addEventListener("click", function () { set({ tag: state.tag, only: !state.only }); });
  var reset = root.querySelector("[data-bk-reset]");
  if (reset) reset.addEventListener("click", function () { set({ tag: "all", only: false }); });
  window.addEventListener("hashchange", function () { fromHash(); apply(true); });

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    return new Promise(function (ok, no) {
      var ta = document.createElement("textarea");
      ta.value = text; ta.className = "vh"; ta.setAttribute("readonly", "");
      document.body.appendChild(ta); ta.select();
      var done = false;
      try { done = document.execCommand("copy"); } catch (e) { /* ignore */ }
      document.body.removeChild(ta);
      done ? ok() : no();
    });
  }
  root.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("[data-bk-copy]") : null;
    if (!b) return;
    var art = b.closest(".bk-item");
    if (!art) return;
    if (!b.hasAttribute("data-label")) b.setAttribute("data-label", b.textContent);
    copyText(location.origin + location.pathname + "#" + art.id).then(function () {
      b.textContent = T.copied || "OK";
      b.classList.add("is-ok");
      clearTimeout(b._t);
      b._t = setTimeout(function () { b.textContent = b.getAttribute("data-label"); b.classList.remove("is-ok"); }, 1600);
    }, function () { /* clipboard refused: leave the button as it is */ });
  });

  if (bar) bar.hidden = false;
  [].forEach.call(root.querySelectorAll("[data-bk-copy]"), function (b) { b.hidden = false; });
  fromHash();
  apply(false);
  labels();
  relative();
  setInterval(function () { labels(); relative(); }, 6e4);
})();

/* Closable labelled advert card inside an article (front matter sm_ads); poker pages have their own copy in poker.js. */
(function () {
  "use strict";
  var bn = document.querySelector("[data-sm-bn]");
  if (!bn || document.body.classList.contains("pk-page")) return;
  var closed = false;
  try { closed = sessionStorage.getItem("cc-sm-bn") === "1"; } catch (e) { /* ignore */ }
  if (closed) { bn.hidden = true; return; }
  bn.querySelector(".bn-x").addEventListener("click", function () {
    bn.classList.add("is-closed");
    try { sessionStorage.setItem("cc-sm-bn", "1"); } catch (e) { /* ignore */ }
    setTimeout(function () { bn.hidden = true; }, 500);
  });
})();

/* Newsletter signup: posts to a Google Form (no-cors, fire and forget). */
(function () {
  "use strict";
  var URL = "https://docs.google.com/forms/d/e/1FAIpQLSdhx7EfEbIruUCDlZGTggPjWR1QK6fNx_qxiQTjbQpVpfizCg/formResponse";
  [].forEach.call(document.querySelectorAll("form[data-nl]"), function (f) {
    var inp = f.querySelector("input[type=email]"), msg = f.querySelector(".nl-msg"), btn = f.querySelector("button[type=submit]");
    function say(t, err) { msg.textContent = t; msg.classList.toggle("is-err", !!err); msg.hidden = false; }
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var v = (inp.value || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { say(f.getAttribute("data-bad"), true); inp.focus(); return; }
      btn.disabled = true;
      var body = new URLSearchParams({ "entry.955500892": v, "entry.1311444620": f.getAttribute("data-lang") + " " + location.pathname });
      fetch(URL, { method: "POST", mode: "no-cors", body: body }).then(function () {
        f.classList.add("is-done");
        say(f.getAttribute("data-ok"), false);
        var b = document.createElement("button");   // lets behavior.js log its "sub" event
        b.type = "button"; b.hidden = true; b.setAttribute("data-sub", ""); f.appendChild(b); b.click(); b.remove();
      }, function () { btn.disabled = false; say(f.getAttribute("data-err"), true); });
    });
  });
})();
