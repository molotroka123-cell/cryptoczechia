/* 'Overclock the graphics card' mini-game. Hold the button: heat and frames go up, the boss smiles; overheat and it cools down.
   No libraries; the loop runs only while something changes. */
(function () {
  "use strict";
  var root = document.querySelector("[data-gpu]");
  if (!root) return;
  var btn = root.querySelector("[data-gpu-btn]"), tEl = root.querySelector("[data-gpu-temp]"), fEl = root.querySelector("[data-gpu-fps]"),
      bEl = root.querySelector("[data-gpu-best]"), msg = root.querySelector("[data-gpu-msg]"), mouth = root.querySelector(".boss-mouth"),
      fans = root.querySelectorAll(".gpu-fan");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var MIN = 40, MAX = 100, temp = MIN, best = 30, holding = false, lockedUntil = 0, angle = 0, last = 0, running = false;
  try { best = Math.max(30, parseInt(sessionStorage.getItem("cc-gpu-best"), 10) || 30); } catch (e) { /* ignore */ }
  bEl.textContent = best;

  function draw(now) {
    var heat = (temp - MIN) / (MAX - MIN), hot = now < lockedUntil;
    var fps = hot ? 12 : Math.round(30 + heat * 210);
    root.style.setProperty("--heat", heat.toFixed(3));
    tEl.textContent = Math.round(temp); fEl.textContent = fps;
    if (!hot && fps > best) { best = fps; bEl.textContent = best; try { sessionStorage.setItem("cc-gpu-best", String(best)); } catch (e) { /* ignore */ } }
    var curve = hot ? 52 : 62 + heat * 16;            /* frown when overheated, wider smile with heat */
    mouth.setAttribute("d", "M36 62 Q 50 " + curve.toFixed(1) + " 64 62");
    root.classList.toggle("is-hot", hot);
    msg.textContent = hot ? root.getAttribute("data-hot") : "";
    btn.disabled = hot;
  }

  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    var hot = now < lockedUntil;
    if (holding && !hot) temp += 24 * dt; else temp -= (hot ? 26 : 13) * dt;
    if (temp >= MAX) { temp = MAX; lockedUntil = now + 2600; holding = false; btn.classList.remove("is-down"); }
    if (temp < MIN) temp = MIN;
    if (!reduce) {
      angle = (angle + (120 + (temp - MIN) * 26) * dt) % 360;
      for (var i = 0; i < fans.length; i++) fans[i].setAttribute("transform", "rotate(" + angle.toFixed(1) + ")");
    }
    draw(now);
    if (holding || temp > MIN || now < lockedUntil) requestAnimationFrame(frame); else running = false;
  }

  function start() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function down() { if (btn.disabled) return; holding = true; btn.classList.add("is-down"); start(); }
  function up() { holding = false; btn.classList.remove("is-down"); }

  btn.addEventListener("pointerdown", function (e) { e.preventDefault(); down(); });
  ["pointerup", "pointerleave", "pointercancel", "blur"].forEach(function (n) { btn.addEventListener(n, up); });
  btn.addEventListener("keydown", function (e) { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); down(); } });
  btn.addEventListener("keyup", function (e) { if (e.key === " " || e.key === "Enter") up(); });
  btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  draw(0);
})();
