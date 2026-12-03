/* CryptoCzechia — on-site assistant (v3). Retrieval only: text answers are sentences quoted from the site's own index
   (/assets/assist-<lang>.json, built by assist_index.py), ranked with BM25 in the browser. Price and conversion answers
   are numbers from CoinGecko's public API (the same source as the price pages). No server, no AI API: the question
   never leaves the browser. The index loads lazily on first open; the dialogue is kept in sessionStorage. */
(function () {
  "use strict";
  var d = document, root = d.documentElement, me = d.currentScript;
  var LANG = (root.lang || "en").slice(0, 2);
  if (!/^(en|cs|ru)$/.test(LANG)) LANG = "en";
  var VER = {};
  ((me && me.getAttribute("data-v")) || "").split(",").forEach(function (p) { var kv = p.split(":"); if (kv[1]) VER[kv[0]] = kv[1]; });
  var API = "https://api.coingecko.com/api/v3", LOC = { en: "en-GB", cs: "cs-CZ", ru: "ru-RU" }, STORE = "cc-assist-3";
  var TT = {
    en: { fab: "Ask CryptoCzechia", title: "Ask CryptoCzechia", intro: "Ask about crypto basics, Czech rules, a live price, or where to find something on this site.",
      ph: "Type a question…", send: "Ask", close: "Close", clear: "Clear the conversation", think: "Searching the site…", from: "From", more: "Read more", also: "Also on this topic",
      fu: "You can also ask", here: "About this page", maybe: "Closest matches:", fixed: "Showing results for",
      none: "We couldn't find an answer to that in our articles. Try other words, or start here:", err: "The assistant could not load. Please try again later.",
      note: "Answers are quoted from CryptoCzechia articles, prices come from CoinGecko. Not investment advice.", you: "You asked",
      hello: "Hello! I look up answers in CryptoCzechia articles and show live prices. For example:", thanks: "You're welcome. Ask again any time.",
      who: "I am the CryptoCzechia site assistant, not a chatbot: I find the answer in our articles and quote it with a link, and I take prices from CoinGecko. Your questions stay in your browser.",
      advice: "We don't give investment advice or price forecasts: the decision to buy or sell is yours. Here is what the site has on the topic:",
      ch: "in 24 h", pxsrc: "CoinGecko data, ", pxfail: "The live price could not be loaded right now. It is on this page:", pxpage: "Chart and converter", convpage: "Crypto converter", sats: "satoshi",
      coins: { bitcoin: "Bitcoin (BTC)", ethereum: "Ether (ETH)", solana: "Solana (SOL)", ripple: "XRP", tether: "USDT (Tether)", "usd-coin": "USDC" },
      chips: ["How is crypto taxed in Czechia?", "Bitcoin price now", "What is MiCA?", "How much is 0.1 BTC in crowns?"] },
    cs: { fab: "Zeptejte se CryptoCzechia", title: "Zeptejte se CryptoCzechia", intro: "Zeptejte se na základy kryptoměn, česká pravidla, aktuální kurz nebo kde co na webu najdete.",
      ph: "Napište otázku…", send: "Zeptat se", close: "Zavřít", clear: "Smazat konverzaci", think: "Hledám na webu…", from: "Zdroj", more: "Více k tématu", also: "K tématu také",
      fu: "Můžete se zeptat i na", here: "K této stránce", maybe: "Nejbližší výsledky:", fixed: "Zobrazuji výsledky pro",
      none: "V našich článcích jsme na to odpověď nenašli. Zkuste jiná slova, nebo začněte tady:", err: "Asistenta se nepodařilo načíst. Zkuste to prosím později.",
      note: "Odpovědi jsou citace z článků CryptoCzechia, kurzy z CoinGecko. Nejde o investiční doporučení.", you: "Vaše otázka",
      hello: "Dobrý den! Hledám odpovědi v článcích CryptoCzechia a ukazuji aktuální kurzy. Například:", thanks: "Rádo se stalo. Ptejte se kdykoli.",
      who: "Jsem asistent webu CryptoCzechia, ne chatbot: odpověď najdu v našich článcích a ocituji ji s odkazem, kurzy beru z CoinGecko. Vaše otázky zůstávají ve vašem prohlížeči.",
      advice: "Neposkytujeme investiční doporučení ani předpovědi ceny: rozhodnutí o nákupu či prodeji je na vás. K tématu na webu najdete:",
      ch: "za 24 h", pxsrc: "Data CoinGecko, ", pxfail: "Aktuální kurz se teď nepodařilo načíst. Najdete ho na této stránce:", pxpage: "Graf a převodník", convpage: "Převodník kryptoměn", sats: "satoshi",
      coins: { bitcoin: "Bitcoin (BTC)", ethereum: "Ether (ETH)", solana: "Solana (SOL)", ripple: "XRP", tether: "USDT (Tether)", "usd-coin": "USDC" },
      chips: ["Jak se daní kryptoměny?", "Kurz bitcoinu teď", "Co je MiCA?", "Kolik je 0,1 BTC v korunách?"] },
    ru: { fab: "Спросить CryptoCzechia", title: "Спросить CryptoCzechia", intro: "Спросите об основах криптовалют, чешских правилах, текущем курсе или о том, где что найти на сайте.",
      ph: "Введите вопрос…", send: "Спросить", close: "Закрыть", clear: "Очистить диалог", think: "Ищу на сайте…", from: "Источник", more: "Подробнее", also: "Ещё по теме",
      fu: "Спросите также", here: "По этой странице", maybe: "Ближе всего к вопросу:", fixed: "Показаны результаты по запросу",
      none: "В наших статьях ответа на это не нашлось. Попробуйте другие слова или начните отсюда:", err: "Не удалось загрузить помощника. Попробуйте позже.",
      note: "Ответы — цитаты из статей CryptoCzechia, курсы — CoinGecko. Это не инвестиционная рекомендация.", you: "Ваш вопрос",
      hello: "Здравствуйте! Я ищу ответы в статьях CryptoCzechia и показываю текущие курсы. Например:", thanks: "Пожалуйста. Спрашивайте в любое время.",
      who: "Я помощник сайта CryptoCzechia, не чат-бот: нахожу ответ в наших статьях и привожу цитату со ссылкой, а курсы беру из CoinGecko. Ваши вопросы остаются в вашем браузере.",
      advice: "Мы не даём инвестиционных рекомендаций и прогнозов цены: решение о покупке или продаже остаётся за вами. Вот что есть на сайте по теме:",
      ch: "за 24 ч", pxsrc: "Данные CoinGecko, ", pxfail: "Сейчас не удалось получить текущий курс. Он есть на этой странице:", pxpage: "График и конвертер", convpage: "Конвертер криптовалют", sats: "сатоши",
      tg: "Telegram-канал", coins: { bitcoin: "Биткоин (BTC)", ethereum: "Эфир (ETH)", solana: "Solana (SOL)", ripple: "XRP", tether: "USDT (Tether)", "usd-coin": "USDC" },
      chips: ["Как платить налог с крипты?", "Курс биткоина сейчас", "Что такое MiCA?", "Сколько 0,1 BTC в кронах?"] }
  };
  var T = TT[LANG];

  /* ---------- text normalisation: lowercase, no diacritics, stop words out, synonyms, light suffix stripping ---------- */
  var STOP = {};
  ("a an the is are was were be been do does did can could how what where which who whom why when much many to of in on at by for from with and or " +
   "it its this that these there i me my we you your about into than then if not no any some get find show tell please site page best better good " +
   "a i v ve na do z ze se je jsou byl to co jak kde kdy proc pro s k o u za by bych mam muzu lze jaky jaka jake ktery ktera ktere kolik " +
   "ten ta tom tak ale nebo jen mi me muj vas najdu najit prosim stranka webu nejlepsi lepsi dobra dobry " +
   "и в во на с со к ко о об от до по за из у как что где когда почему зачем ли же это то не да для мне мои я ты вы мы есть сколько " +
   "делать сделать попасть попал попались выбрать выбирать выбор хочу хотел надо нужен нужна начать узнать подскажите скажите расскажи расскажите " +
   "want need make choose know avoid should delat udelat vybrat chci potrebuji mohu " +
   "можно нужно какои какая какие которыи чем такое тут здесь наити саите саит пожалуиста лучше лучшая лучшии лучшие хорошая").split(" ").forEach(function (w) { STOP[w] = 1; });
  /* synonym groups across the three languages: a word that matches becomes one shared token ("=tax") */
  var SYN = [
    ["tax", /^(налог|ндфл|tax|zdan|dan(e|i|it|eni|ove|ovy|ova|ovou|ovem|em|im)?$)/],
    ["price", /^(курс|цен[аыеу]?$|стоит$|стоят$|стоить$|стоимост|почем$|price|prices$|cost|worth$|kurz|cen[aeuy]?$|stoji$)/],
    ["btc", /^(биткоин|bitcoin|btc$|биток$|битк[аеуи]$)/],
    ["eth", /^(эфир|эфириум|этериум|ethereum|eth$|ether$|etheru$)/],
    ["buy", /^(куп[иял]|покуп|приобре|buy|bought$|purchas|koup|nakup|nakoup)/],
    ["sell", /^(прода|sell|sold$|sale$|prodej|prodat|proda[lv])/],
    ["swap", /^(обмен|поменя|exchang|smen|vymen)/],
    ["scam", /^(крипто)?(мошенн|скам|обман|афер)|^(crypto)?(scam|fraud)|^(krypto)?podvod/],
    ["venue", /^(крипто)?(бирж|сервис|провайдер|площадк)|^(krypto)?(burz|smenarn)|^provider|^platform|^poskytovatel/],
    ["wallet", /^(крипто)?кошел|^wallet|^(krypto)?penezenk/],
    ["licence", /^(лиценз|licen|povolen)/],
    ["atm", /^(банкомат|биткоинмат|bitcoinmat|atm$|atms$|bankomat)/],
    ["stable", /^(стеибл|stablecoin|stabl)/],
    ["crypto", /^(крипт[аыуое]$|криптои$|криптовалют|криптоактив|crypto$|cryptocurrenc|kryptomen|krypto$|kryptoaktiv)/],
    ["poker", /^(покер|poker)/],
    ["rent", /^(аренд|снять|снима|сдат|съем|pronaj|najem|najm|rent|lease)/],
    ["home", /^(квартир|жиль|недвижимост|byt$|byty|bytu|bydlen|nemovitost|realit|flat|apartment|housing|property|estate)/],
    ["seed", /^(сид|seed|мнемони|mnemoni|recovery|obnovovac)/],
    ["encrypt", /^(шифр|зашифр|encrypt|cipher|sifrov|zasifrov|e2e)/],
    ["fee", /^(комисс|fee$|fees$|poplat)/],
    ["legal", /^(закон|легальн|legal|zakon)/],
    ["declare", /^(деклар|priznan)/]
  ];
  var SUF_L = "ations ation ovani ement ically ings ness ment ovat ing ost ich ych ami emi ove ova ovy eho emu ies ers ani eni ted ed es er ly ou em ym im ho mu a e i o u y s".split(" ");
  var SUF_C = "иями ями ами иеи ого его ому ему ыми ими ться ить ать ять еть ует ают ая яя ое ее ые ие ии ыи ои ую юю ия ов ев ах ях ам ям ом ем еи ть а я о е ы и у ю ь".split(" ");
  function norm(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
  function stem(w) {
    var list = /[а-я]/.test(w) ? SUF_C : SUF_L;
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      if (w.length - s.length >= 3 && w.slice(-s.length) === s) { w = w.slice(0, -s.length); break; }
    }
    return w;
  }
  function canon(w) { for (var i = 0; i < SYN.length; i++) if (SYN[i][1].test(w)) return "=" + SYN[i][0]; return ""; }
  /* each word gives a short stem (5 chars, recall) and, for long words, "~" + 8 chars (precision bonus for compounds
     like kryptopodvody / bitcoinmat that would otherwise collapse to "krypt" / "bitco") */
  var COMMON = "налог налоги биткоин эфир эфириум кошелек лицензия мошенник мошенники банкомат курс цена комиссия покер обмен купить продать крипта криптовалюта стеиблкоин декларация биржа bitcoin ethereum wallet licence license price stablecoin scam poplatek penezenka podvod kurz koupit prodat burza".split(" ");
  function nearCanon(raw) {
    if (raw.length < 5) return "";
    for (var i = 0; i < COMMON.length; i++) if (COMMON[i].charAt(0) === raw.charAt(0) && ed1(COMMON[i], raw)) return canon(COMMON[i]);
    return "";
  }
  function tok1(raw, long, out, fuzzy) {
    if (raw.length < 2 || STOP[raw]) return;
    var c = canon(raw) || (fuzzy ? nearCanon(raw) : "");
    if (c) { out.push(c); return; }
    var w = stem(raw);
    if (w === "praz") w = "prah";                   // Praha / v Praze
    out.push(w.slice(0, 5));
    if (long && w.length > 6) out.push("~" + w.slice(0, 8));
  }
  function toks(s, long, fuzzy) {
    var m = norm(s).match(/[a-z0-9а-я]+/g) || [], out = [];
    for (var i = 0; i < m.length; i++) tok1(m[i], long, out, fuzzy);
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
      var pg = ix.p[r[1]], tf = {}, len = 0, hd = {};
      function add(s, w) { toks(s, 1).forEach(function (t) { tf[t] = (tf[t] || 0) + w; len += w; }); }
      add(r[2], 3); add(pg[0], r[2] ? 1 : 3); add(r[4], 1);
      toks(r[2] || pg[0]).forEach(function (t) { hd[t] = 1; });
      for (var t in tf) df[t] = (df[t] || 0) + 1;
      docs.push({ r: r, pg: pg, tf: tf, hd: hd, len: len || 1 }); tot += len;
    });
    ix.docs = docs; ix.df = df; ix.N = docs.length; ix.avg = tot / (docs.length || 1);
    ix.vocab = Object.keys(df).filter(function (k) { return k.charAt(0) !== "~" && k.charAt(0) !== "=" && k.length >= 4; });
    return ix;
  }
  /* edit distance of at most one (insert, delete, replace or swap of neighbours) */
  function ed1(a, b) {
    var la = a.length, lb = b.length, i = 0;
    if (Math.abs(la - lb) > 1) return false;
    while (i < la && i < lb && a.charAt(i) === b.charAt(i)) i++;
    if (la === lb) return a.slice(i + 1) === b.slice(i + 1) || (a.charAt(i) === b.charAt(i + 1) && a.charAt(i + 1) === b.charAt(i) && a.slice(i + 2) === b.slice(i + 2));
    return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
  }
  function near(ix, t) {
    if (t.length < 5 || t.charAt(0) === "=" || /^\d/.test(t)) return "";
    var best = "";
    for (var i = 0; i < ix.vocab.length; i++) {
      var v = ix.vocab[i];
      if (v.charAt(0) === t.charAt(0) && ed1(v, t) && (!best || ix.df[v] > ix.df[best])) best = v;
    }
    return best;
  }
  var DEF = /^(что такое|что значит|что означает|кто такои|кто такие|what is|what are|what does|whats|co je|co to je|co znamena) /;
  function search(ix, q) {
    var all = [], soft = {};
    toks(q, 1, 1).forEach(function (t) {
      if (t.charAt(0) !== "~" && !ix.df[t]) { var n = near(ix, t); if (n) { t = n; soft[n] = 1; } }   // typo: nearest known word, at reduced weight
      if (all.indexOf(t) < 0) all.push(t);
    });
    var qt = all.filter(function (t) { return t.charAt(0) !== "~"; });
    if (!qt.length) return null;
    var idf = {}, total = 0, N = ix.N, def = DEF.test(norm(q).replace(/[^a-zа-я ]/g, " ").trim() + " ");
    all.forEach(function (t) {
      var n = ix.df[t] || 0;
      idf[t] = n ? Math.log(1 + (N - n + 0.5) / (n + 0.5)) * (soft[t] ? 0.6 : 1) : 0;
      if (t.charAt(0) !== "~") total += n ? idf[t] : 0.5 * Math.log(N);   // unknown words count against coverage
    });
    var res = [];
    ix.docs.forEach(function (doc) {
      var s = 0, hit = 0, inHead = 0, headIdf = 0;
      all.forEach(function (t) {
        var f = doc.tf[t];
        if (!f) return;
        if (t.charAt(0) !== "~") { hit += idf[t]; if (doc.hd[t]) { inHead++; headIdf += idf[t]; } }
        s += idf[t] * f * 2.2 / (f + 1.2 * (0.25 + 0.75 * doc.len / ix.avg));
      });
      if (s <= 0) return;
      var cov = hit / total, k = doc.r[0], boost = 1;
      boost *= 1 + 0.6 * headIdf / total;                      // words of the question in the heading or title
      if (k === "a" && inHead === qt.length) boost *= 1.3;     // the page is about exactly this
      if (def && k === "g") boost *= inHead ? 1.7 : 1.1;       // "what is X" prefers the glossary entry for X
      res.push({ doc: doc, cov: cov, s: s * doc.r[5] * (0.35 + cov) * boost });
    });
    res.sort(function (a, b) { return b.s - a.s; });
    return { res: res, qt: qt, idf: idf };
  }
  function sentences(x) {
    var out = [], re = /[.!?…]\s+(?=["«„(A-ZÀ-ÞČĎĚŇŘŠŤŮŽА-ЯЁ0-9])/g, m, last = 0;
    while ((m = re.exec(x))) { out.push(x.slice(last, m.index + 1)); last = m.index + m[0].length; }
    out.push(x.slice(last));
    return out.filter(function (s) { return s.trim(); });
  }
  function snippet(hit, found, max) {
    var ss = sentences(hit.doc.r[4]), start = 0, best = 0, k = hit.doc.r[0];
    if (k === "s" || k === "a") {
      ss.forEach(function (s, i) {
        var tk = toks(s), v = 0;
        found.qt.forEach(function (t) { if (tk.indexOf(t) >= 0) v += found.idf[t]; });
        v *= Math.min(1, s.length / 80);                       // a short pointer sentence is a weak quote
        if (v > best) { best = v; start = i; }
      });
    }
    var out = [], n = 0, lim = max || 300;
    for (var i = start; i < ss.length && out.length < 3; i++) {
      if (out.length && n + ss[i].length > lim) break;
      out.push(ss[i]); n += ss[i].length;
    }
    var txt = out.join(" ");
    return txt.length > lim + 120 ? txt.slice(0, lim + 100).replace(/\s+\S*$/, "") + " …" : txt;
  }
  /* deep link to the quoted sentence where the browser supports text fragments */
  function frag(url, text) {
    if (!("fragmentDirective" in d)) return url;
    var w = text.replace(/[«»"„“”]/g, "").split(/\s+/).slice(0, 6).join(" ").replace(/[.,;:!?…]+$/, "");
    if (w.length < 14) return url;
    return url + (url.indexOf("#") >= 0 ? "" : "#") + ":~:text=" + encodeURIComponent(w).replace(/-/g, "%2D");
  }
  function link(h) { return { u: h.doc.pg[1] + h.doc.r[3], p: h.doc.pg[1], t: h.doc.r[2] || h.doc.pg[0], s: h.doc.r[2] ? h.doc.pg[0] : "" }; }
  function srcOf(h) { return h.doc.r[2] ? h.doc.pg[0] + " — " + h.doc.r[2] : h.doc.pg[0]; }
  var asked = {};
  /* follow-up questions: FAQ headings from the pages the answer links to, then FAQ entries that share the topic */
  function follow(ix, top, links, qt) {
    var paths = links.map(function (l) { return l.p; }), out = [];
    ix.docs.forEach(function (doc) {
      if (doc.r[0] !== "q" || (top && doc === top.doc) || !/\?\s*$/.test(doc.r[2]) || asked[norm(doc.r[2])]) return;
      var at = paths.indexOf(doc.pg[1]), share = 0;
      (qt || []).forEach(function (t) { if (doc.hd[t]) share++; });
      if (at >= 0 || share) out.push({ q: doc.r[2], v: (at >= 0 ? 10 - at : 0) + share * 3 });
    });
    out.sort(function (a, b) { return b.v - a.v; });
    var seen = {}, qs = [];
    out.forEach(function (o) { if (qs.length < 3 && !seen[o.q]) { seen[o.q] = 1; qs.push(o.q); } });
    return qs;
  }
  function answer(ix, q, loose) {
    var found = search(ix, q), T2 = TT[ix.lang] || T;
    function rest() { return T2.chips.filter(function (c) { return !asked[norm(c)]; }).slice(0, 3); }
    if (found && !loose) found.res = found.res.filter(function (h, i) { return h.cov >= 0.5 || (found.low = found.low || []).push(h) < 0; });
    if (!found || !found.res.length) {
      var maybe = [], seenP = {};
      if (found) (found.low || found.res).forEach(function (h) { if (maybe.length < 3 && h.cov >= 0.25 && !seenP[h.doc.pg[1]]) { seenP[h.doc.pg[1]] = 1; maybe.push(link(h)); } });
      return { k: "none", lang: ix.lang, maybe: maybe, fb: ix.fb.map(function (f) { return { u: f[1], t: f[0], s: "" }; }), fu: rest() };
    }
    var top = found.res[0], links = [], seen = {};
    function add(h) {
      if (seen[h.doc.pg[1]]) return;
      seen[h.doc.pg[1]] = 1;
      links.push(link(h));
    }
    add(top);
    found.res.forEach(function (h) { if (links.length < 4 && h.s >= top.s * 0.3 && h.cov >= 0.34) add(h); });
    found.res.forEach(function (h) { if (links.length < 2) add(h); });
    if (links.length < 2) links.push({ u: ix.fb[0][1], p: ix.fb[0][1], t: ix.fb[0][0], s: "" });
    var text = snippet(top, found), also = null;
    links[0].u = frag(links[0].u, text);
    for (var i = 1; i < found.res.length && i < 8; i++) {       // a second quote when another page answers almost as well
      var h = found.res[i];
      if (h.doc.pg[1] !== top.doc.pg[1] && h.s >= top.s * 0.6 && h.cov >= 0.6) {
        var t2 = snippet(h, found, 170);
        also = { text: t2, src: srcOf(h), u: frag(h.doc.pg[1] + h.doc.r[3], t2) };
        break;
      }
    }
    var fu = follow(ix, top, links, found.qt), head = /^[qg]$/.test(top.doc.r[0]) ? top.doc.r[2] : "";
    if (head) { links[0].t = top.doc.pg[0]; links[0].s = ""; }           // the question is already shown above the quote
    return { k: "ans", lang: ix.lang, head: head, text: text, hl: found.qt, src: head ? top.doc.pg[0] : srcOf(top), also: also, links: links, fu: fu.length ? fu : rest() };
  }

  /* ---------- intents: live price, conversion, small talk, "should I buy" ---------- */
  var COINS = [
    { id: "bitcoin", sym: "BTC", re: /^(btc|bitcoin\w*|биткоин[а-я]*|биток|битк[аеуи])$/ },
    { id: "ethereum", sym: "ETH", re: /^(eth|ether|etheru|ethereum\w*|эфир[а-я]{0,2}|эфириум[а-я]*|этериум[а-я]*)$/ },
    { id: "solana", sym: "SOL", re: /^(sol|solan\w*|солан[а-я]*)$/ },
    { id: "ripple", sym: "XRP", re: /^(xrp|ripple|рипл[а-я]*)$/ },
    { id: "tether", sym: "USDT", re: /^(usdt|tether\w*|тезер[а-я]*|юсдт)$/ },
    { id: "usd-coin", sym: "USDC", re: /^usdc$/ }
  ];
  var FIAT = [["czk", /^(czk|kc|kcs|korun\w*|crown\w*|крон[а-я]*)$/], ["eur", /^(eur|euro\w*|евро|€)$/], ["usd", /^(usd|dollar\w*|dolar\w*|доллар[а-я]*|бакс[а-я]*|\$)$/]];
  var SATS = /^(sat|sats|satoshi\w*|сатоши|сатошеи|сат)$/;
  function coinOf(w) { for (var i = 0; i < COINS.length; i++) if (COINS[i].re.test(w)) return COINS[i]; return null; }
  function fiatOf(w) { for (var i = 0; i < FIAT.length; i++) if (FIAT[i][1].test(w)) return FIAT[i][0]; return ""; }
  function unitOf(w) {
    if (!w) return null;
    var c = coinOf(w), f;
    if (c) return { t: "coin", coin: c };
    if (SATS.test(w)) return { t: "sat", coin: COINS[0] };
    f = fiatOf(w);
    return f ? { t: "fiat", c: f } : null;
  }
  function parseNum(s) {
    s = s.replace(/[\s ]/g, "");
    if (s.indexOf(",") >= 0 && s.indexOf(".") >= 0) s = s.replace(/[.,](?=\d{3}(\D|$))/g, "").replace(",", ".");
    else if (/^\d{1,3}([.,]\d{3})+$/.test(s)) s = s.replace(/[.,]/g, "");
    else s = s.replace(",", ".");
    var v = parseFloat(s);
    return isFinite(v) && v > 0 ? v : 0;
  }
  var NEG_PX = /(почему|зачем|why|proc |купит|покуп|buy|koupit|nakup|налог|tax|dane|dani|что такое|what is|co je|упал|пада|вырос|растет|обвал|fell|drop|crash|klesl|pada|кошел|wallet|penezenk|банкомат|atm|халвинг|halving|продат|sell|prodat|истори|history|работает|works|funguje|сатоши|satoshi|sats|безопас|мошенн|scam|podvod)/;
  var PX_WORD = /(курс|цен[аыеу]|стоит|стоимост|почем|сколько|price|cost|worth|how much|kurz|cena|cenu|ceny|stoji|kolik|сегодня|сеичас|today|now|dnes|ted)/;
  var ADVICE = /(стоит ли|надо ли|нужно ли|пора ли|имеет ли смысл).*(покуп|купит|прода|вклад|вложит|инвест|держат|брать)|прогноз|вырастет|упадет|будет расти|будет падать|до скольки|когда (покупать|продавать|купить|продать)|во что (вложить|инвестировать)|что купить|как(ую|ои) (монету|крипту|токен) (купить|брать|выбрать)|should i (buy|sell|invest|hold)|price prediction|forecast|will (it|bitcoin|btc|eth|ether|crypto|the price).*(rise|fall|go up|go down|crash|recover)|what (coin|crypto) (to|should i) buy|good time to (buy|sell)|vyplati se|mam (koupit|prodat|kupovat|prodavat)|predikce|prognoza|poroste|spadne|do ceho investovat|co koupit/;
  var HELLO = /^(привет|приветствую|здравствуи|здравствуите|добрыи (день|вечер)|доброе утро|хаи|hello|hi|hey|good (morning|evening|afternoon)|ahoj|dobry den|cau|zdravim)( .{0,12})?$/;
  var THANKS = /^(спасибо|благодарю|спс|thanks|thank you|thx|diky|dekuji|dekuju)( .{0,20})?$/;
  var WHO = /(кто ты|ты (бот|человек|неиросеть|ии|кто|робот)|что ты (умеешь|можешь)|как ты работаешь|who are you|what can you do|are you (a bot|an ai|ai|human|a human|real)|how do you work|kdo jsi|co umis|jsi (robot|clovek|bot)|jak fungujes)/;
  function intent(q) {
    var n = norm(q).replace(/[?!«»"]/g, " ").replace(/\s+/g, " ").trim();
    var ws = n.match(/\d[\d ., ]*\d|\d|[a-zа-я$€]+/g) || [];
    if (HELLO.test(n)) return { k: "say", id: "hello" };
    if (THANKS.test(n)) return { k: "say", id: "thanks" };
    if (WHO.test(n)) return { k: "say", id: "who" };
    var coin = null, i;
    for (i = 0; i < ws.length && !coin; i++) coin = coinOf(ws[i]);
    var taxy = /(налог|ндфл|tax|dane|dani|zdan|деклар)/.test(n);
    if (ADVICE.test(n) && !taxy) return { k: "advice", coin: coin };
    // conversion: "<number> <unit> [to <unit>]"
    if (!/(налог|tax|dane|dani|лимит|limit|тест|test|закон)/.test(n)) {
      for (i = 0; i < ws.length; i++) {
        if (!/^\d/.test(ws[i])) continue;
        var amt = parseNum(ws[i]), j = i + 1, src, prev = unitOf(ws[i - 1]);
        if (/^(тыс|тысяч[а-я]*|k|к|tis|tisic\w*|thousand)$/.test(ws[j] || "")) { amt *= 1e3; j++; }
        else if (/^(млн|миллион[а-я]*|mln|mil|milion\w*|million|m)$/.test(ws[j] || "")) { amt *= 1e6; j++; }
        src = unitOf(ws[j]) || (prev && prev.t === "fiat" ? prev : null);      // "100 крон" or "$100"
        if (!amt || !src) continue;
        var dst = null;
        for (var x = 0; x < ws.length; x++) {
          var u = x === j || x === i ? null : unitOf(ws[x]);
          if (u && (u.t !== src.t || (u.t === "fiat" && u.c !== src.c) || (u.t === "coin" && u.coin !== src.coin))) { dst = u; break; }
        }
        if (src.t === "fiat" && dst && dst.t === "fiat") return { k: "fx" };   // crowns, euros, dollars: the ČNB converter page
        if (src.t === "fiat" && !dst) break;
        return { k: "conv", amt: amt, src: src, dst: dst };
      }
    }
    if (coin && !NEG_PX.test(n)) {
      var bare = ws.every(function (w) { return STOP[w] || coinOf(w) || fiatOf(w); });   // "биткоин", "usdt в кронах"
      if (PX_WORD.test(n) || bare) return { k: "px", coin: coin };
    }
    return null;
  }
  var pxCache = {};
  function price(id) {
    var c = pxCache[id];
    if (c && Date.now() - c.at < 60000) return Promise.resolve(c);
    var ctrl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { if (ctrl) ctrl.abort(); }, 7000);
    return fetch(API + "/simple/price?ids=" + id + "&vs_currencies=czk,eur,usd&include_24hr_change=true", ctrl ? { headers: { accept: "application/json" }, signal: ctrl.signal } : { headers: { accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (j) {
        clearTimeout(tm);
        var b = j[id];
        if (!b || !(b.czk > 0)) throw new Error("no price");
        return (pxCache[id] = { czk: b.czk, eur: b.eur, usd: b.usd, ch: b.czk_24h_change, at: Date.now() });
      });
  }
  function money(lang, v, cur) {
    var a = Math.abs(v), dec = a >= 100 ? 0 : a >= 1 ? 2 : a >= 0.01 ? 4 : 6;
    if (cur === "czk" && lang === "ru") return new Intl.NumberFormat(LOC.ru, { maximumFractionDigits: dec }).format(v) + " Kč";
    return new Intl.NumberFormat(LOC[lang] || LOC.en, { style: "currency", currency: cur.toUpperCase(), currencyDisplay: "narrowSymbol", maximumFractionDigits: dec }).format(v);
  }
  function qty(lang, v, max) { return new Intl.NumberFormat(LOC[lang] || LOC.en, { maximumFractionDigits: max == null ? 8 : max }).format(v); }
  function titleOf(ix, path) { for (var i = 0; i < ix.p.length; i++) if (ix.p[i][1] === path) return ix.p[i][0]; return ""; }
  function coinLinks(ix, coin, T2) {
    var out = [], u = ix.px && ix.px[coin.id];
    if (u) out.push({ u: u, p: u, t: T2.pxpage, s: titleOf(ix, u) });
    if (ix.conv) out.push({ u: ix.conv, p: ix.conv, t: T2.convpage, s: "" });
    return out;
  }
  function respond(ix, q, noRelayout) {
    var lang = ix.lang, T2 = TT[lang] || T, it = intent(q);
    if (it && it.k === "say") return Promise.resolve({ k: "say", lang: lang, id: it.id, fu: it.id === "thanks" ? [] : T2.chips.slice(0, 3) });
    if (it && it.k === "advice") {
      var a0 = answer(ix, q, true), seenA = {}, ls = (it.coin ? coinLinks(ix, it.coin, T2).slice(0, 1) : []).concat(a0.links || a0.maybe || [])
        .filter(function (l) { var dup = seenA[l.p]; seenA[l.p] = 1; return !dup; }).slice(0, 4);
      return Promise.resolve({ k: "advice", lang: lang, links: ls.length ? ls : a0.fb, fu: [] });
    }
    if (it && (it.k === "px" || it.k === "conv")) {
      var coin = it.k === "px" ? it.coin : (it.src.t !== "fiat" ? it.src.coin : it.dst.coin), tk = toks(coin.sym);
      var made = function (p) {
        var fu = follow(ix, null, [], tk).slice(0, 2), links = coinLinks(ix, coin, T2);
        if (it.k === "px") return { k: "px", lang: lang, coin: coin.id, p: p, links: links, fu: fu };
        var main, sub = "", s = it.src, amt = it.amt;
        if (s.t === "fiat") {                                            // crowns, euros or dollars into a coin
          var got = amt / p[s.c], sat = it.dst.t === "sat" || (coin.id === "bitcoin" && got < 0.01);
          main = money(lang, amt, s.c) + " ≈ " + qty(lang, got) + " " + coin.sym;
          if (sat) sub = "= " + qty(lang, Math.round(got * 1e8), 0) + " " + T2.sats;
        } else {
          var coins = s.t === "sat" ? amt / 1e8 : amt, left = s.t === "sat" ? qty(lang, amt, 0) + " " + T2.sats : qty(lang, amt) + " " + coin.sym;
          var want = it.dst && it.dst.t === "fiat" ? it.dst.c : "czk";
          main = left + " ≈ " + money(lang, coins * p[want], want);
          sub = ["czk", "eur", "usd"].filter(function (c) { return c !== want; }).map(function (c) { return money(lang, coins * p[c], c); }).join(" · ");
          if (s.t === "sat") sub = "= " + qty(lang, coins) + " BTC · " + sub;
        }
        if (s.t === "sat" && ix.sats) links = [{ u: ix.sats, p: ix.sats, t: titleOf(ix, ix.sats) || T2.convpage, s: "" }].concat(links.slice(0, 1));
        else links = links.slice().reverse();
        return { k: "conv", lang: lang, main: main, sub: sub, at: p.at, links: links, fu: fu };
      };
      return price(coin.id).then(made, function () {
        var sn = ix.snap && ix.snap.px && ix.snap.px[coin.id];             // build-time snapshot, shown with its own time
        if (sn && sn.czk > 0) return made({ czk: sn.czk, eur: sn.eur, usd: sn.usd, ch: sn.ch, at: ix.snap.at });
        return { k: "pxfail", lang: lang, links: coinLinks(ix, coin, T2), fu: [] };
      });
    }
    if (it && it.k === "fx" && ix.fx) {
      for (var f = 0; f < ix.docs.length; f++) {
        var fd = ix.docs[f];
        if (fd.pg[1] === ix.fx && fd.r[0] === "t") return Promise.resolve({ k: "ans", lang: lang, head: "", text: fd.r[4], hl: [], src: fd.pg[0], also: null, links: [{ u: ix.fx, p: ix.fx, t: fd.r[2] || fd.pg[0], s: "" }], fu: [] });
      }
    }
    var a = answer(ix, q);
    // Russian typed on a Latin keyboard layout ("ghbdtn"): Latin letters only and not one word the index knows
    if (!noRelayout && /^[a-z\[\];',.`\s?]+$/i.test(q) && !toks(q).some(function (t) { return ix.df[t]; })) {
      var q2 = relayout(q);
      return load("ru").then(function (ru) { return respond(ru, q2, true); }).then(function (a2) {
        if (a2.k === "none") return a;
        a2.fix = q2;
        return a2;
      }, function () { return a; });
    }
    return Promise.resolve(a);
  }
  function relayout(q) {
    var en = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`", ru = "йцукенгшщзхъфывапролджэячсмитьбюё";
    return q.toLowerCase().replace(/[a-z\[\];',.`]/g, function (c) { var i = en.indexOf(c); return i < 0 ? c : ru.charAt(i); });
  }

  /* ---------- UI ---------- */
  function el(tag, cls, txt) { var e = d.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  var SVG = '<svg class="as-ico-chat" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H11l-4.3 3.4c-.5.4-1.2 0-1.2-.6V17A2.5 2.5 0 0 1 4 14.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 6.9l.95 2.45 2.45.95-2.45.95L12 13.7l-.95-2.45-2.45-.95 2.45-.95z" fill="currentColor"/></svg>' +
    '<svg class="as-ico-x" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  var wrap, fab, panel, log, input, clearBtn, hello, opened = false, busy = false, hist = [];

  function chipRow(list, label) {
    var box = el("div", "as-fu");
    if (label) box.appendChild(el("p", "as-more", label));
    var chips = el("div", "as-chips");
    list.forEach(function (c) {
      var b = el("button", "as-chip", c); b.type = "button";
      b.addEventListener("click", function () { ask(c); });
      chips.appendChild(b);
    });
    box.appendChild(chips);
    return box;
  }
  function helloBox(list, label) {
    var box = el("div", "as-msg as-bot");
    box.appendChild(el("p", null, T.intro));
    box.appendChild(chipRow(list || T.chips, label));
    return box;
  }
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
    clearBtn = el("button", "as-x as-clear");
    clearBtn.type = "button"; clearBtn.hidden = true; clearBtn.setAttribute("aria-label", T.clear); clearBtn.title = T.clear;
    clearBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 7h14M10 7V5h4v2m-7 0 1 12h8l1-12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    x.type = "button"; x.setAttribute("aria-label", T.close);
    x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
    head.appendChild(h); head.appendChild(clearBtn); head.appendChild(x);
    log = el("div", "as-log");
    log.setAttribute("aria-live", "polite");
    hello = helloBox();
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
    var note = el("p", "as-note", T.note);
    if (T.tg) {                                            // Russian pages: the Russian-language channel
      var tg = el("a", "as-tg", T.tg);
      tg.href = "https://t.me/crypto_czechi"; tg.target = "_blank"; tg.rel = "noopener";
      note.appendChild(d.createTextNode(" "));
      note.appendChild(tg);
    }
    panel.appendChild(head); panel.appendChild(log); panel.appendChild(form); panel.appendChild(note);
    wrap.appendChild(panel); wrap.appendChild(fab);
    d.body.appendChild(wrap);

    fab.addEventListener("click", function () { opened ? close(true) : open(); });
    x.addEventListener("click", function () { close(true); });
    clearBtn.addEventListener("click", clear);
    panel.addEventListener("keydown", trap);
    d.addEventListener("keydown", function (e) { if (opened && (e.key === "Escape" || e.key === "Esc")) { e.preventDefault(); close(true); } });
    d.addEventListener("pointerdown", function (e) { if (opened && !wrap.contains(e.target)) close(false); });
    // close after the link's own activation: hiding it inside the click handler cancels navigation on touch taps (Chromium)
    log.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("a")) setTimeout(function () { close(false); }, 0); });
    place();
    window.addEventListener("resize", place);
    if (window.visualViewport) { window.visualViewport.addEventListener("resize", place); window.visualViewport.addEventListener("scroll", place); }
    if (window.MutationObserver) new MutationObserver(place).observe(d.body, { childList: true });
    restore();
  }

  /* keep clear of the cookie-consent banner (assets/consent.js) and of the on-screen keyboard */
  function place() {
    var c = d.querySelector(".consent"), b = "", vv = window.visualViewport;
    if (c) {
      var r = c.getBoundingClientRect();
      // lift when the banner reaches under the button or the open panel (panel is up to 380px wide)
      if (r.height && r.right > window.innerWidth - 16 - Math.min(380, window.innerWidth - 24) - 8) b = Math.ceil(window.innerHeight - r.top + 12) + "px";
    }
    if (b) wrap.style.setProperty("--as-b", b); else wrap.style.removeProperty("--as-b");
    if (vv && opened) {
      var kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      wrap.style.setProperty("--as-kb", (kb > 60 ? kb : 0) + "px");
      wrap.style.setProperty("--as-vh", Math.round(vv.height) + "px");
    } else { wrap.style.removeProperty("--as-kb"); wrap.style.removeProperty("--as-vh"); }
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
  /* on a page that has its own FAQ, the opening suggestions are that page's questions */
  function pageChips(ix) {
    if (hist.length || !hello.parentNode) return;
    var path = location.pathname, qs = [];
    ix.docs.forEach(function (doc) { if (doc.r[0] === "q" && doc.pg[1] === path && qs.length < 3 && /\?\s*$/.test(doc.r[2])) qs.push(doc.r[2]); });
    if (qs.length < 2) return;
    var fresh = helloBox(qs.concat(T.chips.slice(1, 2)), T.here);
    hello.replaceWith(fresh); hello = fresh;
  }
  function open() {
    opened = true;
    panel.hidden = false;
    wrap.classList.add("as-on", "as-used");
    fab.setAttribute("aria-expanded", "true");
    fab.setAttribute("aria-label", T.close);
    place();
    load(LANG).then(pageChips, function () { /* reported when a question is asked */ });
    if (hist.length) log.scrollTop = log.scrollHeight;
    setTimeout(function () { input.focus(); }, 30);
  }
  function close(refocus) {
    opened = false;
    panel.hidden = true;
    wrap.classList.remove("as-on");
    fab.setAttribute("aria-expanded", "false");
    fab.setAttribute("aria-label", T.fab);
    place();
    if (refocus) fab.focus();
  }
  function clear() {
    hist = []; asked = {};
    try { sessionStorage.removeItem(STORE); } catch (e) { /* storage blocked */ }
    while (log.firstChild) log.removeChild(log.firstChild);
    hello = helloBox();
    log.appendChild(hello);
    clearBtn.hidden = true;
    load(LANG).then(pageChips, function () {});
    input.focus();
  }
  function save() {
    hist = hist.slice(-6);
    try { sessionStorage.setItem(STORE, JSON.stringify({ lang: LANG, h: hist })); } catch (e) { /* storage blocked or full */ }
  }
  function restore() {
    var s = null;
    try { s = JSON.parse(sessionStorage.getItem(STORE) || "null"); } catch (e) { s = null; }
    if (!s || !Array.isArray(s.h)) return;
    s.h.forEach(function (it) {
      try {
        if (!it || typeof it.q !== "string" || !it.m) return;
        var box = render(it.m);                            // throws on a damaged record: skip it
        asked[norm(it.q)] = 1;
        log.appendChild(mineBox(it.q));
        log.appendChild(box);
        hist.push(it);
      } catch (e) { /* skip */ }
    });
    clearBtn.hidden = !hist.length;
  }
  function scrollTo(node) { log.scrollTop = Math.max(0, node.offsetTop - 8); }
  function safe(u) { return typeof u === "string" && u.charAt(0) === "/" && u.charAt(1) !== "/" ? u : "/"; }   // same-site paths only
  function linkList(items) {
    var ul = el("ul", "as-links");
    (items || []).forEach(function (l) {
      var li = el("li"), a = el("a");
      a.href = safe(l.u);
      a.appendChild(el("span", "as-lt", l.t));
      if (l.s) a.appendChild(el("span", "as-ls", l.s));
      li.appendChild(a); ul.appendChild(li);
    });
    return ul;
  }
  /* the quote with the words of the question marked */
  function quote(text, hl) {
    var q = el("blockquote", "as-quote"), parts = String(text).split(/([A-Za-z0-9À-ɏЀ-ӿ]+)/);
    parts.forEach(function (p, i) {
      if (!p) return;
      var hit = false;
      if (i % 2 && hl && hl.length) { var t = []; tok1(norm(p), 0, t); hit = t.length > 0 && hl.indexOf(t[0]) >= 0; }
      if (hit) q.appendChild(el("mark", "as-hl", p)); else q.appendChild(d.createTextNode(p));
    });
    return q;
  }
  function mineBox(q) {
    var mine = el("div", "as-msg as-me");
    mine.appendChild(el("span", "as-sr", T.you + ": "));
    mine.appendChild(d.createTextNode(q));
    return mine;
  }
  function stamp(lang, at) {
    var t = new Date(at), o = { hour: "2-digit", minute: "2-digit" };
    if (Date.now() - at > 12 * 3600e3) { o.day = "numeric"; o.month = "long"; }
    return t.toLocaleString(LOC[lang] || LOC.en, o);
  }
  function render(m) {
    var box = el("div", "as-msg as-bot"), T2 = TT[m.lang] || T;
    if (m.k === "ans") {
      if (m.fix) box.appendChild(el("p", "as-src as-fix", T2.fixed + " «" + m.fix + "»"));
      if (m.head) box.appendChild(el("p", "as-qh", m.head));
      box.appendChild(quote(m.text, m.hl));
      box.appendChild(el("p", "as-src", T2.from + ": " + m.src));
      if (m.also) {
        var al = el("a", "as-also");
        al.href = safe(m.also.u);
        al.appendChild(el("span", "as-more", T2.also));
        al.appendChild(el("span", "as-also-t", m.also.text));
        al.appendChild(el("span", "as-ls", m.also.src));
        box.appendChild(al);
      }
      box.appendChild(el("p", "as-more", T2.more));
      box.appendChild(linkList(m.links));
    } else if (m.k === "px") {
      var p = m.p, card = el("div", "as-px"), v = el("p", "as-px-v", money(m.lang, p.czk, "czk"));
      card.appendChild(el("p", "as-px-h", T2.coins[m.coin] || m.coin));
      if (typeof p.ch === "number") {
        var ch = el("span", "as-ch " + (p.ch < 0 ? "dn" : "up"), new Intl.NumberFormat(LOC[m.lang] || LOC.en, { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: "always" }).format(p.ch) + " % " + T2.ch);
        v.appendChild(d.createTextNode(" ")); v.appendChild(ch);
      }
      card.appendChild(v);
      card.appendChild(el("p", "as-px-s", money(m.lang, p.eur, "eur") + " · " + money(m.lang, p.usd, "usd")));
      box.appendChild(card);
      box.appendChild(el("p", "as-src", T2.pxsrc + stamp(m.lang, p.at)));
      box.appendChild(linkList(m.links));
    } else if (m.k === "conv") {
      var cc = el("div", "as-px");
      cc.appendChild(el("p", "as-px-v", m.main));
      if (m.sub) cc.appendChild(el("p", "as-px-s", m.sub));
      box.appendChild(cc);
      box.appendChild(el("p", "as-src", T2.pxsrc + stamp(m.lang, m.at)));
      box.appendChild(linkList(m.links));
    } else if (m.k === "pxfail") {
      box.appendChild(el("p", null, T2.pxfail));
      box.appendChild(linkList(m.links));
    } else if (m.k === "say") {
      if (m.fix) box.appendChild(el("p", "as-src as-fix", T2.fixed + " «" + m.fix + "»"));
      box.appendChild(el("p", null, T2[m.id] || T2.hello));
    } else if (m.k === "advice") {
      box.appendChild(el("p", null, T2.advice));
      box.appendChild(linkList(m.links));
    } else {
      box.appendChild(el("p", null, T2.none));
      if (m.maybe && m.maybe.length) { box.appendChild(el("p", "as-more", T2.maybe)); box.appendChild(linkList(m.maybe)); }
      else box.appendChild(linkList(m.fb));
    }
    if (m.fu && m.fu.length) box.appendChild(chipRow(m.fu, m.k === "say" ? "" : T2.fu));
    return box;
  }
  function ask(q) {
    q = String(q || "").trim();
    if (!q || busy) return;
    busy = true;
    input.value = "";
    var mine = mineBox(q);
    log.appendChild(mine);
    var think = el("div", "as-msg as-bot as-think");
    var dots = el("span", "as-dots"); dots.setAttribute("aria-hidden", "true");
    dots.appendChild(el("i")); dots.appendChild(el("i")); dots.appendChild(el("i"));
    think.appendChild(dots); think.appendChild(el("span", "as-sr", T.think));
    log.appendChild(think);
    scrollTo(mine);
    asked[norm(q)] = 1;
    var lang = /[Ѐ-ӿ]/.test(q) ? "ru" : LANG;  // a Cyrillic question gets Russian pages
    var wait = new Promise(function (ok) { setTimeout(ok, Math.min(650, 250 + q.length * 10)); });
    Promise.all([load(lang).then(function (ix) { return respond(ix, q); }), wait]).then(function (v) {
      var m = v[0], box = render(m);
      think.replaceWith(box);
      scrollTo(mine);
      hist.push({ q: q, m: m });
      save();
      clearBtn.hidden = false;
      // usage count only: the kind of answer, never the question text
      if (typeof window.gtag === "function") window.gtag("event", "assist_ask", { result: m.k });
    }, function () {
      var box = el("div", "as-msg as-bot", null);
      box.appendChild(el("p", null, T.err));
      think.replaceWith(box);
    }).then(function () { busy = false; });
  }

  // exposed for tests only: window.__ccAssist.answer("question") -> Promise of the answer model
  window.__ccAssist = { answer: function (q, lang) { return load(lang || (/[Ѐ-ӿ]/.test(q) ? "ru" : LANG)).then(function (ix) { return respond(ix, q); }); }, intent: intent };
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", build); else build();
})();
