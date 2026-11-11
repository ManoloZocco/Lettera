// KaTeX's stylesheet with its woff2 fonts inside it, for a page drawn outside
// the app (the manuscript PDF, printed by Chrome from a file), which cannot
// reach the app's fonts. Loaded on demand: it weighs about 370 KB. Chrome
// reads woff2, so the woff and ttf alternatives keep their unused addresses.
import css from "katex/dist/katex.min.css?raw";

const fonts: Record<string, string> = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>("/node_modules/katex/dist/fonts/*.woff2", { query: "?inline", import: "default", eager: true }),
  ).map(([path, dataUrl]) => [path.slice(path.lastIndexOf("/") + 1), dataUrl]),
);

export const katexCssWithFonts = css.replace(
  /url\(fonts\/([\w-]+\.woff2)\)/g,
  (address, name: string) => (fonts[name] ? `url(${fonts[name]})` : address),
);
