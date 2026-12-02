/* SwapMe page motion: scroll reveals, pausing the stage when it is off screen, pointer parallax.
   No libraries. Everything here is an enhancement: without it the page is fully visible and static. */
(function () {
  "use strict";
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var stage = document.querySelector(".sm-stage");
  var prose = document.querySelector(".sm-page .prose");
  var hasIO = "IntersectionObserver" in window;

  // 1. Scroll reveal. Only blocks that start below the fold are hidden, so nothing flashes on load.
  if (prose && hasIO && !reduce) {
    var fold = window.innerHeight * 0.92;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        var el = e.target;
        (el._smKids || [el]).forEach(function (k) { k.classList.add("sm-in"); });
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    Array.prototype.forEach.call(prose.children, function (el) {
      if (el.getBoundingClientRect().top < fold) return;
      var kids = null;
      if (el.matches("ol, ul")) kids = el.children;
      else if (el.matches(".table-wrap")) kids = el.querySelectorAll("tr");
      if (kids && kids.length) {
        el._smKids = Array.prototype.slice.call(kids);
        el._smKids.forEach(function (k, i) { k.style.setProperty("--i", i); k.classList.add("sm-rv"); });
      } else {
        el.classList.add("sm-rv");
      }
      io.observe(el);
    });
  }

  if (!stage) return;

  // 2. Stop the loops while the stage is off screen.
  if (hasIO) {
    new IntersectionObserver(function (entries) {
      stage.classList.toggle("sm-paused", !entries[0].isIntersecting);
    }, { threshold: 0 }).observe(stage);
  }

  // 3. Pointer parallax: mouse only, never on touch, never with reduced motion.
  if (reduce || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  var layers = [
    { el: stage.querySelector(".sm-hero"), depth: 14, tilt: 5 },
    { el: stage.querySelector(".sm-copy"), depth: -5, tilt: 0 },
    { el: stage.querySelector(".sm-bg"), depth: -9, tilt: 0 }
  ].filter(function (l) { return l.el; });
  var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
  function frame() {
    cx += (tx - cx) * 0.09;
    cy += (ty - cy) * 0.09;
    layers.forEach(function (l) {
      l.el.style.transform = "translate3d(" + (cx * l.depth).toFixed(2) + "px," + (cy * l.depth * 0.6).toFixed(2) + "px,0)" +
        (l.tilt ? " rotate(" + (cx * l.tilt * 0.2).toFixed(3) + "deg)" : "");
    });
    if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) raf = requestAnimationFrame(frame);
    else raf = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  stage.addEventListener("pointermove", function (e) {
    var r = stage.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
    ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    kick();
  });
  stage.addEventListener("pointerleave", function () { tx = 0; ty = 0; kick(); });
})();
