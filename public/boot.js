// Runs in <head>, before the stylesheet and before any app code. It gives the
// first frame the theme of the last session instead of the light default
// (written by applyTheme in src/hooks/useTheme.ts, under the key in
// src/lib/theme-boot.ts).
(function () {
  var root = document.documentElement;
  var saved = null;
  try {
    saved = JSON.parse(localStorage.getItem("lettera.boot.theme") || "null");
  } catch (e) {
    saved = null;
  }
  var theme = saved && typeof saved.theme === "string" ? saved.theme : null;
  if (!theme || saved.followsSystem) {
    var dark = !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    theme = dark ? "dark" : "light";
  }
  root.setAttribute("data-theme", theme);
  if (saved && saved.primary) {
    root.style.setProperty("--primary", saved.primary);
    if (saved.primaryForeground) root.style.setProperty("--primary-foreground", saved.primaryForeground);
  }
})();
