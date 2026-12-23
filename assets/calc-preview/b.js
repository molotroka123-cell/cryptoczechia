/* B: money on a table (canvas 2D). Notes and coins are drawn here; the free part is dragged with the finger, thrown with inertia and snapped;
   the state's tray then pulls its 15 percent from the rest and the big number runs along. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var cv = $("#tbl"), cx = cv.getContext("2d"), stage = cv.parentNode, root = document.body, vals = {}, meter = $(".meter"), big = $(".b-big"), tot = $("#tot"), sum = $("#sum"), nfold = $('[data-s="nfold"]'), hint = $("#hint"), exOn = false;
  $$("[data-v]").forEach(function (e) { vals[e.dataset.v] = e; });
  var W = 0, H = 0, dpr = 1, tableImg = null, noteImg = null, sc = 1000, running = false, last = 0, dark = matchMedia("(prefers-color-scheme: dark)");
  var G = { free: { n: 0, amt: 0 }, cost: { n: 0, amt: 0 }, tax: { n: 0, amt: 0 }, rest: { n: 0, amt: 0 } };
  var st = { pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, goal: "heap", drag: null, t: 0, tt: 0, shown: 0, target: 0, from: 0, nt: 1, touched: false, auto: 0, firstDone: false };
  function R(a, b) { return a + Math.random() * (b - a); }
  function sg(y) { return .56 + .5 * (y / H); }
  function mk(w, h) { var c = document.createElement("canvas"); c.width = Math.round(w); c.height = Math.round(h); return c; }

  /* ---- textures, built once ---- */
  function makeNote() {
    var c = mk(300, 135), x = c.getContext("2d");
    x.fillStyle = "#6a3fb8"; x.fillRect(0, 0, 300, 135);
    x.save(); x.beginPath(); x.rect(9, 9, 282, 117); x.clip();
    for (var i = 0; i < 26; i++) { x.beginPath(); for (var k = 0; k <= 300; k += 6) { var y = 4 + i * 5.2 + Math.sin(k / 17 + i * .5) * 3.2; k ? x.lineTo(k, y) : x.moveTo(k, y); } x.strokeStyle = i % 2 ? "rgba(233,220,255,.22)" : "rgba(40,18,90,.28)"; x.lineWidth = 1.1; x.stroke(); }
    x.restore();
    x.lineWidth = 3; x.strokeStyle = "#ece2ff"; x.strokeRect(8.5, 8.5, 283, 118); x.lineWidth = 1; x.strokeStyle = "rgba(236,226,255,.6)"; x.strokeRect(14.5, 14.5, 271, 106);
    x.save(); x.translate(76, 68); for (i = 0; i < 40; i++) { x.rotate(Math.PI / 20); x.beginPath(); x.moveTo(12, 0); x.lineTo(44, 0); x.strokeStyle = "rgba(240,230,255,.55)"; x.lineWidth = 1.2; x.stroke(); }
    [44, 34, 22].forEach(function (r) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); }); x.beginPath(); x.arc(0, 0, 14, 0, 7); x.fillStyle = "#3a1d78"; x.fill(); x.restore();
    x.fillStyle = "#f1e8ff"; x.beginPath(); x.moveTo(62, 76); x.lineTo(62, 58); x.lineTo(69, 66); x.lineTo(76, 54); x.lineTo(83, 66); x.lineTo(90, 58); x.lineTo(90, 76); x.closePath(); x.fill();
    x.font = "900 62px Plakat,Inter Tight,sans-serif"; x.textAlign = "right"; x.fillStyle = "rgba(30,10,70,.5)"; x.fillText("1000", 281, 90); x.fillStyle = "#f6efff"; x.fillText("1000", 279, 88);
    x.font = "800 15px Inter Tight,sans-serif"; x.fillStyle = "#f1e8ff"; x.fillText("КРОН", 279, 112); x.textAlign = "left"; x.font = "900 17px Plakat,Inter Tight,sans-serif"; x.fillText("1000", 20, 36);
    var hg = x.createLinearGradient(150, 0, 168, 0); hg.addColorStop(0, "rgba(90,230,255,.65)"); hg.addColorStop(.5, "rgba(255,120,220,.7)"); hg.addColorStop(1, "rgba(150,255,170,.6)"); x.fillStyle = hg; x.fillRect(150, 18, 18, 99);
    x.strokeStyle = "rgba(255,255,255,.5)"; for (i = 0; i < 12; i++) { x.beginPath(); x.moveTo(150, 24 + i * 8); x.lineTo(168, 16 + i * 8); x.stroke(); }
    return c;
  }
  function makeTable() {
    var c = mk(W * dpr, H * dpr), x = c.getContext("2d"), y = 0, i;
    x.scale(dpr, dpr); x.fillStyle = "#2a1d18"; x.fillRect(0, 0, W, H);
    while (y < H) {
      var ph = 22 + (y / H) * 52, l = 15 + Math.random() * 6; x.fillStyle = "hsl(" + (18 + Math.random() * 8) + "," + (26 + Math.random() * 8) + "%," + l + "%)"; x.fillRect(0, y, W, ph);
      for (i = 0; i < ph / 3.2; i++) { var gy = y + Math.random() * ph; x.beginPath(); x.moveTo(0, gy); for (var k = 0; k <= W; k += 22) x.lineTo(k, gy + Math.sin(k / 70 + i) * 1.4 + (Math.random() - .5) * .8); x.strokeStyle = Math.random() < .6 ? "rgba(0,0,0,.2)" : "rgba(255,205,160,.07)"; x.lineWidth = .7 + Math.random() * .6; x.stroke(); }
      var kx = Math.random() * W; x.beginPath(); x.moveTo(kx, y + 1); x.lineTo(kx, y + ph); x.strokeStyle = "rgba(0,0,0,.45)"; x.lineWidth = 1; x.stroke();
      x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(0, y + ph - 1.5, W, 1.5); x.fillStyle = "rgba(255,214,170,.1)"; x.fillRect(0, y + ph, W, 1);
      y += ph;
    }
    var g = x.createRadialGradient(W * .5, H * .3, 0, W * .5, H * .3, W * 1.0); g.addColorStop(0, "rgba(255,214,170,.36)"); g.addColorStop(.55, "rgba(255,200,150,.08)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    var v = x.createRadialGradient(W / 2, H * .55, W * .3, W / 2, H * .55, W * .95); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.6)"); x.fillStyle = v; x.fillRect(0, 0, W, H);
    return c;
  }
  function setup() {
    W = Math.max(280, Math.round(stage.clientWidth)); H = Math.round(W * (W > 480 ? .9 : .98)); dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + "px"; hint.style.top = (H - 34) + "px";
    if (!noteImg) noteImg = makeNote(); tableImg = makeTable(); layout(); kick();
  }
  var HEAP, FZ, TR, CO;
  function layout() { HEAP = { x: W * .5, y: H * .64 }; FZ = { x: W * .2, y: H * .55 }; TR = { x: W * .79, y: H * .43 }; CO = { x: W * .5, y: H * .86 }; if (st.goal === "heap" && !st.drag) { st.pos.x = HEAP.x - 4; st.pos.y = HEAP.y - 8; } else if (st.goal === "free" && !st.drag) { st.pos.x = FZ.x; st.pos.y = FZ.y; } }
  function goalPos() { return st.goal === "free" ? FZ : { x: HEAP.x - 4, y: HEAP.y - 8 }; }

  /* ---- drawing helpers ---- */
  function shade(x, y, w, h, a) { cx.save(); cx.translate(x, y); cx.scale(1, h / w); var g = cx.createRadialGradient(0, 0, 0, 0, 0, w / 2); g.addColorStop(0, "rgba(0,0,0," + a + ")"); g.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, w / 2, 0, 7); cx.fill(); cx.restore(); }
  function thick(n, s) { return Math.min(40, 1.5 + n * .36) * s; }
  function stack(x, y, n, rot) {
    if (n <= 0) return; var s = sg(y), w = 112 * s, h = 50 * s, t = thick(n, s), i;
    shade(x + 5 * s, y + h * .5 + 3 * s, w * 1.3, h * .9, .6);
    cx.save(); cx.translate(x, y); cx.rotate(rot || 0);
    var top = -t - h / 2; cx.fillStyle = "#8d7ac4"; cx.fillRect(-w / 2, top + h, w, t + 1);
    for (i = 0; i < t; i += 1.7 * s) { cx.fillStyle = (i / (1.7 * s)) % 2 < 1 ? "rgba(255,255,255,.6)" : "rgba(50,25,100,.4)"; cx.fillRect(-w / 2, top + h + i, w, .9 * s); }
    cx.fillStyle = "rgba(0,0,0,.18)"; cx.fillRect(-w / 2, top + h, w, t * .18);
    cx.drawImage(noteImg, -w / 2, top, w, h);
    cx.strokeStyle = "rgba(255,255,255,.35)"; cx.lineWidth = 1; cx.strokeRect(-w / 2 + .5, top + .5, w - 1, h - 1);
    var nb = Math.min(3, Math.floor(n / 100)); for (i = 0; i < nb; i++) { var bx = -w * .12 + i * w * .26 - (nb - 1) * w * .13; cx.fillStyle = "#e9e5f0"; cx.fillRect(bx, top, 13 * s, h + t); cx.fillStyle = "rgba(60,40,100,.45)"; cx.fillRect(bx, top, 1, h + t); cx.fillRect(bx + 13 * s - 1, top, 1, h + t); cx.fillStyle = "rgba(40,20,80,.7)"; cx.fillRect(bx + 3 * s, top + h * .3, 7 * s, 1.5); cx.fillRect(bx + 3 * s, top + h * .55, 7 * s, 1.5); }
    cx.restore();
  }
  function loose(x, y, k, seed) {
    var s = sg(y), w = 112 * s, h = 50 * s;
    for (var i = 0; i < k; i++) { var a = (i - (k - 1) / 2) * .16 + Math.sin(seed + i) * .06, ox = (i - (k - 1) / 2) * 16 * s, oy = Math.abs(i - (k - 1) / 2) * 3 * s; shade(x + ox + 3, y + oy + h * .45, w * 1.1, h * .8, .45); cx.save(); cx.translate(x + ox, y + oy); cx.rotate(a); cx.drawImage(noteImg, -w / 2, -h / 2, w, h); cx.strokeStyle = "rgba(255,255,255,.3)"; cx.strokeRect(-w / 2 + .5, -h / 2 + .5, w - 1, h - 1); cx.fillStyle = "rgba(0,0,0,.14)"; cx.fillRect(-w / 2, h / 2 - 1.5, w, 1.5); cx.restore(); }
  }
  function coin(x, y, v, r) {
    var ry = r * .6, th = Math.max(2.4, r * .22), g;
    shade(x + 2, y + ry * .9, r * 2.6, ry * 2, .55);
    cx.fillStyle = "#6f757d"; cx.beginPath(); cx.ellipse(x, y + th, r, ry, 0, 0, 7); cx.fill(); cx.fillRect(x - r, y, r * 2, th);
    for (var i = 0; i < r * 2; i += 2) { cx.fillStyle = i % 4 ? "rgba(255,255,255,.28)" : "rgba(0,0,0,.25)"; cx.fillRect(x - r + i, y + 1, 1, th); }
    g = cx.createRadialGradient(x - r * .35, y - ry * .4, 1, x, y, r); g.addColorStop(0, "#f7f9fb"); g.addColorStop(.55, "#bcc2c9"); g.addColorStop(1, "#808790"); cx.fillStyle = g; cx.beginPath(); cx.ellipse(x, y, r, ry, 0, 0, 7); cx.fill();
    cx.strokeStyle = "rgba(255,255,255,.7)"; cx.lineWidth = 1; cx.beginPath(); cx.ellipse(x, y, r * .82, ry * .82, 0, 0, 7); cx.stroke();
    cx.font = "900 " + Math.round(r * .95) + "px Plakat,Inter Tight,sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "rgba(255,255,255,.8)"; cx.fillText(v, x + .8, y + .8); cx.fillStyle = "#555b63"; cx.fillText(v, x, y);
  }
  function coinsFor(x, y, rem) {
    var den = [50, 20, 10, 5, 2, 1], list = [], i; for (i = 0; i < den.length; i++) while (rem >= den[i] && list.length < 9) { list.push(den[i]); rem -= den[i]; }
    list.forEach(function (v, j) { var s = sg(y); coin(x + (j % 5) * 15 * s - 30 * s, y + Math.floor(j / 5) * 10 * s, v, (v >= 20 ? 8 : 7) * s); });
  }
  function tray() {
    var s = sg(TR.y), w = 140 * s, h = 96 * s, x = TR.x, y = TR.y, g;
    shade(x + 6, y + h * .55, w * 1.25, h * 1.1, .6);
    cx.fillStyle = "#2b2e33"; rr(x - w / 2, y - h / 2 + 8 * s, w, h, 10 * s); cx.fill();
    g = cx.createLinearGradient(0, y - h / 2, 0, y + h / 2); g.addColorStop(0, "#8e949c"); g.addColorStop(.5, "#5b6068"); g.addColorStop(1, "#40444a"); cx.fillStyle = g; rr(x - w / 2, y - h / 2, w, h, 10 * s); cx.fill();
    cx.strokeStyle = "rgba(255,255,255,.55)"; cx.lineWidth = 1.5; rr(x - w / 2 + .75, y - h / 2 + .75, w - 1.5, h - 1.5, 10 * s); cx.stroke();
    g = cx.createLinearGradient(0, y - h / 2 + 8 * s, 0, y + h / 2 - 6 * s); g.addColorStop(0, "#1c1e22"); g.addColorStop(1, "#33363c"); cx.fillStyle = g; rr(x - w / 2 + 9 * s, y - h / 2 + 9 * s, w - 18 * s, h - 18 * s, 6 * s); cx.fill();
    cx.fillStyle = "rgba(0,0,0,.45)"; cx.fillRect(x - w / 2 + 11 * s, y - h / 2 + 9 * s, w - 22 * s, 5 * s);
    cx.font = "800 15px Inter Tight,sans-serif"; cx.textAlign = "center"; cx.textBaseline = "alphabetic"; cx.fillStyle = "rgba(0,0,0,.7)"; cx.fillText("ГОСУДАРСТВО, 15 %", x, y - h / 2 - 7 + 1); cx.fillStyle = "#e6e9ee"; cx.fillText("ГОСУДАРСТВО, 15 %", x, y - h / 2 - 8);
  }
  function rr(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
  function zone() {
    var s = sg(FZ.y), w = 132 * s, h = 80 * s; cx.save(); cx.setLineDash([10, 7]); cx.lineWidth = 2.5; cx.strokeStyle = "rgba(240,232,255,.55)"; rr(FZ.x - w / 2, FZ.y - h / 2, w, h, 8); cx.stroke(); cx.restore();
    cx.font = "800 15px Inter Tight,sans-serif"; cx.textAlign = "center"; cx.fillStyle = "rgba(245,238,255,.9)"; cx.fillText("СВОБОДНО", FZ.x, FZ.y + h / 2 + 18);
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t * t * (3 - 2 * t); }
  function prog() { var d = HEAP.x - 4 - FZ.x; return Math.max(0, Math.min(1, (HEAP.x - 4 - st.pos.x) / d)); }
  function render() {
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.drawImage(tableImg, 0, 0, W, H);
    zone(); tray();
    var p = prog(), ep = ease(p), et = ease(st.t), items = [];
    var rest = { x: HEAP.x, y: HEAP.y }, tax = { x: lerp(HEAP.x + 6, TR.x, et), y: lerp(HEAP.y - 4, TR.y + 4, et) - Math.sin(Math.PI * et) * 36 }, cost = { x: lerp(HEAP.x - 6, CO.x, ep), y: lerp(HEAP.y + 5, CO.y, ep) }, free = st.pos;
    items.push({ y: rest.y, f: function () { if (G.rest.n < 8) loose(rest.x, rest.y, G.rest.n, 1); else stack(rest.x, rest.y, G.rest.n, .02); coinsFor(rest.x - 12, rest.y + 40 * sg(rest.y), G.rest.rem); } });
    items.push({ y: tax.y, f: function () { if (G.tax.n < 8) loose(tax.x, tax.y, G.tax.n, 2); else stack(tax.x, tax.y, G.tax.n, -.03); } });
    items.push({ y: cost.y, f: function () { if (G.cost.n < 8) loose(cost.x, cost.y, G.cost.n, 3); else stack(cost.x, cost.y, G.cost.n, .04); } });
    items.push({ y: free.y + (p < .5 ? 80 : 0) + (st.drag ? 200 : 0), f: function () { if (G.free.n < 8) loose(free.x, free.y, G.free.n, 4); else stack(free.x, free.y, G.free.n, -.015); } });
    items.sort(function (a, b) { return a.y - b.y; }); items.forEach(function (i) { i.f(); });
    cx.font = "700 14px Inter Tight,sans-serif"; cx.textAlign = "left"; cx.fillStyle = "rgba(245,238,255,.85)"; cx.fillText("Одна купюра = " + CC.fmt(sc) + " крон", 12, 24);
    cx.textAlign = "center"; cx.fillStyle = "#fff"; cx.font = "800 16px Inter Tight,sans-serif";
    if (G.tax.amt > 0 && st.t > .9) { cx.fillStyle = "rgba(0,0,0,.6)"; cx.fillText(CC.fmt(G.tax.amt), TR.x + 1, TR.y + 61); cx.fillStyle = "#fff"; cx.fillText(CC.fmt(G.tax.amt), TR.x, TR.y + 60); }
  }

  /* ---- motion: a spring with inertia for the free part, time-based pull of the tray, a running number ---- */
  function kick() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function setNum(v) { var s = CC.fmt(Math.round(v)); if (tot.textContent !== s) { tot.textContent = s; fit(); } }
  function fit() { big.style.fontSize = ""; var s = parseFloat(getComputedStyle(big).fontSize), n = 0, box = big.clientWidth; if (!box) return; while (tot.offsetWidth > box && n++ < 50) { s -= 3; big.style.fontSize = s + "px"; } }
  function frame(now) {
    var dt = Math.min(48, now - last) / 16.7; last = now; var moving = false;
    if (!st.drag) {
      var g = goalPos(), dx = g.x - st.pos.x, dy = g.y - st.pos.y;
      if (CC.reduce) { st.pos.x = g.x; st.pos.y = g.y; st.vel.x = st.vel.y = 0; }
      else { st.vel.x = (st.vel.x + dx * .13 * dt) * Math.pow(.8, dt); st.vel.y = (st.vel.y + dy * .13 * dt) * Math.pow(.8, dt); st.pos.x += st.vel.x * dt; st.pos.y += st.vel.y * dt; }
      if (Math.abs(dx) + Math.abs(dy) > .6 || Math.abs(st.vel.x) + Math.abs(st.vel.y) > .15) moving = true; else { st.pos.x = g.x; st.pos.y = g.y; }
    } else moving = true;
    var settled = !st.drag && !moving, pp = prog(); st.tt = pp > .88 && settled ? 1 : (pp < .6 ? 0 : st.tt);
    if (st.t !== st.tt) { var dir = Math.sign(st.tt - st.t); st.t += dir * dt * 16.7 / (CC.reduce ? 1 : 1100); if ((st.tt - st.t) * dir <= 0) st.t = st.tt; moving = true; }
    if (st.t >= .999) st.hasRun = true;
    var tx = st.tt === 1 ? G.tax.amt * ease(st.t) : (st.hasRun ? G.tax.amt : G.tax.amt * ease(st.t)); setNum(tx);
    render(); hint.style.opacity = st.touched || G.free.n === 0 || st.goal === "free" ? 0 : 1;
    if (moving) requestAnimationFrame(frame); else { running = false; if (st.t === 1) $("#srtax").textContent = "Налог: " + CC.fmt(G.tax.amt) + " крон"; }
  }
  /* ---- drag, throw, snap ---- */
  function pt(ev) { var r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) * (W / r.width), y: (ev.clientY - r.top) * (H / r.height) }; }
  function hit(p) { var s = sg(st.pos.y), w = 112 * s + 18, h = 50 * s + thick(G.free.n, s) + 22; return G.free.n > 0 && Math.abs(p.x - st.pos.x) < w / 2 && p.y > st.pos.y - h * .75 && p.y < st.pos.y + h * .45; }
  cv.addEventListener("pointerdown", function (ev) { var p = pt(ev); if (!hit(p)) return; st.drag = { dx: st.pos.x - p.x, dy: st.pos.y - p.y, s: [] }; st.touched = true; cv.classList.add("grab"); try { cv.setPointerCapture(ev.pointerId); } catch (x) { /* ignore */ } kick(); });
  cv.addEventListener("pointermove", function (ev) { if (!st.drag) return; var p = pt(ev); st.pos.x = Math.max(20, Math.min(W - 20, p.x + st.drag.dx)); st.pos.y = Math.max(H * .25, Math.min(H - 10, p.y + st.drag.dy)); st.drag.s.push({ x: st.pos.x, y: st.pos.y, t: performance.now() }); if (st.drag.s.length > 6) st.drag.s.shift(); kick(); });
  function release() {
    if (!st.drag) return; var s = st.drag.s, n = s.length, vx = 0, vy = 0; st.drag = null; cv.classList.remove("grab");
    if (n > 1) { var a = s[0], b = s[n - 1], d = Math.max(16, b.t - a.t); vx = (b.x - a.x) / d * 16.7; vy = (b.y - a.y) / d * 16.7; }
    var proj = st.pos.x + vx * 9, mid = (HEAP.x + FZ.x) / 2; st.goal = proj < mid ? "free" : "heap"; st.vel.x = vx; st.vel.y = vy; kick();
  }
  cv.addEventListener("pointerup", release); cv.addEventListener("pointercancel", release);
  $("#push").addEventListener("click", function () { st.touched = true; st.goal = st.goal === "free" ? "heap" : "free"; $("#push").textContent = st.goal === "free" ? "Вернуть свободную часть" : "Отодвинуть свободную часть"; kick(); });

  /* ---- model ---- */
  function groups(r) {
    var tot_ = r.A + r.B; sc = 1000; while (tot_ / sc > 300) sc *= 10;
    var free = r.exT + r.exV, cost = r.costShare, tx = r.tax, rest = Math.max(0, r.base - r.tax), c = function (v) { return v > 0 ? Math.max(1, Math.floor(v / sc)) : 0; };
    G.free = { n: c(free), amt: free }; G.cost = { n: c(cost), amt: cost }; G.tax = { n: c(tx), amt: tx }; G.rest = { n: c(rest), amt: rest, rem: sc === 1000 ? rest % 1000 : 0 };
  }
  var S = CC.model(function (S) {
    var r = S.res, m = CC.fmt;
    CC.K.forEach(function (k) { var w = $("#w-" + k), f = S.inp[k].closest(".f"); w.textContent = S.msgs[k]; w.hidden = !S.msgs[k]; S.inp[k].setAttribute("aria-invalid", S.msgs[k] ? "true" : "false"); f.classList.toggle("err", !!S.msgs[k]); });
    $('[data-s="fix"]').hidden = !S.bad; $('[data-s="empty"]').hidden = S.bad || !r.empty;
    ["exT", "exV", "taxable", "base"].forEach(function (k) { if (vals[k]) vals[k].textContent = m(r[k]); }); vals.tax.textContent = m(r.tax); vals.used.textContent = m(r.nonEmt) + " из 100 000"; $("#sumv").textContent = m(r.tax);
    $("#mb").style.width = Math.min(r.nonEmt / 1000, 100) + "%"; meter.classList.toggle("over", r.valueOver);
    function note(n, on) { var e = $('[data-n="' + n + '"]'); if (e) e.hidden = !on; }
    note("over", r.over); note("cost", r.costOver && !S.bad); note("hi", r.hi); note("zero", !r.empty && r.tax === 0); note("limit", r.valueOver); note("ex", exOn && !r.empty);
    nfold.hidden = !$$(".note", nfold).some(function (n) { return !n.hidden; });
    var was = G.tax.amt; groups(r); if (!W) return;
    if (st.goal === "free" && st.t === 1) { st.firstDone = true; } else st.firstDone = false;
    if (r.empty) { st.goal = "heap"; st.t = 0; st.touched = false; st.firstDone = false; st.hasRun = false; }
    clearTimeout(st.auto); if (!r.empty && !st.touched && st.goal === "heap" && G.free.n > 0) st.auto = setTimeout(function () { if (!st.touched) { st.goal = "free"; kick(); } }, 900);
    else if (!r.empty && G.free.n === 0 && st.goal === "heap") st.auto = setTimeout(function () { st.pos.x = HEAP.x - 4; st.goal = "free"; st.pos.x = FZ.x; st.pos.y = FZ.y; kick(); }, 500);
    if (r.empty) setNum(0); kick();
  });
  CC.K.forEach(function (k) { S.bind(k, $("#i-" + k)); $("#i-" + k).addEventListener("input", function () { exOn = false; }); });
  CC.helps(root);
  $$(".b-keys button").forEach(function (b) { b.addEventListener("click", function () {
    if (b.dataset.act === "ex") { exOn = true; st.touched = false; S.fill(S.EXAMPLE); exOn = true; S.fill(S.EXAMPLE); }
    else if (b.dataset.act === "rs") { exOn = false; st.goal = "heap"; st.t = 0; st.touched = false; S.fill([]); $("#i-b").focus(); }
    else CC.copy(b, function () { return [document.title].concat($$(".rl", root).map(function (d) { return $(".rn", d).textContent + ": " + $("b", d).textContent; }), [location.href.split("#")[0]]); });
  }); });
  if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { sum.hidden = en[0].isIntersecting || en[0].boundingClientRect.top > 0 || S.res.empty; }).observe($(".b-tax"));
  var rz = 0; addEventListener("resize", function () { clearTimeout(rz); rz = setTimeout(setup, 200); });
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(function () { noteImg = null; setup(); S.start(); });
})();
