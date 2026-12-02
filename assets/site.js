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
  loadPrices(); loadChart();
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
  fetch("https://abacus.jasoncameron.dev/" + (seen ? "get" : "hit") + "/cryptoczechia/" + key)
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || typeof d.value !== "number") return;
      try { sessionStorage.setItem("cc-v-" + key, "1"); } catch (e) { /* ignore */ }
      el.querySelector("b").textContent = d.value.toLocaleString(document.documentElement.lang || "en");
      el.hidden = false;
    }).catch(function () { /* counter unreachable: leave hidden */ });
})();

