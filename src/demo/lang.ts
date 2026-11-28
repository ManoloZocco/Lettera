/**
 * The language of the demo: Italian, as on the website, or English with
 * `?lang=en` in the address (the English README's pictures are taken so).
 */
export type DemoLang = "it" | "en";

export const DEMO_LANG: DemoLang = new URLSearchParams(location.search).get("lang") === "en" ? "en" : "it";
