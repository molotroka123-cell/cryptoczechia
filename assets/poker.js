/* Poker theme motion: chips drift with depth and blur as you scroll; body blocks reveal. No libraries. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var bg = document.querySelector(".pk-bg");

  // body reveal: only blocks that start below the fold are hidden
  var prose = document.querySelector(".pk-page .prose");
  if (prose && !reduce && "IntersectionObserver" in window) {
    var fold = window.innerHeight * 0.92;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("pk-in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.1 });
    Array.prototype.forEach.call(prose.children, function (el) {
      if (el.getBoundingClientRect().top < fold) return;
      el.classList.add("pk-rv"); io.observe(el);
    });
  }

  if (!bg || reduce) return;
  var sharp = bg.querySelector(".sharp"), soft = bg.querySelector(".soft");
  var chips = Array.prototype.map.call(bg.querySelectorAll(".pk-b"), function (el, i) {
    var d = el.classList.contains("d1") ? 1 : el.classList.contains("d2") ? 2 : 3;
    return { el: el, r: parseFloat(el.style.getPropertyValue("--r")) || 0, k: [0, 0.32, 0.2, 0.1][d], spin: (i % 2 ? -1 : 1) * (0.03 + d * 0.01) };
  });
  var ticking = false;
  function frame() {
    ticking = false;
    var y = window.scrollY, p = Math.min(1, y / 700);
    sharp.style.opacity = (1 - p * 0.85).toFixed(3);
    soft.style.opacity = (p * 0.9).toFixed(3);
    for (var i = 0; i < chips.length; i++) {
      var c = chips[i];
      c.el.style.transform = "translate3d(0," + (-y * c.k).toFixed(1) + "px,0) rotate(" + (c.r + y * c.spin).toFixed(1) + "deg)";
    }
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
  frame();
})();
