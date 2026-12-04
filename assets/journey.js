/* Reader journey (owner 04.12.2026): what a returning reader is offered first.

   Everything is kept in the reader's own browser and never sent anywhere. Reading history, reading progress and the
   time of the last visit are kept between visits only after the reader allowed analytics in the consent banner;
   without that they live for the tab session only. Saved articles are kept because the reader pressed "Save".
   The only requests are anonymous totals (new or returning visit, article read to 75 %, clicks) to the same counter
   the view numbers use: no identifier, no cookie.

   For site.js: window.ccJ = { ok, read: [article ids], cats: { category: articles read } }.
   Markup (build.py): article[data-jid][data-jcat], [data-jr-save], [data-journey] on the home page, cards with
   [data-jid][data-pub], links with [data-sub] (subscribe) and [data-tool-link]. */
(function () {
  "use strict";
  var KEY = "cc-j", SKEY = "cc-js", DAY = 864e5, now = Date.now();
  var ABA = "https://abacus.jasoncameron.dev/hit/cryptoczechia/";
  // real readers only: the live site and not a Lighthouse run; a test browser on a local copy may count (tests replace the counter)
  var countOk = location.hostname === "cryptoczechia.com" ? !/Lighthouse/i.test(navigator.userAgent) : navigator.webdriver === true;

  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function ss(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  function parse(s) { try { var o = JSON.parse(s || "null"); return o && o.v === 1 ? o : null; } catch (e) { return null; } }
  function blank() { return { v: 1, n: 0, last: 0, prev: 0, read: [], cats: {}, prog: {}, saved: [] }; }
  function hit(k) {
    try { if (window.fetch && countOk) fetch(ABA + k).catch(function () { /* the counter is optional */ }); } catch (e) { /* ignore */ }
    if (window.gtag) window.gtag("event", "journey", { what: k });
  }

  // "2" marks consent given to the banner text that mentions the reading memory (consent.js); an older, analytics-only answer does not count
  var consent = ls("cc-consent") === "granted" && ls("cc-consent-v") === "2";
  var stored = parse(ls(KEY)), sess = parse(ss(SKEY));
  var p;
  if (consent) {
    p = stored || blank();
    if (sess) {   // consent was given during this session: carry over what the session already knows
      (sess.read || []).forEach(function (id) { if (p.read.indexOf(id) < 0) p.read.push(id); });
      Object.keys(sess.cats || {}).forEach(function (c) { p.cats[c] = Math.max(p.cats[c] || 0, sess.cats[c]); });
      Object.keys(sess.prog || {}).forEach(function (id) { if (!p.prog[id] || p.prog[id].p < sess.prog[id].p) p.prog[id] = sess.prog[id]; });
      try { sessionStorage.removeItem(SKEY); } catch (e) { /* ignore */ }
    }
  } else {
    p = sess || blank();
    p.saved = (stored && stored.saved) || p.saved || [];
  }
  ["read", "saved"].forEach(function (k) { if (!Array.isArray(p[k])) p[k] = []; });
  ["cats", "prog"].forEach(function (k) { if (!p[k] || typeof p[k] !== "object") p[k] = {}; });
  if (!Array.isArray(p.seq)) p.seq = [];   // reading sequence, written by behavior.js through ccJ.profile() / ccJ.save()

  function save() {
    try {
      if (consent) { localStorage.setItem(KEY, JSON.stringify(p)); return; }
      sessionStorage.setItem(SKEY, JSON.stringify(p));
      if (p.saved.length) { var keep = blank(); keep.saved = p.saved; localStorage.setItem(KEY, JSON.stringify(keep)); }
      else if (stored) localStorage.removeItem(KEY);   // no consent and nothing saved: nothing of ours stays on the device
    } catch (e) { /* storage unavailable */ }
  }

  // ---- one count per browser session: a first visit or a return (only with consent, because it needs a memory of the last visit)
  if (consent && !ss("cc-jv")) {
    ssSet("cc-jv", "1");
    if (p.n > 0 && p.last) { p.prev = p.last; hit("v-back"); } else hit("v-new");
    p.n += 1;
  }
  if (consent) p.last = now;

  // ---- article page: remember it as read, follow the reading progress, the Save button
  var art = document.querySelector("article[data-jid]");
  if (art) {
    var id = art.getAttribute("data-jid"), cat = art.getAttribute("data-jcat") || "";
    var h1 = art.querySelector("h1"), title = h1 ? h1.textContent.replace(/\s+/g, " ").trim() : document.title, href = location.pathname;
    if (p.read.indexOf(id) < 0) {
      p.read.push(id);
      p.read = p.read.slice(-80);
      if (cat) p.cats[cat] = (p.cats[cat] || 0) + 1;
    }
    var prose = art.querySelector(".prose"), best = (p.prog[id] && p.prog[id].p) || 0;
    var scrolled = false, dirty = false, done75 = ss("cc-r75-" + id) === "1", ticking = false;
    var measure = function () {
      ticking = false;
      if (!prose) return;
      var r = prose.getBoundingClientRect();
      if (r.height < 200) return;
      var pct = Math.round(Math.max(0, Math.min(1, (window.innerHeight - r.top) / r.height)) * 100);
      if (pct > best) { best = pct; dirty = true; }
      if (best >= 75 && scrolled && !done75) { done75 = true; ssSet("cc-r75-" + id, "1"); hit("f-read75"); }
    };
    var flush = function () {
      if (!dirty || !scrolled) return;
      dirty = false;
      if (best >= 90) delete p.prog[id];                          // finished: nothing to continue
      else if (best >= 25) p.prog[id] = { p: best, t: Date.now(), title: title, href: href };
      var ids = Object.keys(p.prog).sort(function (a, b) { return p.prog[b].t - p.prog[a].t; });
      ids.slice(12).forEach(function (k) { delete p.prog[k]; });
      save();
    };
    window.addEventListener("scroll", function () {
      scrolled = true;
      if (!ticking) { ticking = true; requestAnimationFrame(measure); }
    }, { passive: true });
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") { measure(); flush(); } });
    window.addEventListener("pagehide", function () { measure(); flush(); });
    setInterval(flush, 4000);

    var btn = art.querySelector("[data-jr-save]");
    if (btn) {
      var label = btn.querySelector("span") || btn;
      var isSaved = function () { return p.saved.some(function (x) { return x.id === id; }); };
      var paint = function () {
        var on = isSaved();
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        label.textContent = btn.getAttribute(on ? "data-on" : "data-off");
      };
      btn.addEventListener("click", function () {
        if (isSaved()) p.saved = p.saved.filter(function (x) { return x.id !== id; });
        else { p.saved.push({ id: id, title: title, href: href, t: Date.now() }); p.saved = p.saved.slice(-20); hit("f-save"); }
        paint(); save();
      });
      paint();
      btn.hidden = false;
    }
  }

  // ---- home page: continue reading, new since the last visit, saved articles
  var box = document.querySelector("[data-journey]");
  if (box) {
    var t = function (k) { return box.getAttribute("data-t-" + k) || ""; };
    var el = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };
    var shown = false, cont = null;
    Object.keys(p.prog).forEach(function (k) {
      var e = p.prog[k];
      if (e && e.p >= 25 && e.p < 90 && now - e.t < 21 * DAY && (!cont || e.t > cont.t)) cont = e;
    });
    if (cont) {
      var a = el("a", "jr-continue");
      a.href = cont.href;
      a.appendChild(el("span", "jr-k", t("continue")));
      a.appendChild(el("b", "", cont.title));
      var bar = el("i", "jr-bar"); bar.style.setProperty("--p", cont.p + "%"); bar.setAttribute("aria-hidden", "true");
      a.appendChild(bar);
      a.appendChild(el("span", "jr-pct", cont.p + " %"));
      a.addEventListener("click", function () { hit("f-continue"); });
      box.appendChild(a);
      shown = true;
    }
    if (p.prev) {   // returning reader: mark what was published after the previous visit and is still unread
      var fresh = {}, cards = document.querySelectorAll("[data-pub][data-jid]");
      Array.prototype.forEach.call(cards, function (c) {
        var cid = c.getAttribute("data-jid"), when = Date.parse(c.getAttribute("data-pub"));
        if (!when || when <= p.prev || p.read.indexOf(cid) >= 0) return;
        fresh[cid] = 1;
        var h = c.querySelector("h2, h3");
        if (h && !h.querySelector(".jr-new")) { h.insertBefore(document.createTextNode(" "), h.firstChild); h.insertBefore(el("span", "jr-new", t("badge")), h.firstChild); }
      });
      var nNew = Object.keys(fresh).length;
      if (nNew) { box.appendChild(el("p", "jr-newline", t("new") + ": " + nNew)); shown = true; }
    }
    if (p.saved.length) {
      var wrap = el("div", "jr-saved");
      wrap.appendChild(el("span", "jr-k", t("saved")));
      var ul = el("ul");
      p.saved.slice().reverse().slice(0, 5).forEach(function (s) {
        var li = el("li"), link = el("a", "", s.title), rm = el("button", "jr-rm", "×");
        link.href = s.href;
        rm.type = "button"; rm.setAttribute("aria-label", t("remove") + ": " + s.title);
        rm.addEventListener("click", function () {
          p.saved = p.saved.filter(function (x) { return x.id !== s.id; });
          save(); li.remove();
          if (!ul.children.length) { wrap.remove(); if (!box.children.length) box.hidden = true; }
        });
        li.appendChild(link); li.appendChild(rm); ul.appendChild(li);
      });
      wrap.appendChild(ul); box.appendChild(wrap);
      shown = true;
    }
    if (shown) box.hidden = false;
  }

  // ---- conversions: subscribe links and tool links
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("[data-sub], [data-subpop-yes], [data-tool-link]") : null;
    if (a) hit(a.hasAttribute("data-tool-link") ? "f-tool" : "f-sub");
  });

  // profile() / save() / seq: the explicit hand-over to behavior.js (the sequence [{id, cat, t, s, d}] lives in the same profile)
  window.ccJ = { ok: consent, read: p.read, cats: p.cats, seq: p.seq, profile: function () { return p; }, save: save };
  save();
})();
