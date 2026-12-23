/* A: counter texture (canvas), thermal print (feed with jerks), tear off by pulling. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var slip = $("#slip"), rig = $(".a-rig"), tot = $("#tot"), big = $(".sl-big"), more = $('[data-s="more"]'), resBox = $('[data-s="res"]'), vals = {}, shownMore = false, shownRes = false, exOn = false, bcr = $("#bcr"), meter = $(".meter"), nfold = $('[data-s="nfold"]'), sum = $("#sum"), busyT = 0;
  $$("[data-v]").forEach(function (e) { vals[e.dataset.v] = e; });
  var bw = +$("svg", meter).viewBox.baseVal.width, dark = matchMedia("(prefers-color-scheme: dark)");

  /* the counter: red lacquer with grain, a lamp, scratches, a vignette */
  function counter() {
    var c = $("#ctr"), dpr = Math.min(window.devicePixelRatio || 1, 1.5), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (!w || !h) return; c.width = w; c.height = h; var x = c.getContext("2d", { willReadFrequently: true }), d = dark.matches, i;
    x.fillStyle = d ? "#2b0e0c" : "#9d211a"; x.fillRect(0, 0, w, h);
    var im = x.getImageData(0, 0, w, h), p = im.data, rs = [];
    for (i = 0; i < h; i++) rs.push((Math.random() - .5) * 9);
    for (i = 0; i < p.length; i += 4) { var py = (i / 4 / w) | 0, n = (Math.random() - .5) * 14 + rs[py] * .6; p[i] += n; p[i + 1] += n * .7; p[i + 2] += n * .6; }
    x.putImageData(im, 0, 0);
    var g = x.createRadialGradient(w * .3, h * .06, 0, w * .3, h * .06, Math.max(w, h) * .95); g.addColorStop(0, d ? "rgba(255,170,150,.16)" : "rgba(255,214,196,.42)"); g.addColorStop(.5, "rgba(255,160,140,.07)"); g.addColorStop(1, "rgba(255,150,130,0)");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.save(); x.translate(w * .1, 0); x.rotate(.38); var st = x.createLinearGradient(0, 0, w * .35, 0); st.addColorStop(0, "rgba(255,255,255,0)"); st.addColorStop(.5, d ? "rgba(255,255,255,.035)" : "rgba(255,255,255,.1)"); st.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = st; x.fillRect(0, -h * .3, w * .35, h * 2); x.restore();
    x.lineWidth = dpr * .7; for (i = 0; i < 26; i++) { var sx = Math.random() * w, sy = Math.random() * h, a = Math.random() * 3.14, l = 20 + Math.random() * 90; x.strokeStyle = "rgba(255,255,255," + (.05 + Math.random() * .07) + ")"; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); x.stroke(); }
    var v = x.createRadialGradient(w / 2, h * .42, Math.min(w, h) * .25, w / 2, h * .5, Math.max(w, h) * .8); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, d ? "rgba(0,0,0,.65)" : "rgba(40,0,0,.5)"); x.fillStyle = v; x.fillRect(0, 0, w, h);
  }
  function sizeFeed() { var pr = $(".printer"); rig.style.setProperty("--ph", pr.getBoundingClientRect().height + "px"); }
  var rt = 0; counter(); sizeFeed(); addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { counter(); sizeFeed(); }, 200); });

  function put(k, s) { var e = vals[k]; if (e && e.textContent !== s) { e.textContent = s; if (!CC.reduce) { e.classList.remove("pr"); void e.offsetWidth; e.classList.add("pr"); } } }
  function fit() { big.style.fontSize = ""; var s = parseFloat(getComputedStyle(big).fontSize), n = 0, box = big.clientWidth; if (!box) return; while (tot.offsetWidth > box && n++ < 50) { s -= 3; big.style.fontSize = s + "px"; } }
  function note(n, on) { var e = $('[data-n="' + n + '"]'); if (e) e.hidden = !on; }
  function busy(ms) { rig.classList.add("busy"); clearTimeout(busyT); busyT = setTimeout(function () { rig.classList.remove("busy"); }, ms); }
  function feed() { if (CC.reduce) return; slip.classList.remove("feeding"); void slip.offsetWidth; slip.classList.add("feeding"); busy(1800); }
  var S = CC.model(function (S) {
    var r = S.res, m = CC.fmt;
    CC.K.forEach(function (k) { var w = $("#w-" + k), f = S.inp[k].closest(".f"); w.textContent = S.msgs[k]; w.hidden = !S.msgs[k]; S.inp[k].setAttribute("aria-invalid", S.msgs[k] ? "true" : "false"); f.classList.toggle("err", !!S.msgs[k]); });
    $('[data-s="fix"]').hidden = !S.bad; $('[data-s="empty"]').hidden = S.bad || !r.empty;
    put("taxbig", m(r.tax)); put("tax", m(r.tax)); $("#sumv").textContent = m(r.tax); fit();
    var need = S.val.b > 0 || S.val.c > 0 || S.val.d > 0 || S.err.b || S.err.c || S.err.d;
    if (need && !shownMore) { shownMore = true; if (!CC.reduce) { more.classList.add("print"); busy(900); } }
    more.hidden = !shownMore;
    resBox.hidden = r.empty && !S.bad;
    if (!resBox.hidden && !shownRes) { shownRes = true; busy(1200); $$(".rl", resBox).forEach(function (d, i) { if (!CC.reduce) { d.style.animationDelay = i * 110 + "ms"; d.classList.add("print-row"); } }); }
    ["exT", "exV", "taxable", "base"].forEach(function (k) { put(k, m(r[k])); }); put("used", m(r.nonEmt) + " из 100 000");
    bcr.setAttribute("width", Math.min(r.nonEmt / 100000, 1) * bw); meter.classList.toggle("over", r.valueOver);
    note("over", r.over); note("cost", r.costOver && !S.bad); note("hi", r.hi); note("zero", !r.empty && r.tax === 0); note("limit", r.valueOver); note("ex", exOn && !r.empty);
    nfold.hidden = !$$(".note", nfold).some(function (n) { return !n.hidden; });
    $(".torn-msg").hidden = true;
  });
  CC.K.forEach(function (k) { S.bind(k, $("#i-" + k)); $("#i-" + k).addEventListener("input", function () { exOn = false; busy(500); }); });
  CC.helps(slip);
  $$(".a-keys button").forEach(function (b) { b.addEventListener("click", function () {
    if (b.dataset.act === "ex") { exOn = true; S.fill(S.EXAMPLE); exOn = true; S.fill(S.EXAMPLE); }
    else { exOn = false; shownMore = false; shownRes = false; S.fill([]); $("#i-a").focus(); }
  }); });
  $("#feed").addEventListener("click", feed);

  /* tear off: pull the corner sideways against the serrated cutter; the slip falls with torn fibres, new paper feeds */
  var pull = $("#pull"), drag = false, px0 = 0, py0 = 0, ang = 0, moved = 0;

  /* the tray of torn slips: a compact, readable copy of each torn calculation stays for comparison */
  var tnList = $(".tn-list"), tnEmpty = $(".tn-empty"), tnClr = $(".tn-clr");
  function snapshot() {
    var r = S.res, v = S.val, m = CC.fmt, rows = [["до" + "\u00a0" + "3" + "\u00a0" + "лет", v.b], ["больше" + "\u00a0" + "3" + "\u00a0" + "лет", v.a], ["стейблкоины", v.c], ["цена покупки", v.d]].filter(function (x) { return x[1] > 0; });
    return { rows: rows.map(function (x) { return [x[0], m(x[1])]; }), lines: [["Освобождено, срок", m(r.exT)], ["Освобождено, лимит", m(r.exV)], ["Облагается", m(r.taxable)], ["База", m(r.base)]], tax: m(r.tax) };
  }
  function addTorn(s) {
    var d = document.createElement("div"), esc = function (t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;"); };
    d.className = "tn-slip" + (CC.reduce ? "" : " pr"); d.style.setProperty("--r", ((Math.random() - .5) * 4).toFixed(1) + "deg");
    d.innerHTML = '<p class="tn-h">Расчёт, не документ</p>' + s.rows.map(function (x) { return '<p class="tn-r"><span>' + esc(x[0]) + "</span><b>" + esc(x[1]) + "</b></p>"; }).join("") + '<p class="tn-t"><span>Налог</span><b>' + esc(s.tax) + "</b></p>" + s.lines.map(function (x) { return '<p class="tn-r tn-l"><span>' + esc(x[0]) + "</span><b>" + esc(x[1]) + "</b></p>"; }).join("");
    tnList.insertBefore(d, tnList.firstChild); while (tnList.children.length > 6) tnList.removeChild(tnList.lastChild);
    tnEmpty.hidden = true; tnClr.hidden = false;
  }
  tnClr.addEventListener("click", function () { tnList.textContent = ""; tnEmpty.hidden = false; tnClr.hidden = true; });
  function zig(w) { var pts = ["0 0"], x = 0, i = 0; while (x < w) { x += 4 + Math.random() * 7; pts.push(Math.min(x, w).toFixed(1) + " " + (i++ % 2 ? Math.random() * 3 : 3 + Math.random() * 5).toFixed(1)); } pts.push(w + " 0"); return pts; }
  function fibres(w) { var s = '<svg class="fib" viewBox="0 0 ' + w + ' 14" aria-hidden="true">', i; for (i = 0; i < 70; i++) { var x = Math.random() * w, l = 3 + Math.random() * 7, a = (Math.random() - .5) * 1.4; s += '<path d="M' + x.toFixed(1) + " 7q" + (Math.cos(a) * l * .5).toFixed(1) + " " + (-Math.sin(a + 1.5) * l).toFixed(1) + " " + (Math.cos(a) * l).toFixed(1) + " " + (-l * .8).toFixed(1) + '" stroke="#f1f2f0" stroke-opacity=".85" stroke-width=".7" fill="none"/>'; } return s + "</svg>"; }
  function tear(dir) {
    var snap = snapshot();
    var rc = slip.getBoundingClientRect(), cl = slip.cloneNode(true), box = document.createElement("div"), w = rc.width;
    $$("input", cl).forEach(function (i) { var sp = document.createElement("span"); sp.textContent = i.value || "0"; sp.style.cssText = "display:block;flex:1;text-align:right;font:800 30px/1.2 'Inter Tight',sans-serif"; i.replaceWith(sp); });
    $$(".pull,.help", cl).forEach(function (n) { n.remove(); }); $$("[id]", cl).forEach(function (n) { n.removeAttribute("id"); });
    cl.style.transform = ""; cl.style.animation = "none"; cl.style.filter = "none"; cl.style.clipPath = "polygon(" + zig(w).join(",") + ",100% 100%,0 100%)"; cl.style.paddingTop = "40px";
    box.className = "fall"; box.style.left = (rc.left + scrollX) + "px"; box.style.top = (rc.top + scrollY) + "px"; box.style.width = w + "px"; box.appendChild(cl); box.insertAdjacentHTML("beforeend", fibres(w)); document.body.appendChild(box);
    var lines = [document.title].concat($$(".rl", resBox).map(function (d) { return $(".rn", d).textContent + ": " + $("b", d).textContent; }), [location.href.split("#")[0]]).join("\n");
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(lines).catch(function () {});
    var from = "rotate(" + ang + "deg)"; slip.style.transition = "none"; slip.style.transform = "";
    var an = box.animate(CC.reduce ? [{ opacity: 1 }, { opacity: 0 }] : [{ transform: from, opacity: 1, offset: 0 }, { transform: "rotate(" + dir * 7 + "deg) translate(" + dir * 14 + "px,26px)", opacity: 1, offset: .3 }, { transform: "rotate(" + dir * 16 + "deg) translate(" + dir * 40 + "px," + Math.min(innerHeight * .5, 360) + "px)", opacity: 0, offset: 1 }], { duration: CC.reduce ? 200 : 1000, easing: "cubic-bezier(.35,0,.8,.6)", fill: "forwards" });
    an.onfinish = function () { box.remove(); addTorn(snap); };
    $(".torn-msg").hidden = false; slip.style.transition = ""; ang = 0; feed();
  }
  function setRot(a, lift) { ang = a; slip.style.transition = "none"; slip.style.transform = "rotate(" + a.toFixed(2) + "deg) translateY(" + (-lift).toFixed(1) + "px)"; }
  pull.addEventListener("pointerdown", function (ev) { drag = true; moved = 0; px0 = ev.clientX; py0 = ev.clientY; try { pull.setPointerCapture(ev.pointerId); } catch (x) { /* ignore */ } });
  pull.addEventListener("pointermove", function (ev) { if (!drag) return; var dx = ev.clientX - px0, dy = ev.clientY - py0; moved = Math.hypot(dx, dy); var a = Math.max(-16, Math.min(16, dx / 7)); setRot(a, Math.min(14, Math.abs(a) * .8)); });
  pull.addEventListener("pointerup", function () {
    if (!drag) return; drag = false;
    if (Math.abs(ang) > 9 && moved > 40) tear(ang < 0 ? -1 : 1);
    else if (moved <= 8) tear(1);
    else { slip.style.transition = "transform .5s cubic-bezier(.3,1.6,.5,1)"; slip.style.transform = ""; ang = 0; }
  });
  pull.addEventListener("pointercancel", function () { drag = false; slip.style.transition = ""; slip.style.transform = ""; ang = 0; });
  pull.addEventListener("keydown", function (ev) { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); tear(1); } });

  if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { sum.hidden = en[0].isIntersecting || en[0].boundingClientRect.top > 0 || S.res.empty; }).observe($(".sl-total"));
  S.start(); feed();
})();
