/* CryptoCzechia — analytics consent (GDPR). Google tag loads ONLY after the visitor accepts. */
(function () {
  "use strict";
  var GTM = "GTM-TDDDXXQN", KEY = "cc-consent";
  var lang = (document.documentElement.lang || "en").slice(0, 2);
  var T = {
    cs: ["Používáme anonymní analytiku (Google Analytics), abychom věděli, které články čtete. Žádná reklama, žádný prodej dat.", "Povolit", "Odmítnout", "Více"],
    en: ["We use anonymous analytics (Google Analytics) to learn which articles you read. No ads tracking, no data selling.", "Allow", "Decline", "More"],
    ru: ["Мы используем анонимную аналитику (Google Analytics), чтобы понимать, какие статьи вы читаете. Без рекламной слежки и продажи данных.", "Разрешить", "Отклонить", "Подробнее"]
  }[lang] || null;
  var PRIV = { cs: "/cs/ochrana-soukromi/", en: "/privacy/", ru: "/ru/konfidencialnost/" }[lang] || "/privacy/";

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* storage unavailable */ } }

  function loadGA() {
    if (window.__ccGA) return;
    window.__ccGA = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("consent", "default", { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
    window.gtag("js", new Date());
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtm.js?id=" + GTM;
    document.head.appendChild(s);
  }

  function banner() {
    if (!T) return;
    var d = document.createElement("div");
    d.className = "consent";
    d.setAttribute("role", "dialog");
    d.setAttribute("aria-live", "polite");
    var p = document.createElement("p");
    p.textContent = T[0] + " ";
    var a = document.createElement("a");
    a.href = PRIV; a.textContent = T[3];
    p.appendChild(a);
    var yes = document.createElement("button");
    yes.type = "button"; yes.className = "btn btn-blue"; yes.textContent = T[1];
    var no = document.createElement("button");
    no.type = "button"; no.className = "btn consent-no"; no.textContent = T[2];
    yes.addEventListener("click", function () { set("granted"); d.remove(); loadGA(); });
    no.addEventListener("click", function () { set("denied"); d.remove(); });
    var b = document.createElement("div");
    b.className = "consent-btns";
    b.appendChild(no); b.appendChild(yes);
    d.appendChild(p); d.appendChild(b);
    document.body.appendChild(d);
  }

  var c = get();
  if (c === "granted") loadGA();
  else if (c !== "denied") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", banner);
    else banner();
  }
})();
