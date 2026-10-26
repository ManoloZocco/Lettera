// Writes the catalog of the website from scripts/sito/catalogo.json into the
// page, between <!-- catalogo:inizio --> and <!-- catalogo:fine -->:
// `node scripts/sito/catalogo.mjs [../lettera-releases/docs/index.html]`.
// The text of each feature is HTML written by hand (bold, marks, shortcuts as
// [[⌘ K]]); the rest is escaped.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const page = process.argv[2] ?? path.join(here, "../../../lettera-releases/docs/index.html");
const catalog = JSON.parse(readFileSync(path.join(here, "catalogo.json"), "utf8"));

const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// A shortcut is written [[⌘ ⇧ K]], one key per word, and becomes one <kbd> per key.
const keys = (html) =>
  html.replace(/\[\[([^\]]+)\]\]/g, (_, combo) => combo.split(" ").map((key) => `<kbd>${escape(key)}</kbd>`).join(""));
const count = catalog.gruppi.reduce((n, g) => n + g.funzioni.length, 0);

function picture(group) {
  const base = `assets/img/funzioni/${group.foto}`;
  return `
          <figure class="gruppo-foto">
            <picture>
              <source media="(prefers-color-scheme: dark)" srcset="${base}-scuro.jpg">
              <img src="${base}-chiaro.jpg" width="1600" height="1000" loading="lazy" alt="${escape(group.alt)}">
            </picture>
          </figure>`;
}

function feature(f) {
  const more = f.dettagli ? `\n                <span class="funzione-dettagli">${keys(f.dettagli)}</span>` : "";
  return `
            <div class="funzione">
              <dt>${f.nome}</dt>
              <dd>${keys(f.testo)}${more}</dd>
            </div>`;
}

const html = `<!-- catalogo:inizio -->
    <section class="section catalogo" id="funzioni" aria-labelledby="funzioni-titolo">
      <div class="wrap">
        <h2 id="funzioni-titolo" class="section-title">Che cosa sa fare Lettera.</h2>
        <div class="section-intro">
          <p>${catalog.intro.replace("{conteggio}", String(count))}</p>
        </div>
        <nav class="catalogo-indice" aria-label="Gruppi di funzioni">
          <ul role="list">${catalog.gruppi.map((g) => `
            <li><a href="#funzioni-${g.id}">${escape(g.titolo)}</a></li>`).join("")}
          </ul>
        </nav>${catalog.gruppi.map((g) => `

        <section class="gruppo" id="funzioni-${g.id}" aria-labelledby="funzioni-${g.id}-titolo">
          <div class="gruppo-testa">
            <h3 id="funzioni-${g.id}-titolo">${escape(g.titolo)}</h3>
            <p>${g.frase}</p>
          </div>${g.foto ? picture(g) : ""}
          <dl class="funzioni">${g.funzioni.map(feature).join("")}
          </dl>
        </section>`).join("")}
      </div>
    </section>
    <!-- catalogo:fine -->`;

const source = readFileSync(page, "utf8");
const start = source.indexOf("<!-- catalogo:inizio -->");
const end = source.indexOf("<!-- catalogo:fine -->");
if (start < 0 || end < 0) throw new Error(`Mancano i segni del catalogo in ${page}`);
writeFileSync(page, source.slice(0, start) + html + source.slice(end + "<!-- catalogo:fine -->".length));
console.log(`Catalogo: ${catalog.gruppi.length} gruppi, ${count} funzioni.`);
