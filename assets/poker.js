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
  var ticking = false;
  function frame() {
    ticking = false;
    var y = window.scrollY, p = Math.min(1, y / 700);
    sharp.style.opacity = (1 - p * 0.85).toFixed(3);
    soft.style.opacity = (p * 0.9).toFixed(3);
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
  frame();
})();

/* Closable SwapMe banner: collapses smoothly; stays closed for this browser session. */
(function () {
  "use strict";
  var bn = document.querySelector("[data-sm-bn]");
  if (!bn) return;
  var closed = false;
  try { closed = sessionStorage.getItem("cc-sm-bn") === "1"; } catch (e) { /* ignore */ }
  if (closed) { bn.hidden = true; return; }
  bn.querySelector(".bn-x").addEventListener("click", function () {
    bn.classList.add("is-closed");
    try { sessionStorage.setItem("cc-sm-bn", "1"); } catch (e) { /* ignore */ }
    setTimeout(function () { bn.hidden = true; }, 500);
  });
})();

