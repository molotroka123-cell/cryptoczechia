/* Preview calculators: shared core. The tax formula and the number reading are copied unchanged from assets/tools.js (taxcalc),
   so every direction gives exactly the figures of the live calculator. Russian only (preview). */
(function () {
  "use strict";
  document.documentElement.classList.add("js");
  var ds = ",", gs = " ", MSG = {
    bad: "Введите только цифры, например 150 000.",
    amb: "Это число нельзя прочитать однозначно. Напишите его как 150000,75 (цифры, перед геллерами запятая).",
    neg: "Сумма не может быть отрицательной.", emt: "Не может быть больше суммы выше.",
    fix: "Исправьте поле, отмеченное красным, и появится оценка."
  };
  function parse(s) {
    var raw = String(s == null ? "" : s), m = raw.replace(/[\s   ]/g, ""), R = { bad: false, amb: false, n: 0, s: "" };
    if (m === "") return R;
    if (/[^\d.,]/.test(m)) { R.bad = true; return R; }
    var dots = (m.match(/\./g) || []).length, coms = (m.match(/,/g) || []).length, ip = m, dp = null, sep, parts;
    function groups(str, ch) { var a = str.split(ch), i; if (!/^\d{1,3}$/.test(a[0])) return null; for (i = 1; i < a.length; i++) if (!/^\d{3}$/.test(a[i])) return null; return a.join(""); }
    if (dots && coms) {
      sep = m.lastIndexOf(".") > m.lastIndexOf(",") ? "." : ",";
      if ((sep === "." ? dots : coms) !== 1) { R.amb = true; return R; }
      parts = m.split(sep); ip = groups(parts[0], sep === "." ? "," : "."); dp = parts[1];
      if (ip === null) { R.amb = true; return R; }
    } else if (dots + coms > 1) {
      ip = groups(m, dots ? "." : ","); if (ip === null) { R.amb = true; return R; }
    } else if (dots + coms === 1) {
      sep = dots ? "." : ","; parts = m.split(sep);
      if (parts[1].length === 3 && /^\d{1,3}$/.test(parts[0]) && parts[0] !== "0") {
        if (sep === ds) { R.amb = true; return R; }
        ip = parts[0] + parts[1];
      } else { ip = parts[0]; dp = parts[1]; }
    }
    if (!/^\d*$/.test(ip) || (dp !== null && !/^\d{0,2}$/.test(dp)) || (ip === "" && !dp)) { R.amb = true; return R; }
    ip = ip.replace(/^0+(?=\d)/, "") || "0";
    if (ip.length > 12) { R.amb = true; return R; }
    R.n = parseFloat(ip + (dp ? "." + dp : ""));
    R.s = ip.replace(/\B(?=(\d{3})+$)/g, gs) + (dp ? ds + dp : "");
    R.e = ip + (dp === null ? "" : ds + dp);
    return R;
  }
  /* the formula of tools.js taxcalc(), line for line */
  function calc(A, Bv, C, D) {
    C = Math.min(C, Bv);
    var exT = Math.min(A, 40e6), overT = A - exT;
    var nonEmt = Bv - C, exV = nonEmt <= 100000 ? nonEmt : 0;
    var taxable = Bv - exV;
    var costShare = Bv > 0 ? D * taxable / Bv : 0;
    if (costShare > taxable) costShare = taxable;
    var base = Math.floor((Math.max(0, taxable - costShare) + overT) / 100 + 1e-9) * 100, tax = Math.ceil(base * 0.15 - 1e-9);
    return { A: A, B: Bv, C: C, D: D, exT: exT, overT: overT, nonEmt: nonEmt, exV: exV, taxable: taxable + overT, costShare: costShare, base: base, tax: tax,
      empty: A + Bv <= 0, over: overT > 0, costOver: D > Bv, valueOver: nonEmt > 100000, hi: base > 0 };
  }
  function fmt(v) { return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(v); }
  var K = ["a", "b", "c", "d"];
  /* one model per page: four fields, same validation as the live calculator */
  function model(onChange) {
    var inp = {}, val = { a: 0, b: 0, c: 0, d: 0 }, err = { a: "", b: "", c: "", d: "" }, S = { inp: inp, val: val, err: err, res: calc(0, 0, 0, 0), bad: false, msgs: {} };
    function refresh() {
      S.bad = false; S.msgs = {};
      K.forEach(function (k) {
        var m = err[k] || (k === "c" && !err.b && val.c > val.b ? MSG.emt : "");
        S.msgs[k] = m; if (m) S.bad = true;
      });
      S.res = S.bad ? calc(0, 0, 0, 0) : calc(val.a, val.b, val.c, val.d);
      try { sessionStorage.setItem("cc-calc3", JSON.stringify(K.map(function (k) { return inp[k] && inp[k].value === "" ? null : val[k]; }))); } catch (x) { /* ignore */ }
      onChange(S);
    }
    S.set = function (k, s) { var p = parse(s); inp[k].value = p.s; val[k] = p.n; err[k] = ""; };
    S.fill = function (arr) { K.forEach(function (k, i) { var v = arr[i]; S.set(k, v == null ? "" : typeof v === "number" ? String(v).replace(".", ds) : String(v)); }); refresh(); };
    S.bind = function (k, el) {
      inp[k] = el;
      el.addEventListener("input", function () {
        var p = parse(el.value);
        if (p.bad || p.amb) { err[k] = p.bad && /[-−–]\s*\d|^\s*[-−–]/.test(el.value) ? MSG.neg : p.bad ? MSG.bad : MSG.amb; val[k] = 0; refresh(); return; }
        err[k] = ""; val[k] = p.n; refresh();
      });
      el.addEventListener("focus", function () { var p = parse(el.value); if (!p.bad && !p.amb && el.value !== "") el.value = p.e; });
      el.addEventListener("blur", function () { var p = parse(el.value); if (!p.bad && !p.amb) el.value = p.s; });
    };
    S.start = function () {
      var saved = null; try { saved = JSON.parse(sessionStorage.getItem("cc-calc3")); } catch (x) { /* ignore */ }
      S.fill(Array.isArray(saved) && saved.length === 4 ? saved : []);
    };
    S.EXAMPLE = [0, 150000, 0, 120000];
    return S;
  }
  /* every ? button opens the paragraph named in aria-controls */
  function helps(root) {
    root.addEventListener("click", function (ev) {
      var b = ev.target.closest(".q"); if (!b) return;
      var p = document.getElementById(b.getAttribute("aria-controls")); p.hidden = !p.hidden; b.setAttribute("aria-expanded", String(!p.hidden));
    });
  }
  function copy(btn, lines) {
    var tx = lines().join("\n"), o = btn.textContent, done = function () { btn.textContent = "Скопировано"; setTimeout(function () { btn.textContent = o; }, 1600); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(tx).then(done, function () {});
  }
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.CC = { parse: parse, calc: calc, fmt: fmt, model: model, helps: helps, copy: copy, MSG: MSG, reduce: reduce, K: K };
})();
