/* Story themes (story_page.py): cloud/secret switch, bits-to-words replay, rent and brute-force calculators. No network, no storage. */
(function () {
  "use strict";
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  var LOC = { ru: "ru-RU", cs: "cs-CZ", en: "en-GB" };

  // ---- cipher: cloud chat / secret chat
  $$('[data-stage="cipher"]').forEach(function (st) {
    $$("[data-mode-btn]", st).forEach(function (b) {
      b.addEventListener("click", function () {
        st.setAttribute("data-mode", b.getAttribute("data-mode-btn"));
        $$("[data-mode-btn]", st).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      });
    });
  });

  // ---- seed: bits flip to words; other test vectors; replay
  $$('[data-stage="seed"]').forEach(function (st) {
    var list = $(".st-words", st), cells = $$("li", list);
    function play() {
      list.classList.add("is-reset");
      list.classList.remove("is-words");
      void list.offsetWidth;                       // restart from the bits
      list.classList.remove("is-reset");
      setTimeout(function () { list.classList.add("is-words"); }, 650);
    }
    $$("[data-vec]", st).forEach(function (b) {
      b.addEventListener("click", function () {
        var bits = b.getAttribute("data-bits").split(" "), words = b.getAttribute("data-words").split(" ");
        cells.forEach(function (li, i) {
          var bb = $(".st-bits", li);
          bb.textContent = "";
          if (i < 11) bb.textContent = bits[i];
          else { bb.appendChild(document.createTextNode(bits[i].slice(0, 7))); var s = document.createElement("b"); s.textContent = bits[i].slice(7); bb.appendChild(s); }
          $(".st-word", li).textContent = words[i];
        });
        $$("[data-vec]", st).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        play();
      });
    });
    var again = $("[data-again]", st);
    if (again) again.addEventListener("click", play);
    if ("IntersectionObserver" in window) {         // first play when the stage is on screen
      list.classList.add("is-reset"); list.classList.remove("is-words"); void list.offsetWidth; list.classList.remove("is-reset");
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { io.disconnect(); setTimeout(function () { list.classList.add("is-words"); }, 700); }
      }, { threshold: 0.5 });
      io.observe(list);
    }
  });

  // ---- scam: the thief peeks over the first warning box when it scrolls into view
  if (document.body.classList.contains("st-scam")) {
    var note = document.querySelector(".prose blockquote, .prose h2:nth-of-type(2)");
    if (note) {
      var im = document.createElement("img");
      im.className = "st-peek"; im.alt = ""; im.width = 357; im.height = 503; im.loading = "lazy"; im.src = "/assets/img/st-thief-peek.webp";
      note.classList.add("has-peek"); note.appendChild(im);
      if ("IntersectionObserver" in window) {
        var po = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { po.disconnect(); note.classList.add("is-in"); } }, { threshold: 0.6 });
        po.observe(note);
      } else note.classList.add("is-in");
    }
  }

  // ---- homes: money needed to move in
  $$("[data-rent]").forEach(function (box) {
    var nf = new Intl.NumberFormat(LOC[box.getAttribute("data-lang")] || "en-GB", { maximumFractionDigits: 0 });
    var rentIn = $("[data-rent-in]", box), dep = $("[data-rent-dep]", box), com = $("[data-rent-com]", box);
    function money(v) { return nf.format(v) + " Kč"; }
    function out(k, v) { $('[data-o="' + k + '"]', box).textContent = v; }
    function calc() {
      var r = Math.max(0, Math.min(500000, Math.round(Number(rentIn.value) || 0)));
      var d = r * Number(dep.value), c = com.checked ? r : 0;
      out("rent", money(r)); out("dep", money(d)); out("com", money(c)); out("sum", money(r + d + c));
    }
    [rentIn, dep, com].forEach(function (el) { el.addEventListener("input", calc); el.addEventListener("change", calc); });
    calc();
  });

  // ---- seed: years to try half of the 2^128 phrases
  var SUP = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
  function sup(n) { return String(n).split("").map(function (c) { return SUP[c]; }).join(""); }
  $$("[data-brute]").forEach(function (box) {
    var loc = LOC[box.getAttribute("data-lang")] || "en-GB";
    var names = box.getAttribute("data-names").split("|"), times = box.getAttribute("data-times");
    var nf = new Intl.NumberFormat(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    var range = $("[data-brute-in]", box);
    function sci(v) {
      var e = Math.floor(Math.log10(v)), m = v / Math.pow(10, e);
      if (Number(m.toFixed(1)) >= 10) { m = 1; e += 1; }
      return nf.format(m) + " × 10" + sup(e);
    }
    function calc() {
      var exp = Number(range.value);
      var years = Math.pow(2, 127) / Math.pow(10, exp) / 31557600;
      $('[data-o="rate"]', box).textContent = "10" + sup(exp) + " (" + names[(exp - 6) / 3] + ")";
      $('[data-o="years"]', box).textContent = sci(years);
      $('[data-o="uni"]', box).textContent = sci(years / 1.38e10) + " " + times;
    }
    range.addEventListener("input", calc);
    calc();
  });
})();
