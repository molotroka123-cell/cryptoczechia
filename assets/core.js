/* Core 2.0, step 1: where the "Breaking" strip and the category sections sit for this reader (default: the strip at the bottom).
   Synchronous, in <head> of home pages: local data only, sends nothing, sets attributes on <html>; CSS turns them into `order`.
   DOM order never changes. Docs: growth/seo/CORE2.md. Telemetry (cc_home_block*) lives in behavior.js. */
(function () {
  "use strict";
  // Starting values, to be re-fitted from measured click-through and scroll-past data (growth/seo/CORE2.md). Not tuned yet.
  var W = { A: .35, F: .25, L: .15, N: .15, V: .10, top: .72, mid: .55, topA: .6, hold: .15, explore: .10, halfH: 6, K: 5, reads: 2, visits: 2 };
  var TAG = { markets: "trhy", regulation: "regulace", security: "bezpecnost", czechia: "praha" };   // tech: no category, neutral
  var HOME = ["regulace", "bezpecnost", "praha", "trhy"], root = document.documentElement;

  function score(p, items, ctx) {
    p = p || {}; ctx = ctx || {};
    var cats = p.cats || {}, seen = ctx.seen || {}, now = ctx.now || Date.now(), nr = (p.read || []).length, tot = 0, k, best = null;
    for (k in cats) tot += cats[k] || 0;
    var V = ctx.src === "search" || ctx.src === "ad" ? .3 : p.n >= W.visits && (ctx.src === "direct" || ctx.src === "telegram") ? 1 : .6;
    (items || []).forEach(function (it) {
      var age = Math.max(0, (now - it.t * 6e4) / 36e5);
      if (age >= 24) return;
      var c = TAG[it.tag], s = seen[it.id] || {};
      var P = { A: c && nr >= W.reads ? Math.min(((cats[c] || 0) + .5) / (tot + .5 * W.K), .5) / .5 : .5, F: Math.pow(.5, age / W.halfH),
                L: it.level === "breaking" ? 1 : .4, N: s.c || s.v >= 2 ? 0 : s.v === 1 ? .5 : 1, V: V };
      var S = W.A * P.A + W.F * P.F + W.L * P.L + W.N * P.N + W.V * P.V;
      if (!best || S > best.S) best = { S: S, parts: P, top_item: it.id };
    });
    if (!best) return null;
    best.returning = p.n >= W.visits && nr >= W.reads;   // new readers: always low, whatever the score
    best.pos = !best.returning ? "low" : best.S >= W.top && best.parts.A >= W.topA && best.parts.N === 1 ? "top"   /* top only once: after the reader has seen the item it never returns to the top (owner 04.12) */
       : best.S >= W.mid ? "mid" : "low";
    return best;
  }

  function order(p, cats) {
    var c = (p && p.cats) || {};
    if (((p && p.read) || []).length < W.reads) return cats.slice();
    return cats.map(function (k, i) { return [k, i]; }).sort(function (a, b) { return (c[b[0]] || 0) - (c[a[0]] || 0) || a[1] - b[1]; })
      .map(function (x) { return x[0]; });
  }

  // same consent rule as journey.js: the device keeps things only after "2"; otherwise the tab session
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function ss(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  var ok = ls("cc-consent") === "granted" && ls("cc-consent-v") === "2";
  function get(k) { var v = ok ? ls(k) : null; return v === null ? ss(k) : v; }
  function put(k, v) { try { (ok ? localStorage : sessionStorage).setItem(k, v); } catch (e) { /* storage unavailable */ } }
  function json(s) { try { var o = JSON.parse(s || "null"); return o && typeof o === "object" ? o : null; } catch (e) { return null; } }

  function profile() {
    var p = { n: 0, read: [], cats: {} };
    [ok ? json(ls("cc-j")) : null, json(ss("cc-js"))].forEach(function (o) {
      if (!o) return;
      p.n = Math.max(p.n, o.n || 0);
      (o.read || []).forEach(function (x) { if (p.read.indexOf(x) < 0) p.read.push(x); });
      for (var k in o.cats || {}) p.cats[k] = Math.max(p.cats[k] || 0, o.cats[k]);
    });
    return p;
  }

  function source() {
    var h = "", path = "", own = false;
    if (/[?&]utm_medium=(cpc|ads)(&|$)/i.test(location.search) || /^\/go\//.test(location.pathname)) return "ad";
    try { var u = new URL(document.referrer); h = u.hostname.replace(/^www\./, ""); path = u.pathname; own = h === location.hostname.replace(/^www\./, ""); } catch (x) { h = ""; }
    if (own) { var s = ss("cc-srcv") || ""; return /^\/go\//.test(path) ? "ad" : /^(google|seznam|bing|yandex|duckduckgo|ai)$/.test(s) ? "search" : s === "telegram" ? "telegram" : "direct"; }
    if (!h) return "direct";
    if (/(^|\.)(google\.[a-z.]+|bing\.com|seznam\.cz|yandex\.[a-z]+|ya\.ru|duckduckgo\.com)$/.test(h)) return "search";
    return /(^|\.)t\.me$|telegram\.org$/.test(h) ? "telegram" : "other";
  }

  // views / clicks per breaking item (the novelty term); called by behavior.js when the strip is seen or clicked
  function mark(ids, clicked) {
    var m = json(get("cc-bk-seen")) || {};
    ids.forEach(function (id) { var s = m[id] || (m[id] = { v: 0, c: 0 }); s.v++; });
    if (clicked) (m[clicked] || (m[clicked] = { v: 0, c: 0 })).c = 1;
    put("cc-bk-seen", JSON.stringify(m));
  }

  var core = window.ccCore = { score: score, order: order, mark: mark, W: W, state: null };

  var p = profile(), u = parseFloat(get("cc-core-u"));
  if (!(u >= 0 && u < 1)) { u = Math.random(); put("cc-core-u", u.toFixed(6)); }
  var bucket = u < W.hold ? "control" : "test";
  root.setAttribute("data-core-bucket", bucket);
  if (bucket !== "control") order(p, HOME).forEach(function (c, i) { if (i) root.setAttribute("data-o-" + c, i); });

  var raw = root.getAttribute("data-bk-meta");
  if (!raw) return;
  var items = raw.split(";").map(function (s) { s = s.split("|"); return { id: s[0], tag: s[1], level: s[2], t: +s[3] }; });
  var seen = json(get("cc-bk-seen")) || {}, live = {}, drop = false, k;
  items.forEach(function (it) { live[it.id] = 1; });
  for (k in seen) if (!live[k]) { delete seen[k]; drop = true; }
  if (drop) put("cc-bk-seen", JSON.stringify(seen));
  var r = score(p, items, { src: source(), seen: seen });
  if (!r) return;
  var pos = bucket === "control" ? "low" : r.pos, explored = false;
  if (bucket !== "control" && r.returning && Math.random() < W.explore) {   // exploration: only returning readers; top half as likely as mid or low
    var x = Math.random() * 2.5;
    pos = x < .5 ? "top" : x < 1.5 ? "mid" : "low";
    explored = true;
  }
  root.setAttribute("data-bk-pos", pos);
  core.state = { pos: pos, score: Math.round(r.S * 100) / 100, bucket: bucket, explored: explored, top_item: r.top_item, scored_pos: r.pos };
})();
