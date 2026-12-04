/* Day/night theme by the visitor's local time: light 07:00-18:59, dark otherwise. Runs before paint (no flash). */
(function () { var h = new Date().getHours(); document.documentElement.setAttribute("data-theme", h >= 7 && h < 19 ? "light" : "dark"); })();
/* Full stylesheets load without blocking the first paint (critical CSS is inline): <link media="print" data-css-async> becomes media="all" once loaded. */
(function () { var l = document.querySelectorAll("link[data-css-async]"), i; function on(e) { e.media = "all"; } for (i = 0; i < l.length; i++) { if (l[i].sheet) on(l[i]); else l[i].addEventListener("load", function () { on(this); }); } })();
