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
    /* All providers are static table rows; the search box only hides the rows that do not match. */
    var q = $(root, '[data-rg="q"]'), n = $(root, '[data-rg="n"]'), none = $(root, '[data-rg="none"]');
    var rows = Array.prototype.slice.call(root.querySelectorAll('[data-rg="table"] tbody tr'));
    function render() {
      var s = q.value.trim().toLowerCase(), c = 0;
      rows.forEach(function (r) {
        var hit = !s || (r.getAttribute("data-k") || "").indexOf(s) >= 0;
        r.hidden = !hit;
        if (hit) c++;
      });
      n.textContent = c;
      if (none) none.hidden = c > 0;
    }
    q.addEventListener("input", render);
  }

  function taxcalc(root) {
    var lang = root.dataset.lang, t = TXT[lang], M = root.dataset, en = lang === "en", gs = en ? "," : "\u00a0", ds = en ? "." : ",";
    var K = ["a", "b", "c", "d"], inp = {}, val = { a: 0, b: 0, c: 0, d: 0 }, els = {}, bars = {}, empty = true, resVis = true, SK = "cc-tx";
    K.forEach(function (k) { inp[k] = $(root, 'input[data-tx="' + k + '"]'); });
    root.querySelectorAll("[data-v]").forEach(function (e) { els[e.dataset.v] = e; });
    root.querySelectorAll("[data-b]").forEach(function (e) { bars[e.dataset.b] = e; });
    var S = function (n) { return $(root, '[data-s="' + n + '"]'); }, out = $(root, '[data-tx="out"]');
    function parse(s) {
      var bad = /[^\d\s.,\u00a0]/.test(s), m = s.replace(/[^\d.,]/g, ""), i = en ? m.indexOf(".") : m.search(/[.,]/);
      var ip = (i < 0 ? m : m.slice(0, i)).replace(/\D/g, "").replace(/^0+(?=\d)/, ""), dp = i < 0 ? null : m.slice(i + 1).replace(/\D/g, "").slice(0, 2);
      return { bad: bad, n: parseFloat((ip || "0") + (dp ? "." + dp : "")), s: ip.replace(/\B(?=(\d{3})+$)/g, gs) + (dp === null ? "" : ds + dp) };
    }
    function sig(s) { return s.replace(en ? /[^\d.]/g : /[^\d.,]/g, "").length; }
    function note(s) { var p = document.createElement("p"); p.className = "tool-note"; p.textContent = s; return p; }
    function put(k, s) { var e = els[k]; if (e && e.textContent !== s) { e.textContent = s; e.classList.remove("tx-t"); void e.offsetWidth; e.classList.add("tx-t"); } }
    function money(v) { return fmt(lang, v, "czk"); }
    function warn(k, msg) {
      var w = $(root, '[data-w="' + k + '"]'); w.textContent = msg || ""; w.hidden = !msg;
      inp[k].setAttribute("aria-invalid", msg ? "true" : "false"); inp[k].closest(".tx-f").classList.toggle("tx-err", !!msg);
    }
    function calc() {
      var A = val.a, Bv = val.b, C = Math.min(val.c, Bv), D = val.d;
      var exT = Math.min(A, 40e6), overT = A - exT;
      var nonEmt = Bv - C, exV = nonEmt <= 100000 ? nonEmt : 0;
      var taxable = Bv - exV;
      var costShare = Bv > 0 ? D * taxable / Bv : 0;
      if (costShare > taxable) costShare = taxable;
      var base = Math.max(0, taxable - costShare) + overT, tax = Math.round(base * 0.15);
      empty = A + Bv <= 0;
      var seg = { exT: exT, exV: exV, taxable: taxable + overT };
      put("exT", money(exT)); put("exV", money(exV)); put("taxable", money(taxable + overT)); put("base", money(base));
      put("tax", money(tax)); put("taxbig", money(tax)); put("sumtax", money(tax));
      Object.keys(seg).forEach(function (k) { bars[k].hidden = !(seg[k] > 0); bars[k].style.flexGrow = seg[k]; });
      S("empty").hidden = !empty; S("body").hidden = empty; S("zero").hidden = tax > 0; out.classList.toggle("tx-nil", tax === 0);
      var me = S("meter"); me.hidden = !(nonEmt > 0);
      put("used", M.mUsed.replace("{a}", fmt(lang, nonEmt, null, 0)).replace("{b}", fmt(lang, 100000, null, 0)));
      bars.meter.style.width = Math.min(nonEmt / 1000, 100) + "%"; me.classList.toggle("tx-over", nonEmt > 100000); S("overlim").hidden = !(nonEmt > 100000);
      var n = S("notes"); n.textContent = "";
      if (overT > 0) n.appendChild(note(t.over));
      if (D > Bv) n.appendChild(note(t.cost));
      warn("c", val.c > Bv ? M.mEmt : "");
      showSum();
    }
    function showSum() { S("sum").hidden = empty || resVis; }
    function save() { try { sessionStorage.setItem(SK, JSON.stringify(K.map(function (k) { return inp[k].value; }))); } catch (x) {} }
    function set(k, s) { var p = parse(s); inp[k].value = p.s; val[k] = p.n; }
    function fill(arr) { K.forEach(function (k, i) { set(k, String(arr[i] == null ? "" : arr[i])); }); calc(); save(); }
    K.forEach(function (k) {
      inp[k].addEventListener("input", function () {
        var el = inp[k], c = sig(el.value.slice(0, el.selectionStart || 0)), p = parse(el.value), i, r = 0;
        el.value = p.s; val[k] = p.n;
        for (i = 0; i < p.s.length && r < c; i++) if (/[\d]/.test(p.s[i]) || p.s[i] === ds) r++;
        try { el.setSelectionRange(i, i); } catch (x) {}
        calc(); if (p.bad) warn(k, M.mBad); else if (k !== "c") warn(k, ""); save();
      });
    });
    root.addEventListener("click", function (ev) {
      var b = ev.target.closest("button"), k, p; if (!b) return;
      if (b.classList.contains("tx-q")) {
        p = b.closest(".tx-f").querySelector(".tx-help"); p.hidden = !p.hidden; b.setAttribute("aria-expanded", String(!p.hidden));
      } else if (b.dataset.add) { k = b.dataset.for; set(k, String(val[k] + +b.dataset.add)); calc(); save(); inp[k].focus(); }
      else if (b.dataset.clr) { k = b.dataset.clr; set(k, ""); calc(); save(); inp[k].focus(); }
      else if (b.dataset.act === "ex") fill(M.mEx.split(","));
      else if (b.dataset.act === "rs") { fill([]); inp.a.focus(); }
      else if (b.dataset.act === "cp") {
        var tx = [document.title].concat([].map.call(root.querySelectorAll(".tx-line"), function (d) { return d.querySelector(".tx-ll").textContent + ": " + d.querySelector("b").textContent; }), [location.href.split("#")[0]]).join("\n");
        var done = function () { var o = b.textContent; b.textContent = b.dataset.done; setTimeout(function () { b.textContent = o; }, 1600); };
        var fb = function () { var a = document.createElement("textarea"); a.value = tx; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); try { document.execCommand("copy"); done(); } catch (x) {} a.remove(); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tx).then(done, fb); else fb();
      }
    });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en_) { resVis = en_[0].isIntersecting || en_[0].boundingClientRect.top < 0; showSum(); }).observe($(root, ".tx-res"));
    var saved = null; try { saved = JSON.parse(sessionStorage.getItem(SK)); } catch (x) {}
    fill(Array.isArray(saved) && saved.length === 4 ? saved : []);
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

  /* ---------- calculators: converter, satoshi, profit / break-even, DCA, halving ---------- */
  var TX2 = {
    en: { live: "Live CoinGecko rates, updated", coins: "Coins bought", feeB: "Buy fee", gross: "Sale value before the fee", feeS: "Sell fee", net: "Proceeds after fees", pl: "Net profit / loss", roi: "ROI", be: "Break-even sell price", need: "Enter the buy price and the amount invested (fees below 100 %).",
      n: "Number of purchases", inv: "Total invested", got: "Bought", avg: "Average buy price", val: "Value today", dpl: "Profit / loss", loading: "Loading historical prices…", none: "No purchase falls into this period yet. Choose an earlier date.", amt: "Enter the amount per purchase.", clamp: "The first purchase was moved into the last 365 days, the range of the available data.",
      dfail: "Historical prices could not be loaded. CoinGecko limits free requests — please try again in a minute." },
    cs: { live: "Živé kurzy CoinGecko, aktualizováno", coins: "Koupeno mincí", feeB: "Poplatek za nákup", gross: "Hodnota prodeje před poplatkem", feeS: "Poplatek za prodej", net: "Výnos po poplatcích", pl: "Čistý zisk / ztráta", roi: "ROI", be: "Break-even prodejní cena", need: "Zadejte nákupní cenu a investovanou částku (poplatky pod 100 %).",
      n: "Počet nákupů", inv: "Celkem vloženo", got: "Nakoupeno", avg: "Průměrná nákupní cena", val: "Dnešní hodnota", dpl: "Zisk / ztráta", loading: "Načítám historické ceny…", none: "Do tohoto období zatím nespadá žádný nákup. Zvolte dřívější datum.", amt: "Zadejte částku na jeden nákup.", clamp: "První nákup byl posunut do posledních 365 dní, tedy do rozsahu dostupných dat.",
      dfail: "Historické ceny se nepodařilo načíst. CoinGecko omezuje počet bezplatných dotazů — zkuste to prosím za minutu znovu." },
    ru: { live: "Актуальные курсы CoinGecko, обновлено", coins: "Куплено монет", feeB: "Комиссия за покупку", gross: "Стоимость продажи до комиссии", feeS: "Комиссия за продажу", net: "Выручка после комиссий", pl: "Чистая прибыль / убыток", roi: "ROI", be: "Цена безубыточности", need: "Введите цену покупки и вложенную сумму (комиссии меньше 100 %).",
      n: "Количество покупок", inv: "Всего вложено", got: "Куплено", avg: "Средняя цена покупки", val: "Стоимость сегодня", dpl: "Прибыль / убыток", loading: "Загружаю исторические цены…", none: "В этот период пока не попадает ни одна покупка. Выберите более раннюю дату.", amt: "Введите сумму одной покупки.", clamp: "Первая покупка перенесена в пределы последних 365 дней — диапазона доступных данных.",
      dfail: "Не удалось загрузить исторические цены. CoinGecko ограничивает бесплатные запросы — попробуйте ещё раз через минуту." }
  };
  var FIAT = { czk: 1, eur: 1, usd: 1 };
  function mkRow(label, text, cls) {
    var d = document.createElement("div"); d.className = "row" + (cls ? " " + cls : "");
    var a = document.createElement("span"); a.textContent = label;
    var b = document.createElement("span"); b.textContent = text;
    d.appendChild(a); d.appendChild(b); return d;
  }
  function mkNote(s) { var p = document.createElement("p"); p.className = "tool-note"; p.textContent = s; return p; }
  function plain(v, d) { var s = v.toFixed(d); return s.indexOf(".") < 0 ? s : s.replace(/\.?0+$/, ""); } /* value for <input type=number>, never exponent notation */
  function signed(lang, v, cur, max) { return (v > 0 ? "+" : "") + fmt(lang, v, cur, max); }
  function clock(lang) { return new Date().toLocaleTimeString(LOC[lang], { hour: "2-digit", minute: "2-digit" }); }

  function convert(root) {
    var lang = root.dataset.lang, t = TX2[lang], coins = JSON.parse(root.dataset.coins);
    var v = { czk: 1, eur: +root.dataset.eur, usd: +root.dataset.usd }, sym = {}; /* v = value of one unit in CZK */
    coins.forEach(function (c) { v[c.id] = +c.p; sym[c.id] = c.sym; });
    var q = function (k) { return $(root, '[data-cv="' + k + '"]'); };
    var amt = q("amt"), from = q("from"), to = q("to"), out = q("out"), rate = q("rate"), st = q("status");
    function show(x, u) {
      if (FIAT[u]) return fmt(lang, x, u, x >= 1 || x === 0 ? 2 : 6);
      return fmt(lang, x, null, x >= 100 ? 2 : x >= 1 ? 4 : 8) + " " + sym[u];
    }
    function calc() {
      var f = from.value, g = to.value; if (!(v[f] > 0) || !(v[g] > 0)) return;
      var a = num(amt), r = v[f] / v[g];
      out.textContent = show(a, f) + " = " + show(a * r, g);
      rate.textContent = f === g ? "" : show(1, f) + " = " + show(r, g) + " · " + show(1, g) + " = " + show(1 / r, f);
    }
    function load() {
      getJSON(API + "/simple/price?ids=" + coins.map(function (c) { return c.id; }).join(",") + "&vs_currencies=czk,eur,usd").then(function (d) {
        var n = 0, b = d.bitcoin;
        coins.forEach(function (c) { var p = d[c.id]; if (p && p.czk > 0) { v[c.id] = p.czk; n++; } });
        if (b && b.czk > 0 && b.eur > 0 && b.usd > 0) { v.eur = b.czk / b.eur; v.usd = b.czk / b.usd; }
        if (n) { st.textContent = t.live + " " + clock(lang) + "."; calc(); }
      }).catch(function () { /* keep the server-rendered snapshot and its timestamp */ });
    }
    amt.addEventListener("input", calc);
    from.addEventListener("change", calc);
    to.addEventListener("change", calc);
    q("swap").addEventListener("click", function () { var x = from.value; from.value = to.value; to.value = x; calc(); });
    calc(); load(); setInterval(load, 120000);
  }

  function sats(root) {
    var lang = root.dataset.lang, t = TX2[lang], last = "sat";
    var p = { czk: +root.dataset.czk, eur: +root.dataset.eur, usd: +root.dataset.usd };
    var q = function (k) { return $(root, '[data-st="' + k + '"]'); };
    var inS = q("sat"), inB = q("btc"), inF = q("fiat"), cur = q("cur"), rate = q("rate"), st = q("status");
    function upd(src) {
      last = src;
      var c = cur.value, r = p[c], btc = src === "sat" ? Math.round(num(inS)) / 1e8 : src === "btc" ? num(inB) : num(inF) / r, f = btc * r;
      if (src !== "sat") inS.value = btc ? Math.round(btc * 1e8) : "";
      if (src !== "btc") inB.value = btc ? plain(btc, 8) : "";
      if (src !== "fiat") inF.value = btc ? plain(f, f >= 1 ? 2 : 4) : "";
      rate.textContent = "1 BTC = " + fmt(lang, r, c, 0) + " · " + fmt(lang, 1000, null, 0) + " sats = " + fmt(lang, r / 1e5, c, 2) +
        " · " + fmt(lang, 1, c, 0) + " = " + fmt(lang, 1e8 / r, null, 0) + " sats";
    }
    inS.addEventListener("input", function () { upd("sat"); });
    inB.addEventListener("input", function () { upd("btc"); });
    inF.addEventListener("input", function () { upd("fiat"); });
    cur.addEventListener("change", function () { upd(last); });
    function load() {
      getJSON(API + "/simple/price?ids=bitcoin&vs_currencies=czk,eur,usd").then(function (d) {
        var b = d.bitcoin; if (!b || !(b.czk > 0) || !(b.eur > 0) || !(b.usd > 0)) return;
        p = { czk: b.czk, eur: b.eur, usd: b.usd };
        st.textContent = t.live + " " + clock(lang) + "."; upd(last);
      }).catch(function () { /* keep the snapshot price */ });
    }
    upd("sat"); load(); setInterval(load, 120000);
  }

  function profit(root) {
    var lang = root.dataset.lang, t = TX2[lang];
    var q = function (k) { return $(root, '[data-pf="' + k + '"]'); }, g = function (k) { return num(q(k)); }, out = q("out");
    function calc() {
      var buy = g("buy"), sell = g("sell"), amt = g("amt"), fb = g("fb") / 100, fs = g("fs") / 100;
      out.textContent = "";
      if (!buy || !amt || fb >= 1 || fs >= 1) { out.appendChild(mkNote(t.need)); return; }
      var coins = amt * (1 - fb) / buy;
      out.appendChild(mkRow(t.coins, fmt(lang, coins, null, 8)));
      out.appendChild(mkRow(t.feeB, fmt(lang, amt * fb, "czk", 2)));
      if (sell) {
        var gross = coins * sell, net = gross * (1 - fs), pl = net - amt, cls = pl >= 0 ? "up" : "down";
        out.appendChild(mkRow(t.gross, fmt(lang, gross, "czk", 2)));
        out.appendChild(mkRow(t.feeS, fmt(lang, gross * fs, "czk", 2)));
        out.appendChild(mkRow(t.net, fmt(lang, net, "czk", 2)));
        out.appendChild(mkRow(t.pl, signed(lang, pl, "czk", 2), "total " + cls));
        out.appendChild(mkRow(t.roi, signed(lang, pl / amt * 100, null, 2) + " %", cls));
      }
      out.appendChild(mkRow(t.be, fmt(lang, buy / ((1 - fb) * (1 - fs)), "czk", 2)));
    }
    root.querySelectorAll("input[data-pf]").forEach(function (el) { el.addEventListener("input", calc); });
    q("use").addEventListener("click", function () {
      var el = q("sell"), set = function (x) { if (x > 0) { el.value = plain(x, 2); calc(); } };
      set(+root.dataset.btc);
      getJSON(API + "/simple/price?ids=bitcoin&vs_currencies=czk").then(function (d) { if (d.bitcoin) set(d.bitcoin.czk); }).catch(function () { /* snapshot price stays */ });
    });
    calc();
  }

  function dca(root) {
    var lang = root.dataset.lang, t = TX2[lang], DAY = 864e5, cache = {};
    var q = function (k) { return $(root, '[data-dc="' + k + '"]'); };
    var amt = q("amt"), freq = q("freq"), start = q("start"), coin = q("coin"), out = q("out"), box = q("chart"), retry = q("retry");
    var now = new Date(), t0 = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    var lo = t0 - 364 * DAY, hi = t0 - DAY;
    function iso(ms) { return new Date(ms).toISOString().slice(0, 10); }
    start.min = iso(lo); start.max = iso(hi); if (!start.value) start.value = iso(lo);
    function msg(s) { out.textContent = ""; out.appendChild(mkNote(s)); box.textContent = ""; }
    function dates(s, end) { /* purchase days: every 7 days, or the same day of each month (clamped to the month's length) */
      var a = [], d = new Date(s), y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate(), i = 0, x;
      for (; i < 400; i++) {
        x = freq.value === "w" ? s + i * 7 * DAY : Date.UTC(y, m + i, Math.min(day, new Date(Date.UTC(y, m + i + 1, 0)).getUTCDate()));
        if (x > end) break;
        a.push(x);
      }
      return a;
    }
    function draw(ser) {
      box.textContent = "";
      if (ser.length < 2) return;
      var W = Math.max(280, Math.round(box.clientWidth || 800)), H = Math.max(160, Math.round(W * 7 / 16)), P = 8, L = 58, B = 26;
      var x0 = ser[0][0], x1 = ser[ser.length - 1][0], top = 0, i, v;
      for (i = 0; i < ser.length; i++) top = Math.max(top, ser[i][1], ser[i][2]);
      top = top * 1.08 || 1;
      var X = function (x) { return L + (x - x0) / (x1 - x0) * (W - L - P); }, Y = function (y) { return P + (top - y) / top * (H - P - B); };
      var path = function (k, step) {
        var s = "", j;
        for (j = 0; j < ser.length; j++) {
          if (j && step) s += "L" + X(ser[j][0]).toFixed(1) + " " + Y(ser[j - 1][k]).toFixed(1);
          s += (j ? "L" : "M") + X(ser[j][0]).toFixed(1) + " " + Y(ser[j][k]).toFixed(1);
        }
        return s;
      };
      var g = "";
      for (i = 0; i <= 3; i++) {
        v = top * i / 3;
        g += '<line x1="' + L + '" x2="' + (W - P) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="var(--line)"/>' +
          '<text x="' + (L - 6) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="var(--ink-3)">' + (top >= 20000 ? fmt(lang, Math.round(v / 1000), null, 0) + "k" : fmt(lang, v, null, 0)) + "</text>";
      }
      var nx = W < 500 ? 2 : 4;
      for (i = 0; i <= nx; i++) {
        v = x0 + (x1 - x0) * i / nx;
        g += '<text x="' + X(v).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + (i === 0 ? "start" : i === nx ? "end" : "middle") +
          '" font-size="12" fill="var(--ink-3)">' + new Date(v).toLocaleDateString(LOC[lang], { day: "numeric", month: "numeric", timeZone: "UTC" }) + "</text>";
      }
      box.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" aria-hidden="true">' + g +
        '<path d="' + path(1, true) + '" fill="none" stroke="var(--ink-3)" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>' +
        '<path d="' + path(2, false) + '" fill="none" stroke="var(--blue-ink)" stroke-width="2.2" vector-effect="non-scaling-stroke"/></svg>';
    }
    function render(pts) {
      var A = num(amt), s = Date.parse(start.value + "T00:00:00Z"), moved = false;
      retry.hidden = true;
      if (!A) return msg(t.amt);
      if (isNaN(s)) s = lo;
      if (s < lo) { s = lo; moved = true; }
      if (s > t0) { s = hi; moved = true; }
      var ds = dates(s, pts[pts.length - 1][0]), k = 0, coins = 0, inv = 0, ser = [], i, sym = coin.options[coin.selectedIndex].getAttribute("data-sym");
      for (i = 0; i < pts.length; i++) {
        if (!(pts[i][1] > 0)) continue;
        while (k < ds.length && ds[k] <= pts[i][0]) { coins += A / pts[i][1]; inv += A; k++; }
        if (k) ser.push([pts[i][0], inv, coins * pts[i][1]]);
      }
      if (!k) return msg(t.none);
      var val = ser[ser.length - 1][2], pl = val - inv, cls = pl >= 0 ? "up" : "down";
      out.textContent = "";
      out.appendChild(mkRow(t.n, fmt(lang, k, null, 0)));
      out.appendChild(mkRow(t.inv, fmt(lang, inv, "czk", 0)));
      out.appendChild(mkRow(t.got, fmt(lang, coins, null, 8) + " " + sym));
      out.appendChild(mkRow(t.avg, fmt(lang, inv / coins, "czk", inv / coins >= 100 ? 0 : 2)));
      out.appendChild(mkRow(t.val, fmt(lang, val, "czk", 0)));
      out.appendChild(mkRow(t.dpl, signed(lang, pl, "czk", 0) + " (" + signed(lang, pl / inv * 100, null, 2) + " %)", "total " + cls));
      if (moved) out.appendChild(mkNote(t.clamp));
      draw(ser);
    }
    function load() {
      var c = coin.value;
      if (cache[c]) return render(cache[c]);
      retry.hidden = true; msg(t.loading);
      getJSON(API + "/coins/" + c + "/market_chart?vs_currency=czk&days=365&interval=daily").then(function (d) {
        if (!d.prices || d.prices.length < 2) throw new Error("empty");
        cache[c] = d.prices;
        if (coin.value === c) render(d.prices);
      }).catch(function () { if (coin.value === c) { msg(t.dfail); retry.hidden = false; } });
    }
    amt.addEventListener("input", load);
    freq.addEventListener("change", load);
    start.addEventListener("change", load);
    coin.addEventListener("change", load);
    retry.addEventListener("click", load);
    load();
  }

  function halving(root) {
    /* Estimate only: 4th halving = block 840,000 (20 Apr 2024, 00:09 UTC); next = block 1,050,000; 10 minutes per block. No API call. */
    var lang = root.dataset.lang, LAST = Date.UTC(2024, 3, 20, 0, 9), PER = 210000, BLK = 6e5, ETA = LAST + PER * BLK;
    var q = function (k) { return $(root, '[data-hv="' + k + '"]'); };
    q("date").textContent = new Date(ETA).toLocaleDateString(LOC[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    function tick() {
      var now = Date.now(), done = Math.min(PER, Math.max(0, Math.floor((now - LAST) / BLK))), ms = Math.max(0, ETA - now);
      q("d").textContent = fmt(lang, Math.floor(ms / 864e5), null, 0);
      q("h").textContent = Math.floor(ms % 864e5 / 36e5);
      q("m").textContent = Math.floor(ms % 36e5 / 6e4);
      q("cur").textContent = "≈ " + fmt(lang, 840000 + done, null, 0);
      q("left").textContent = "≈ " + fmt(lang, PER - done, null, 0);
      q("pct").textContent = new Intl.NumberFormat(LOC[lang], { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(done * 100 / PER);
      q("bar").value = done;
      if (!ms) q("past").hidden = false;
    }
    tick(); setInterval(tick, 30000);
  }

  /* ---------- currency converter on Czech National Bank rates (rates are embedded in the page at build time) ---------- */
  function fx(root) {
    var rates;
    try { rates = JSON.parse(root.dataset.rates); } catch (err) { return; }
    rates.CZK = 1;
    var q = function (k) { return root.querySelector('[data-fx="' + k + '"]'); };
    var amt = q("amt"), from = q("from"), to = q("to"), out = q("out"), line = q("rate");
    var lang = document.documentElement.lang || "en", names = null;
    try { names = new Intl.DisplayNames([lang], { type: "currency" }); } catch (err) { names = null; }
    function label(code) {
      var n = "";
      if (code === "CZK" && !names) n = root.dataset.crown;
      else if (names) { try { n = names.of(code); } catch (err) { n = ""; } }
      return n && n !== code ? code + " — " + n : code;
    }
    [from, to].forEach(function (sel) { Array.prototype.forEach.call(sel.options, function (o) { o.textContent = label(o.value); }); });
    Array.prototype.forEach.call(document.querySelectorAll("[data-cur-name]"), function (el) {
      if (el.textContent || !names) return;
      try { el.textContent = names.of(el.getAttribute("data-cur-name")); } catch (err) { /* keep the code only */ }
    });
    function nf(v, d) { return v.toLocaleString(lang, { minimumFractionDigits: d, maximumFractionDigits: d }); }
    function calc() {
      var a = parseFloat(String(amt.value).replace(",", "."));
      var r = rates[from.value] / rates[to.value];
      line.textContent = "1 " + from.value + " = " + nf(r, r < 0.1 ? 5 : 3) + " " + to.value;
      out.textContent = a >= 0 ? nf(a, a % 1 ? 2 : 0) + " " + from.value + " = " + nf(a * r, 2) + " " + to.value : "—";
    }
    amt.addEventListener("input", calc); from.addEventListener("change", calc); to.addEventListener("change", calc);
    q("swap").addEventListener("click", function () { var v = from.value; from.value = to.value; to.value = v; calc(); });
    calc();
  }

  var H = { price: price, markets: markets, register: register, taxcalc: taxcalc, convert: convert, sats: sats, profit: profit, dca: dca, halving: halving, fx: fx };
  document.querySelectorAll(".tool[data-tool]").forEach(function (el) { var f = H[el.dataset.tool]; if (f) f(el); });
})();
