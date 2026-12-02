/* CryptoCzechia — on-site assistant. Retrieval only: answers are sentences quoted from the site's own index
   (/assets/assist-<lang>.json, built by assist_index.py), ranked with BM25 in the browser. No server, no AI API:
   the question never leaves the browser. Index loads lazily on first open. */
(function () {
  "use strict";
  var d = document, root = d.documentElement, me = d.currentScript;
  var LANG = (root.lang || "en").slice(0, 2);
  if (!/^(en|cs|ru)$/.test(LANG)) LANG = "en";
  var VER = {};
  ((me && me.getAttribute("data-v")) || "").split(",").forEach(function (p) { var kv = p.split(":"); if (kv[1]) VER[kv[0]] = kv[1]; });
  var T = {
    en: { fab: "Ask CryptoCzechia", title: "Ask CryptoCzechia", intro: "Ask about crypto basics, Czech rules, or where to find something on this site.",
      ph: "Type a question…", send: "Ask", close: "Close", think: "Searching the site…", from: "From", more: "Read more",
      none: "We couldn't find an answer to that in our articles. Try other words, or start here:", err: "The assistant could not load. Please try again later.",
      note: "Answers come from CryptoCzechia articles; not investment advice.", you: "You asked",
      chips: ["How is crypto taxed in Czechia?", "Where is the bitcoin price?", "What is MiCA?"] },
    cs: { fab: "Zeptejte se CryptoCzechia", title: "Zeptejte se CryptoCzechia", intro: "Zeptejte se na základy kryptoměn, česká pravidla nebo kde co na webu najdete.",
      ph: "Napište otázku…", send: "Zeptat se", close: "Zavřít", think: "Hledám na webu…", from: "Zdroj", more: "Více k tématu",
      none: "V našich článcích jsme na to odpověď nenašli. Zkuste jiná slova, nebo začněte tady:", err: "Asistenta se nepodařilo načíst. Zkuste to prosím později.",
      note: "Odpovědi pocházejí z článků CryptoCzechia; nejde o investiční doporučení.", you: "Vaše otázka",
      chips: ["Jak se daní kryptoměny?", "Kde najdu kurz bitcoinu?", "Co je MiCA?"] },
    ru: { fab: "Спросить CryptoCzechia", title: "Спросить CryptoCzechia", intro: "Спросите об основах криптовалют, чешских правилах или о том, где что найти на сайте.",
      ph: "Введите вопрос…", send: "Спросить", close: "Закрыть", think: "Ищу на сайте…", from: "Источник", more: "Подробнее",
      none: "В наших статьях ответа на это не нашлось. Попробуйте другие слова или начните отсюда:", err: "Не удалось загрузить помощника. Попробуйте позже.",
      note: "Ответы взяты из статей CryptoCzechia; это не инвестиционная рекомендация.", you: "Ваш вопрос",
      chips: ["Как платить налог с крипты?", "Где курс биткоина?", "Что такое MiCA?"] }
  }[LANG];

  /* ---------- text normalisation: lowercase, no diacritics, stop words out, light suffix stripping ---------- */
  var STOP = {};
  ("a an the is are was were be been do does did can could how what where which who whom why when much many to of in on at by for from with and or " +
   "it its this that these there i me my we you your about into than then if not no any some get find show tell please site page best better good " +
   "a i v ve na do z ze se je jsou byl to co jak kde kdy proc pro s k o u za by bych mam muzu lze jaky jaka jake ktery ktera ktere " +
   "ten ta tom tak ale nebo jen mi me muj vas najdu najit prosim stranka webu nejlepsi lepsi dobra dobry " +
   "и в во на с со к ко о об от до по за из у как что где когда почему зачем ли же это то не да для мне мои я ты вы мы есть " +
   "можно нужно какои какая какие которыи чем такое тут здесь наити саите саит пожалуиста лучше лучшая лучшии лучшие хорошая").split(" ").forEach(function (w) { STOP[w] = 1; });
  var SUF_L = "ations ation ovani ement ically ings ness ment ovat ing ost ich ych ami emi ove ova ovy eho emu ies ers ani eni ted ed es er ly ou em ym im ho mu a e i o u y s".split(" ");
  var SUF_C = "иями ями ами иеи ого его ому ему ыми ими ться ить ать ять еть ует ают ая яя ое ее ые ие ии ыи ои ую юю ия ов ев ах ях ам ям ом ем еи ть а я о е ы и у ю ь".split(" ");
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function stem(w) {
    var list = /[а-я]/.test(w) ? SUF_C : SUF_L;
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (w.length - s.length >= 3 && w.slice(-s.length) === s) { w = w.slice(0, -s.length); break; }
    }
    return w;
  }
  /* each word gives a short stem (5 chars, recall) and, for long words, "~" + 8 chars (precision bonus for compounds
     like kryptopodvody / bitcoinmat that would otherwise collapse to "krypt" / "bitco") */
  function toks(s, long) {
    var m = norm(s).match(/[a-z0-9а-я]+/g) || [], out = [];
    for (var i = 0; i < m.length; i++) {
      if (m[i].length < 2 || STOP[m[i]]) continue;
      var w = stem(m[i]);
      if (w === "praz") w = "prah";                 // Praha / v Praze
      out.push(w.slice(0, 5));
      if (long && w.length > 6) out.push("~" + w.slice(0, 8));
    }
    return out;
  }

  /* ---------- index ---------- */
  var cache = {};
  function load(lang) {
    if (cache[lang]) return cache[lang];
    cache[lang] = fetch("/assets/assist-" + lang + ".json" + (VER[lang] ? "?v=" + VER[lang] : ""), { credentials: "same-origin" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(prep)
      .catch(function (e) { delete cache[lang]; throw e; });
    return cache[lang];
  }
  function prep(ix) {
    var df = {}, docs = [], tot = 0;
    ix.d.forEach(function (r) {
      var pg = ix.p[r[1]], tf = {}, len = 0;
      function add(s, w) { toks(s, 1).forEach(function (t) { tf[t] = (tf[t] || 0) + w; len += w; }); }
      add(r[2], 3); add(pg[0], r[2] ? 1 : 3); add(r[4], 1);
      for (var t in tf) df[t] = (df[t] || 0) + 1;
      docs.push({ r: r, pg: pg, tf: tf, len: len || 1 }); tot += len;
    });
    ix.docs = docs; ix.df = df; ix.N = docs.length; ix.avg = tot / (docs.length || 1);
    return ix;
  }
  function search(ix, q) {
    var all = toks(q, 1).filter(function (t, i, a) { return a.indexOf(t) === i; });
    var qt = all.filter(function (t) { return t.charAt(0) !== "~"; });
    if (!qt.length) return null;
    var idf = {}, total = 0, N = ix.N;
    all.forEach(function (t) {
      var n = ix.df[t] || 0;
      idf[t] = n ? Math.log(1 + (N - n + 0.5) / (n + 0.5)) : 0;
      if (t.charAt(0) !== "~") total += n ? idf[t] : 0.5 * Math.log(N);   // unknown words count against coverage
    });
    var res = [];
    ix.docs.forEach(function (doc) {
      var s = 0, hit = 0;
      all.forEach(function (t) {
        var f = doc.tf[t];
        if (!f) return;
        if (t.charAt(0) !== "~") hit += idf[t];
        s += idf[t] * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * doc.len / ix.avg));
      });
      if (s > 0) { var cov = hit / total; res.push({ doc: doc, cov: cov, s: s * doc.r[5] * (0.35 + cov) }); }
    });
    res.sort(function (a, b) { return b.s - a.s; });
    return { res: res, qt: qt, idf: idf };
  }
  function sentences(x) {
    var out = [], re = /[.!?…]\s+(?=["«„(A-Z\u00c0-\u00deČĎĚŇŘŠŤŮŽА-ЯЁ])/g, m, last = 0;
    while ((m = re.exec(x))) { out.push(x.slice(last, m.index + 1)); last = m.index + m[0].length; }
    out.push(x.slice(last));
    return out.filter(function (s) { return s.trim(); });
  }
  function snippet(hit, found) {
    var ss = sentences(hit.doc.r[4]), start = 0, best = 0, k = hit.doc.r[0];
    if (k === "s" || k === "a") {
      ss.forEach(function (s, i) {
        var tk = toks(s), v = 0;
        found.qt.forEach(function (t) { if (tk.indexOf(t) >= 0) v += found.idf[t]; });
        if (v > best) { best = v; start = i; }
      });
    }
    var out = [], n = 0;
    for (var i = start; i < ss.length && out.length < 3; i++) {
      if (out.length && n + ss[i].length > 300) break;
      out.push(ss[i]); n += ss[i].length;
    }
    var txt = out.join(" ");
    return txt.length > 420 ? txt.slice(0, 400).replace(/\s+\S*$/, "") + " …" : txt;
  }
  function answer(ix, q) {
    var found = search(ix, q);
    if (!found || !found.res.length || found.res[0].cov < 0.5) return { none: true, fb: ix.fb };
    var top = found.res[0], links = [], seen = {};
    function add(h) {
      var base = h.doc.pg[1];
      if (seen[base]) return;
      seen[base] = 1;
      links.push({ u: base + h.doc.r[3], t: h.doc.r[2] || h.doc.pg[0], s: h.doc.r[2] ? h.doc.pg[0] : "" });
    }
    add(top);
    found.res.forEach(function (h) { if (links.length < 4 && h.s >= top.s * 0.3 && h.cov >= 0.34) add(h); });
    found.res.forEach(function (h) { if (links.length < 2) add(h); });
    if (links.length < 2) links.push({ u: ix.fb[0][1], t: ix.fb[0][0], s: "" });
    return { text: snippet(top, found), src: top.doc.r[2] ? top.doc.pg[0] + " — " + top.doc.r[2] : top.doc.pg[0], links: links };
  }

  /* ---------- UI ---------- */
  function el(tag, cls, txt) { var e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  var SVG = '<svg class="as-ico-chat" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.3 3.4c-.5.4-1.2 0-1.2-.6V17A2.5 2.5 0 0 1 4 14.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 6.9l.95 2.45 2.45.95-2.45.95L12 13.7l-.95-2.45-2.45-.95 2.45-.95z" fill="currentColor"/></svg>' +
    '<svg class="as-ico-x" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  var wrap, fab, panel, log, input, opened = false, busy = false;

  function build() {
    wrap = el("div", "as");
    fab = el("button", "as-fab");
    fab.type = "button";
    fab.setAttribute("aria-label", T.fab);
    fab.setAttribute("aria-haspopup", "dialog");
    fab.setAttribute("aria-expanded", "false");
    fab.setAttribute("aria-controls", "as-panel");
    fab.innerHTML = SVG;                                   // static markup, no data
    panel = el("div", "as-panel");
    panel.id = "as-panel";
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-labelledby", "as-title");
    var head = el("div", "as-head"), h = el("h2", "as-title", T.title), x = el("button", "as-x");
    h.id = "as-title";
    x.type = "button"; x.setAttribute("aria-label", T.close);
    x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
    head.appendChild(h); head.appendChild(x);
    log = el("div", "as-log");
    log.setAttribute("aria-live", "polite");
    var hello = el("div", "as-msg as-bot");
    hello.appendChild(el("p", null, T.intro));
    var chips = el("div", "as-chips");
    T.chips.forEach(function (c) {
      var b = el("button", "as-chip", c); b.type = "button";
      b.addEventListener("click", function () { ask(c); });
      chips.appendChild(b);
    });
    hello.appendChild(chips);
    log.appendChild(hello);
    var form = el("form", "as-form"), lab = el("label", "as-sr", T.ph), send = el("button", "as-send");
    form.setAttribute("role", "search");
    input = el("input", "as-in");
    input.type = "text"; input.id = "as-q"; input.maxLength = 200; input.placeholder = T.ph; input.autocomplete = "off";
    input.setAttribute("enterkeyhint", "search");
    lab.htmlFor = "as-q";
    send.type = "submit"; send.setAttribute("aria-label", T.send);
    send.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h13m-5-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    form.appendChild(lab); form.appendChild(input); form.appendChild(send);
    form.addEventListener("submit", function (e) { e.preventDefault(); ask(input.value); });
    panel.appendChild(head); panel.appendChild(log); panel.appendChild(form); panel.appendChild(el("p", "as-note", T.note));
    wrap.appendChild(panel); wrap.appendChild(fab);
    d.body.appendChild(wrap);

    fab.addEventListener("click", function () { opened ? close(true) : open(); });
    x.addEventListener("click", function () { close(true); });
    panel.addEventListener("keydown", trap);
    d.addEventListener("keydown", function (e) { if (opened && (e.key === "Escape" || e.key === "Esc")) { e.preventDefault(); close(true); } });
    d.addEventListener("pointerdown", function (e) { if (opened && !wrap.contains(e.target)) close(false); });
    // close after the link's own activation: hiding it inside the click handler cancels navigation on touch taps (Chromium)
    log.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("a")) setTimeout(function () { close(false); }, 0); });
    place();
    window.addEventListener("resize", place);
    if (window.MutationObserver) new MutationObserver(place).observe(d.body, { childList: true });
  }

  /* keep clear of the cookie-consent banner (assets/consent.js) when it sits under the button */
  function place() {
    var c = d.querySelector(".consent"), b = "";
    if (c) {
      var r = c.getBoundingClientRect();
      // lift when the banner reaches under the button or the open panel (panel is up to 380px wide)
      if (r.height && r.right > window.innerWidth - 16 - Math.min(380, window.innerWidth - 24) - 8) b = Math.ceil(window.innerHeight - r.top + 12) + "px";
    }
    if (b) wrap.style.setProperty("--as-b", b); else wrap.style.removeProperty("--as-b");
  }
  function focusables() {
    return Array.prototype.filter.call(panel.querySelectorAll("a[href],button,input"), function (n) { return n.offsetParent !== null; });
  }
  function trap(e) {
    if (e.key !== "Tab") return;
    var f = focusables(), first = f[0], last = f[f.length - 1];
    if (e.shiftKey && d.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function open() {
    opened = true;
    place();
    panel.hidden = false;
    wrap.classList.add("as-on", "as-used");
    fab.setAttribute("aria-expanded", "true");
    fab.setAttribute("aria-label", T.close);
    load(LANG).catch(function () { /* reported when a question is asked */ });
    setTimeout(function () { input.focus(); }, 30);
  }
  function close(refocus) {
    opened = false;
    panel.hidden = true;
    wrap.classList.remove("as-on");
    fab.setAttribute("aria-expanded", "false");
    fab.setAttribute("aria-label", T.fab);
    if (refocus) fab.focus();
  }
  function scrollTo(node) { log.scrollTop = Math.max(0, node.offsetTop - 8); }
  function linkList(items) {
    var ul = el("ul", "as-links");
    items.forEach(function (l) {
      var li = el("li"), a = el("a");
      a.href = l.u;
      a.appendChild(el("span", "as-lt", l.t));
      if (l.s) a.appendChild(el("span", "as-ls", l.s));
      li.appendChild(a); ul.appendChild(li);
    });
    return ul;
  }
  function ask(q) {
    q = String(q || "").trim();
    if (!q || busy) return;
    busy = true;
    input.value = "";
    var mine = el("div", "as-msg as-me");
    mine.appendChild(el("span", "as-sr", T.you + ": "));
    mine.appendChild(d.createTextNode(q));
    log.appendChild(mine);
    var think = el("div", "as-msg as-bot as-think");
    var dots = el("span", "as-dots"); dots.setAttribute("aria-hidden", "true");
    dots.appendChild(el("i")); dots.appendChild(el("i")); dots.appendChild(el("i"));
    think.appendChild(dots); think.appendChild(el("span", "as-sr", T.think));
    log.appendChild(think);
    scrollTo(mine);
    var lang = /[\u0400-\u04ff]/.test(q) ? "ru" : LANG;  // a Cyrillic question gets Russian pages
    var wait = new Promise(function (ok) { setTimeout(ok, Math.min(900, 300 + q.length * 15)); });
    Promise.all([load(lang), wait]).then(function (v) { return answer(v[0], q); }).then(function (a) {
      var box = el("div", "as-msg as-bot");
      if (a.none) {
        box.appendChild(el("p", null, T.none));
        box.appendChild(linkList(a.fb.map(function (f) { return { u: f[1], t: f[0], s: "" }; })));
      } else {
        box.appendChild(el("blockquote", "as-quote", a.text));
        box.appendChild(el("p", "as-src", T.from + ": " + a.src));
        box.appendChild(el("p", "as-more", T.more));
        box.appendChild(linkList(a.links));
      }
      think.replaceWith(box);
      scrollTo(box);
    }, function () {
      var box = el("div", "as-msg as-bot", null);
      box.appendChild(el("p", null, T.err));
      think.replaceWith(box);
    }).then(function () { busy = false; });
  }

  // exposed for tests only: window.__ccAssist.answer("question") -> Promise
  window.__ccAssist = { answer: function (q, lang) { return load(lang || LANG).then(function (ix) { return answer(ix, q); }); } };
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", build); else build();
})();
