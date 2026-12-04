/* Article recommender, client half (tools/reco_build.py makes /assets/reco-<lang>.json at build time; see growth/seo/RECOMMENDER.md).

   Only on article pages (they carry [data-smart]). Everything is computed in the reader's browser from data the reader already
   has in this browser (journey.js profile, session storage); nothing is sent anywhere except the two anonymous events
   cc_reco_show / cc_reco_click (gtag and a DOM event "cc-reco" for the collector).

   window.ccReco = { ready(cb), rank(cells, ctx) -> ordered ids, data }
   The JSON is fetched lazily, at idle, only when the experiment bucket is "reco" (html[data-exp-smart]); it is cached in
   sessionStorage. Without data, or in the "rules" bucket, site.js keeps its rule-based order. The set of links is the one in the
   static HTML; only the order changes.

   score(c) = w_rel*relevance + w_int*category affinity + w_q*quality + w_f*freshness + w_e*engagement + w_ml*ml
   then: read items out, repeat-demotion, MMR diversity (lambda 0.7), 3 shown never all from one category, one exploration slot
   (p = 0.15), and for search visitors the first place is a same-category article whenever the pool has one. */
(function () {
  "use strict";
  var box = document.querySelector("[data-smart]");
  if (!box) return;
  var root = document.documentElement;
  var lang = root.getAttribute("lang") || "en";
  var bucket = root.dataset.expSmart === "reco" ? "reco" : "rules";
  var SKEY = "cc-reco-" + lang, HKEY = "cc-reco-shown", CKEY = "cc-reco-clicked";
  var data = null, done = false, waiting = [];

  function ss(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  function jget(k, d) { try { var o = JSON.parse(ss(k) || "null"); return o == null ? d : o; } catch (e) { return d; } }

  function simv(sim, a, b) {
    var best = 0, i, r = sim[a];
    if (r) for (i = 0; i < r.length; i++) if (r[i][0] === b) { best = r[i][1]; break; }
    r = sim[b];
    if (r) for (i = 0; i < r.length; i++) if (r[i][0] === a) { if (r[i][1] > best) best = r[i][1]; break; }
    return best;
  }
  function look(list, b) { if (list) for (var i = 0; i < list.length; i++) if (list[i][0] === b) return list[i][1]; return 0; }
  function readWeight(s, d) {   // how well an article was read: seconds and scroll depth -> 0.2 .. 1
    s = typeof s === "number" ? s : 45; d = typeof d === "number" ? d : 50;
    return 0.2 + 0.4 * Math.min(1, s / 90) + 0.4 * Math.min(1, d / 100);
  }

  /* cells: elements with data-id / data-cat; ctx: {id, cat, mode, read[], cats{}, seq[], rand()} */
  function rank(cells, ctx, d) {
    d = d || data;
    if (!d || !d.items) return null;
    var W = d.weights, P = d.params, items = d.items, sim = d.sim || {}, ml = d.ml || {};
    var rand = ctx.rand || Math.random;
    var ids = cells.map(function (el) { return el.getAttribute("data-id"); });
    var catOf = {};
    cells.forEach(function (el) { catOf[el.getAttribute("data-id")] = el.getAttribute("data-cat"); });
    function cat(c) { return items[c] ? items[c].cat : catOf[c] || ""; }
    var seq = (ctx.seq || []).filter(function (x) { return x && x.id && x.id !== ctx.id; });
    var hist = seq.length ? seq.slice(-P.seq_n).reverse().map(function (x) { return [x.id, readWeight(x.s, x.d)]; })
      : (ctx.read || []).filter(function (x) { return x !== ctx.id; }).slice(-P.seq_n).reverse().map(function (x) { return [x, 0.5]; });
    var srcs = [[ctx.id, 1]];
    hist.forEach(function (h, k) { srcs.push([h[0], h[1] * Math.pow(P.seq_decay, k + 1)]); });
    var cats = {}, k;
    for (k in (ctx.cats || {})) cats[k] = ctx.cats[k];
    seq.forEach(function (x) { if (x.cat && !(ctx.cats && ctx.cats[x.cat])) cats[x.cat] = (cats[x.cat] || 0) + 1; });
    var nCats = {}, total = 0;
    Object.keys(items).forEach(function (c) { nCats[items[c].cat] = 1; });
    var K = Math.max(1, Object.keys(nCats).length);
    for (k in cats) total += cats[k];
    function aff(c) { var share = ((cats[c] || 0) + P.cat_prior) / (total + P.cat_prior * K); return Math.min(share, P.cat_cap) / P.cat_cap; }
    var shown = jget(HKEY, []).slice(-2), clicked = jget(CKEY, []);
    var now = Date.now();
    var sc = {};
    ids.forEach(function (c) {
      var it = items[c] || { q: 0.3, f: 0.3, e: 0, cat: catOf[c] };
      var f = it.f;
      if (it.pub && it.k && P.half) { var age = Math.max(0, (now - Date.parse(it.pub)) / 864e5); f = Math.pow(0.5, age / P.half[it.k]); }
      var rel = 0, mlv = 0;
      srcs.forEach(function (s) {
        var row = sim[s[0]], top = Math.max(row && row.length ? row[0][1] : 0, 0.3);
        rel = Math.max(rel, s[1] * simv(sim, s[0], c) / top);
        var mr = ml[s[0]];
        if (mr && mr.length) mlv = Math.max(mlv, s[1] * look(mr, c) / Math.max(mr[0][1], 1e-9));
      });
      var pen = 0;
      shown.forEach(function (v) { if (v.indexOf(c) >= 0 && clicked.indexOf(c) < 0) pen += P.demote; });
      sc[c] = W.rel * Math.min(1, rel) + W.int * aff(it.cat) + W.q * it.q + W.f * f + W.e * it.e + (W.ml || 0) * mlv - pen;
    });
    var seen = {};
    (ctx.read || []).forEach(function (x) { seen[x] = 1; });
    seq.forEach(function (x) { seen[x.id] = 1; });
    var left = ids.filter(function (c) { return !seen[c] && c !== ctx.id; });
    var tail = ids.filter(function (c) { return left.indexOf(c) < 0; }).sort(function (a, b) { return sc[b] - sc[a]; });
    var top = 0;
    left.forEach(function (c) { if (sc[c] > top) top = sc[c]; });
    top = top || 1;
    function best(list) { return list.reduce(function (m, c) { return m == null || sc[c] > sc[m] ? c : m; }, null); }
    var order = [];
    if (left.length) {
      var first = best(ctx.mode === "discover" ? (left.filter(function (c) { return cat(c) === ctx.cat; }).length ? left.filter(function (c) { return cat(c) === ctx.cat; }) : left) : left);
      order.push(first);
      left.splice(left.indexOf(first), 1);
    }
    var lam = P.mmr;
    while (left.length) {
      var pick = null, pv = -1e9;
      left.forEach(function (c) {
        var m = 0;
        order.forEach(function (s) { var v = simv(sim, c, s); if (v > m) m = v; });
        var v = lam * sc[c] / top - (1 - lam) * m;
        if (v > pv) { pv = v; pick = c; }
      });
      order.push(pick);
      left.splice(left.indexOf(pick), 1);
    }
    var seenCats = {};
    for (k in cats) if (cats[k] > 0) seenCats[k] = 1;
    seenCats[ctx.cat] = 1;
    hist.forEach(function (h) { seenCats[cat(h[0])] = 1; });
    var movedFor = null;
    if (order.length > 3 && rand() < P.explore) {   // exploration slot: best item of a category not opened yet
      var fresh = order.slice(2).filter(function (c) { return !seenCats[cat(c)]; });
      if (fresh.length) { movedFor = best(fresh); order.splice(order.indexOf(movedFor), 1); order.splice(2, 0, movedFor); }
    }
    if (order.length > 3 && cat(order[0]) === cat(order[1]) && cat(order[1]) === cat(order[2])) {   // never three of one topic
      var others = order.slice(3).filter(function (c) { return cat(c) !== cat(order[0]); });
      if (others.length) { var o = best(others); order.splice(order.indexOf(o), 1); order.splice(2, 0, o); }
    }
    return order.concat(tail);
  }

  function finish(ok) {
    if (done) return;
    done = true;
    var cbs = waiting; waiting = [];
    cbs.forEach(function (cb) { try { cb(ok); } catch (e) { /* a broken callback must not stop the rest */ } });
    setTimeout(report, 0);
  }

  function report() {   // cc_reco_show once per page view, cc_reco_click on a click; the order is final by now
    var shownIds = Array.prototype.slice.call(box.querySelectorAll(".smart-i")).filter(function (el) { return !el.hidden; })
      .map(function (el) { return el.getAttribute("data-id"); });
    var ranker = box.getAttribute("data-ranker") || "rules";
    var h = jget(HKEY, []); h.push(shownIds); ssSet(HKEY, JSON.stringify(h.slice(-4)));
    function emit(name, extra) {
      var p = { bucket: bucket, ranker: ranker, mode: box.getAttribute("data-mode") || "", article_id: box.getAttribute("data-id") };
      for (var k in extra) p[k] = extra[k];
      if (window.gtag) window.gtag("event", name, p);
      try { document.dispatchEvent(new CustomEvent("cc-reco", { detail: { event: name, properties: p } })); } catch (e) { /* old browser */ }
    }
    emit("cc_reco_show", { ids: shownIds.join(",") });
    box.addEventListener("click", function (e) {
      var a = e.target && e.target.closest ? e.target.closest("a") : null, cell = a && a.closest(".smart-i");
      if (!cell) return;
      var id = cell.getAttribute("data-id"), c = jget(CKEY, []);
      if (c.indexOf(id) < 0) { c.push(id); ssSet(CKEY, JSON.stringify(c.slice(-40))); }
      emit("cc_reco_click", { clicked_id: id, position: shownIds.indexOf(id) + 1 });
    });
  }

  function parseData(txt) { try { var d = JSON.parse(txt); return d && d.v === 1 && d.items ? d : null; } catch (e) { return null; } }

  function load() {
    var cached = ss(SKEY);
    if (cached) { data = parseData(cached); if (data) return finish(true); }
    if (!window.fetch) return finish(false);
    fetch("/assets/reco-" + lang + ".json").then(function (r) { return r.ok ? r.text() : Promise.reject(); }).then(function (t) {
      data = parseData(t);
      if (data) ssSet(SKEY, t);
      finish(!!data);
    }).catch(function () { finish(false); });
  }

  window.ccReco = {
    ready: function (cb) { if (done) setTimeout(function () { cb(!!data); }, 0); else waiting.push(cb); },
    rank: function (cells, ctx) { return rank(cells, ctx); },
    rankWith: rank,
    get data() { return data; }
  };

  function start() {
    if (bucket !== "reco") { setTimeout(function () { finish(false); }, 100); return; }
    if (window.requestIdleCallback) requestIdleCallback(load, { timeout: 1500 }); else setTimeout(load, 200);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
