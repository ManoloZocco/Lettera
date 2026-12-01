// Runs in <head>, before the stylesheet and before any app code. It gives the
// first frame the theme of the last session instead of the light default
// (written by applyTheme in src/hooks/useTheme.ts, under the key in
// src/lib/theme-boot.ts), and keeps the keys typed before the editor exists.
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

  // Keys typed before the editor exists would reach an empty page and be
  // lost: keep characters, Enter and Backspace, in order, until the first
  // view takes them (src/lib/early-keys.ts). Shortcuts, navigation and dead
  // keys pass through. Only in the main window, not in Settings.
  if (/[?&]window=/.test(location.search) || window.__letteraTakeEarlyKeys) return;
  var keys = [];
  var keep = function (e) {
    if (e.metaKey || e.ctrlKey || e.isComposing) return;
    var k = e.key;
    if (k === "Enter" || k === "Backspace" || (typeof k === "string" && k.length === 1)) {
      keys.push(k);
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  };
  document.addEventListener("keydown", keep, true);
  window.__letteraTakeEarlyKeys = function () {
    document.removeEventListener("keydown", keep, true);
    return keys.splice(0);
  };
})();
