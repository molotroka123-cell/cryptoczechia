/* Day/night theme by the visitor's local time: light 07:00-18:59, dark otherwise. Runs before paint (no flash). */
(function () { var h = new Date().getHours(); document.documentElement.setAttribute("data-theme", h >= 7 && h < 19 ? "light" : "dark"); })();
