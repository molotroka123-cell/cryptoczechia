/* theme: btc (see assets/btc.css). Progressive enhancement, no network, no storage: coin parallax, reveal on scroll, block chain linking.
   The reading progress bar is the site's own (site.js), only recoloured in btc.css. */
(function () {
  "use strict";
  var d = document, w = window;
  var reduce = w.matchMedia && w.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function $$(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  var raf = w.requestAnimationFrame || function (f) { return setTimeout(f, 16); };

  // (a) parallax: each coin travels up by scrollY * k and wraps below the screen when it leaves at the top (the wrap happens off-screen)
  var coins = $$(".bt-c");
  if (coins.length && !reduce) {
    var vh = w.innerHeight, ticking = false;
    var place = function () {
      ticking = false;
      var y = w.pageYOffset || 0;
      coins.forEach(function (c) {
        var s = +c.getAttribute("data-s"), k = +c.getAttribute("data-k"), y0 = +c.getAttribute("data-y") * vh / 100, span = vh + 2 * s;
        var ty = (((y0 - y * k) % span) + span) % span - s - y0;   // CSS top is y0 already, so move relative to it
        c.style.transform = "translate3d(0," + ty.toFixed(1) + "px,0)";
      });
    };
    w.addEventListener("scroll", function () { if (!ticking) { ticking = true; raf(place); } }, { passive: true });
    w.addEventListener("resize", function () { vh = w.innerHeight; place(); });
    place();
  }

  // (b) reveal: headings, key facts, tables, figures fade and rise a little when they enter the viewport
  var chain = d.querySelector(".bt-chain");
  if ("IntersectionObserver" in w) {
    var vhh = w.innerHeight;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    $$(".prose > h2, .prose > h3, .prose > blockquote, .prose > table, .prose > figure").forEach(function (el) {
      if (el.getBoundingClientRect().top < vhh * 0.92) return;   // already on screen at load: no flash
      el.classList.add("bt-r");
      io.observe(el);
    });
  }

  // (d) block chain: the links draw one by one as the strip scrolls up through the screen (all linked at once with reduced motion / no JS)
  if (chain && !reduce) {
    var parts = $$(".bt-blk, .bt-ln", chain), ticking2 = false;
    chain.classList.add("bt-chain-js");
    var link = function () {
      ticking2 = false;
      var r = chain.getBoundingClientRect(), vh2 = w.innerHeight;
      var p = Math.min(1, Math.max(0, (vh2 * 0.92 - r.top) / (vh2 * 0.5)));   // 0 as the strip enters at the bottom, 1 when it is about half way up
      var n = Math.round(p * parts.length);
      parts.forEach(function (el, i) { el.classList.toggle("is-on", i < n); });
    };
    w.addEventListener("scroll", function () { if (!ticking2) { ticking2 = true; raf(link); } }, { passive: true });
    w.addEventListener("resize", link);
    link();
  }
})();
