/* CryptoCzechia tool pages: live BTC price + converter + 30-day chart, licence register search, Czech crypto tax calculator. */
(function () {
  "use strict";
  var API = "https://api.coingecko.com/api/v3";
  var LOC = { en: "en-GB", cs: "cs-CZ", ru: "ru-RU" };
  var TXT = {
    en: { fail: "Could not load live data. Please try again later.", ch: "24h", none: "No results", tax: "Estimated tax", taxable: "Taxable proceeds", base: "Taxable income", exempt: "Exempt proceeds", exT: "time test (more than 3 years)", exV: "value test (up to CZK 100,000)", over: "Proceeds above CZK 40 million from the time test are not exempt — consult a tax adviser.", cost: "Purchase cost cannot exceed the proceeds it relates to; capped." },
    cs: { fail: "Živá data se nepodařilo načíst. Zkuste to prosím později.", ch: "24 h", none: "Žádné výsledky", tax: "Odhad daně", taxable: "Zdanitelné příjmy", base: "Základ daně", exempt: "Osvobozené příjmy", exT: "časový test (déle než 3 roky)", exV: "hodnotový test (do 100 000 Kč)", over: "Příjmy nad 40 milionů Kč z časového testu nejsou osvobozeny — obraťte se na daňového poradce.", cost: "Pořizovací cena nemůže převýšit příslušné příjmy; omezeno." },
    ru: { fail: "Не удалось загрузить данные. Попробуйте позже.", ch: "24 ч", none: "Ничего не найдено", tax: "Оценка налога", taxable: "Облагаемая выручка", base: "Налоговая база", exempt: "Освобождённая выручка", exT: "правило 3 лет", exV: "лимит 100 000 крон", over: "Выручка сверх 40 млн крон по правилу 3 лет не освобождается — обратитесь к налоговому консультанту.", cost: "Цена покупки не может превышать соответствующую выручку; ограничено." }
  };
  function $(root, sel) { return root.querySelector(sel); }
  function fmt(lang, v, cur, max) {
    var o = cur ? { style: "currency", currency: cur.toUpperCase(), maximumFractionDigits: max == null ? 0 : max } : { maximumFractionDigits: max == null ? 8 : max };
    return new Intl.NumberFormat(LOC[lang], o).format(v);
  }
  function getJSON(url) {
    return fetch(url, { headers: { accept: "application/json" } }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function num(el) { var v = parseFloat(String(el.value).replace(",", ".")); return isFinite(v) && v > 0 ? v : 0; }

  function price(root) {
    var lang = root.dataset.lang, t = TXT[lang], p = null, last = "btc", coin = root.dataset.coin || "bitcoin";
    function m(v) { return v >= 100 ? 0 : v >= 1 ? 2 : 4; }
    if (+root.dataset.czk) p = { czk: +root.dataset.czk, eur: +root.dataset.eur, usd: +root.dataset.usd };
    var q = function (k) { return $(root, '[data-tp="' + k + '"]'); };
    var inB = q("in-btc"), inF = q("in-fiat"), cur = q("cur");
    function conv(from) {
      if (!p) return;
      last = from;
      var rate = p[cur.value];
      if (from === "btc") inF.value = num(inB) ? +(num(inB) * rate).toFixed(2) : "";
      else inB.value = num(inF) ? +(num(inF) / rate).toFixed(8) : "";
    }
    inB.addEventListener("input", function () { conv("btc"); });
    inF.addEventListener("input", function () { conv("fiat"); });
    cur.addEventListener("change", function () { conv(last); });
    function load() {
      getJSON(API + "/simple/price?ids=" + coin + "&vs_currencies=czk,eur,usd&include_24hr_change=true").then(function (d) {
        var b = d[coin]; p = { czk: b.czk, eur: b.eur, usd: b.usd };
        q("czk").textContent = fmt(lang, b.czk, "czk", m(b.czk));
        q("eur").textContent = fmt(lang, b.eur, "eur", m(b.eur));
        q("usd").textContent = fmt(lang, b.usd, "usd", m(b.usd));
        var ch = b.czk_24h_change, el = q("ch");
        el.textContent = (ch >= 0 ? "▲ " : "▼ ") + fmt(lang, Math.abs(ch), null, 2) + " % (" + t.ch + ")";
        el.className = "tp-ch " + (ch >= 0 ? "up" : "down");
        conv(last);
      }).catch(function () { var el = q("ch"); el.textContent = p ? "" : t.fail; el.className = "tp-ch"; el.style.whiteSpace = "normal"; conv(last); });
    }
    function chart() {
      getJSON(API + "/coins/" + coin + "/market_chart?vs_currency=czk&days=30").then(function (d) {
        var pts = d.prices; if (!pts || pts.length < 2) return;
        var box = q("chart"), W = Math.max(280, Math.round(box.clientWidth || 800)), H = Math.max(160, Math.round(W * 7 / 16)), P = 8, L = 58, B = 26;
        var xs = pts.map(function (x) { return x[0]; }), ys = pts.map(function (x) { return x[1]; });
        var x0 = xs[0], x1 = xs[xs.length - 1], lo = Math.min.apply(null, ys), hi = Math.max.apply(null, ys), pad = (hi - lo) * 0.08 || 1;
        lo -= pad; hi += pad;
        var X = function (v) { return L + (v - x0) / (x1 - x0) * (W - L - P); };
        var Y = function (v) { return P + (hi - v) / (hi - lo) * (H - P - B); };
        var line = pts.map(function (x, i) { return (i ? "L" : "M") + X(x[0]).toFixed(1) + " " + Y(x[1]).toFixed(1); }).join("");
        var col = ys[ys.length - 1] >= ys[0] ? "var(--up)" : "var(--down)";
        var g = "", i, v;
        for (i = 0; i <= 3; i++) {
          v = lo + (hi - lo) * i / 3;
          g += '<line x1="' + L + '" x2="' + (W - P) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="var(--line)"/>' +
            '<text x="' + (L - 6) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="var(--ink-3)">' + (hi >= 20000 ? fmt(lang, Math.round(v / 1000), null, 0) + "k" : fmt(lang, v, null, hi >= 100 ? 0 : 2)) + "</text>";
        }
        var nx = W < 500 ? 2 : 4;
        for (i = 0; i <= nx; i++) {
          v = x0 + (x1 - x0) * i / nx;
          g += '<text x="' + X(v).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + (i === 0 ? "start" : i === nx ? "end" : "middle") +
            '" font-size="12" fill="var(--ink-3)">' + new Date(v).toLocaleDateString(LOC[lang], { day: "numeric", month: "numeric" }) + "</text>";
        }
        q("chart").innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" aria-hidden="true">' + g +
          '<path d="' + line + "L" + X(x1).toFixed(1) + " " + (H - B) + "L" + L + " " + (H - B) + 'Z" fill="' + col + '" opacity=".1"/>' +
          '<path d="' + line + '" fill="none" stroke="' + col + '" stroke-width="2.2" vector-effect="non-scaling-stroke"/></svg>';
      }).catch(function () { var c = q("chart"); c.textContent = t.fail; c.className += " tool-note"; });
    }
    conv("btc"); load(); chart(); setInterval(load, 60000);
  }

  function register(root) {
    var lang = root.dataset.lang, t = TXT[lang], rows = [];
    var q = $(root, '[data-rg="q"]'), n = $(root, '[data-rg="n"]'), list = $(root, '[data-rg="list"]');
    function li(r) {
      var el = document.createElement("li"), s = document.createElement("strong");
      s.textContent = r.n; el.appendChild(s);
      var sm = document.createElement("small");
      sm.textContent = " · " + r.h + " · " + r.a + " · " + r.d + (r.l && r.l !== r.n ? " · " + r.l : "");
      el.appendChild(sm);
      if (/^https?:\/\//.test(r.w)) {
        var a = document.createElement("a"); a.href = r.w; a.rel = "nofollow noopener"; a.target = "_blank";
        a.textContent = r.w.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
        el.appendChild(document.createElement("br")); el.appendChild(a);
      }
      return el;
    }
    function render() {
      var s = q.value.trim().toLowerCase();
      var hits = rows.filter(function (r) { return !s || (r.n + " " + r.l + " " + r.lei + " " + r.w).toLowerCase().indexOf(s) >= 0; });
      n.textContent = hits.length;
      list.textContent = "";
      if (!hits.length) { var e = document.createElement("li"); e.textContent = t.none; list.appendChild(e); return; }
      hits.slice(0, 250).forEach(function (r) { list.appendChild(li(r)); });
    }
    getJSON("/assets/casps-cz.json").then(function (d) { rows = d; render(); });
    q.addEventListener("input", render);
  }

  function taxcalc(root) {
    var lang = root.dataset.lang, t = TXT[lang];
    var g = function (k) { return num($(root, '[data-tx="' + k + '"]')); }, out = $(root, '[data-tx="out"]');
    function row(label, v, cls) {
      var d = document.createElement("div"); d.className = "row" + (cls ? " " + cls : "");
      var a = document.createElement("span"); a.textContent = label;
      var b = document.createElement("span"); b.textContent = fmt(lang, v, "czk");
      d.appendChild(a); d.appendChild(b); return d;
    }
    function note(s) { var p = document.createElement("p"); p.className = "tool-note"; p.textContent = s; return p; }
    function calc() {
      var A = g("a"), Bv = g("b"), C = Math.min(g("c"), Bv), D = g("d");
      var exT = Math.min(A, 40e6), overT = A - exT;
      var nonEmt = Bv - C, exV = nonEmt <= 100000 ? nonEmt : 0;
      var taxable = Bv - exV;
      var costShare = Bv > 0 ? D * taxable / Bv : 0;
      if (costShare > taxable) costShare = taxable;
      var base = Math.max(0, taxable - costShare) + overT;
      out.textContent = "";
      out.appendChild(row(t.exempt + " — " + t.exT, exT));
      out.appendChild(row(t.exempt + " — " + t.exV, exV));
      out.appendChild(row(t.taxable, taxable + overT));
      out.appendChild(row(t.base, base));
      out.appendChild(row(t.tax + " (15 %)", Math.round(base * 0.15), "total"));
      if (overT > 0) out.appendChild(note(t.over));
      if (D > Bv) out.appendChild(note(t.cost));
    }
    root.querySelectorAll("input[data-tx]").forEach(function (el) { el.addEventListener("input", calc); });
    calc();
  }

  function markets(root) {
    var lang = root.dataset.lang;
    function load() {
      getJSON(API + "/coins/markets?vs_currency=czk&order=market_cap_desc&per_page=20&page=1&price_change_percentage=24h").then(function (d) {
        d.forEach(function (c) {
          var tr = root.querySelector('tr[data-id="' + c.id + '"]'); if (!tr) return;
          var p = c.current_price;
          tr.querySelector(".mk-p").textContent = fmt(lang, p, "czk", p >= 100 ? 0 : p >= 1 ? 2 : 4);
          var ch = c.price_change_percentage_24h, el = tr.querySelector(".mk-ch");
          if (ch != null) {
            el.textContent = (ch >= 0 ? "▲ " : "▼ ") + fmt(lang, Math.abs(ch), null, 2) + " %";
            el.className = "mk-ch " + (ch >= 0 ? "up" : "down");
          }
        });
      }).catch(function () { /* keep the server-rendered snapshot */ });
    }
    load(); setInterval(load, 120000);
  }

  var H = { price: price, markets: markets, register: register, taxcalc: taxcalc };
  document.querySelectorAll(".tool[data-tool]").forEach(function (el) { var f = H[el.dataset.tool]; if (f) f(el); });
})();
