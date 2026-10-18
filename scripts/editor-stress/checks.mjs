// Expectations for docs/test-documents/editor-stress.md, evaluated on the
// editor's live DOM. Three kinds of check:
//   { selector, text?, count? | min? }  elements matching a CSS selector
//                                       (and containing `text`)
//   { marks: [...tags], text }          some text node containing `text` sits
//                                       inside all these inline elements,
//                                       in any nesting order
//   { contains }                        the visible text includes this string
//   { selector, style: [prop, value],   every matching element (or its
//     pseudo? }                         ::before/::after) has this computed
//                                       style; at least one must match
// Keep them in the order of the document's sections.

const TASK = 'ul[data-type="taskList"] > li';

export const CHECKS = [
  // 1. Inline marks one at a time
  { name: "1 grassetto", selector: "p strong", text: "grassetto" },
  { name: "1 corsivo", selector: "p em", text: "corsivo" },
  { name: "1 sottolineato", selector: "p u", text: "sottolineato" },
  { name: "1 barrato", selector: "p s", text: "barrato" },
  { name: "1 evidenziato", selector: "p mark", text: "evidenziato" },
  { name: "1 codice", selector: "p code", text: "codice in linea" },
  { name: "1 apice", selector: "p sup", text: "2" },
  { name: "1 pedice", selector: "p sub", text: "2" },
  { name: "1 collegamento", selector: 'a[href="https://example.com"]', text: "collegamento" },

  // 2. Combined inline marks
  { name: "2 corsivo nel grassetto", marks: ["strong", "em"], text: "corsivo interno" },
  { name: "2 grassetto nel corsivo", marks: ["em", "strong"], text: "grassetto interno" },
  { name: "2 grassetto e corsivo", marks: ["strong", "em"], text: "grassetto e corsivo" },
  { name: "2 barrato e grassetto", marks: ["s", "strong"], text: "barrato e grassetto" },
  { name: "2 evidenziato e grassetto", marks: ["mark", "strong"], text: "evidenziato e grassetto" },
  { name: "2 corsivo nell'evidenziato", marks: ["mark", "em"], text: "con corsivo" },
  { name: "2 evidenziato non spezzato", selector: "mark", text: "evidenziato con corsivo dentro", count: 1 },
  { name: "2 codice nel link", marks: ["a", "code"], text: "codice" },
  { name: "2 corsivo nel link", marks: ["a", "em"], text: "corsivo" },
  { name: "2 link nel grassetto", marks: ["a", "strong"], text: "link nel grassetto" },
  { name: "2 sottolineato e grassetto", marks: ["u", "strong"], text: "sottolineato in grassetto" },
  { name: "2 apice nel grassetto", marks: ["sup", "strong"], text: "2" },
  { name: "2 pedice nel grassetto", marks: ["sub", "strong"], text: "2" },

  // 3. Characters that look like syntax
  { name: "3 dollari", contains: "costa 5$ oggi e 10$ domani" },
  { name: "3 asterischi", contains: "2 * 3 * 4 = 24 e *non corsivo*" },
  { name: "3 tilde", contains: "siamo a ~ 30 km" },
  { name: "3 circonflesso", contains: "si scrive a ^ b" },
  { name: "3 uguali doppi", contains: "e fuori a == b" },
  { name: "3 graffe", contains: "{ chiave: valore }" },
  { name: "3 trattini bassi", contains: "nome_file_lungo.txt e snake_case_qualunque" },

  // 4. Headings with formatting
  { name: "4 titoli h2", selector: "h2", count: 18 },
  { name: "4 grassetto nel titolo", selector: "h3 strong", text: "grassetto" },
  { name: "4 corsivo nel titolo", selector: "h3 em", text: "corsivo" },
  { name: "4 codice nel titolo", selector: "h4 code", text: "codice" },
  { name: "4 link nel titolo", selector: 'h4 a[href="https://example.com/titolo"]' },
  { name: "4 formula nel titolo", selector: "h5 .lettera-math-inline .katex" },
  { name: "4 corsivo nel titolo h6", selector: "h6 em", text: "corsivo" },
  { name: "4 h5 e h6 in grassetto", selector: "h5, h6", style: ["font-weight", "600"] },

  // 5. Deeply nested lists
  { name: "5 quinto livello", selector: "ul ul ul ul ul > li", text: "Livello 5" },
  { name: "5 segni al quinto livello", selector: "ul ul ul ul ul > li code", text: "codice" },
  { name: "5 ritorno al quarto livello", selector: "ul ul ul ul > li", text: "Di nuovo livello 4" },

  // 6. Mixed lists
  { name: "6 numerato in puntato in numerato", selector: "ol > li ul > li ol > li", text: "Numerato dentro un puntato" },
  { name: "6 numerato in numerato", selector: "ol > li ol > li", text: "Numerato dentro un numerato" },
  { name: "6 attività in puntato", selector: `ul > li ${TASK}`, text: "Attività annidata da fare" },

  // 7. Nested task lists
  { name: "7 attività al terzo livello", selector: `${TASK} ${TASK} ${TASK}`, text: "Sotto-sotto-attività" },
  { name: "7 sotto-attività spuntata", selector: `${TASK} li[data-checked="true"]`, text: "Sotto-attività completata" },
  { name: "7 seconda attività resta in cima", selector: `${TASK}[data-checked="true"]`, text: "Seconda attività principale" },
  { name: "7 attività di primo livello", selector: `.ProseMirror > ${TASK}`, count: 2 },
  { name: "7 nessun margine sotto le sotto-attività", selector: `${TASK} > div > ul`, style: ["margin-bottom", "0px"] },
  { name: "7 paragrafi delle attività senza margine", selector: `${TASK} > div > p`, style: ["margin-bottom", "0px"] },

  // 8. List items holding several blocks
  { name: "8 due paragrafi nella voce", selector: "li > p + p", text: "secondo paragrafo dentro la stessa voce" },
  { name: "8 codice nella voce", selector: "li pre", text: "annidato" },
  { name: "8 citazione nella voce", selector: "li blockquote", text: "Citazione dentro una voce" },
  { name: "8 formula nella voce", selector: "li .lettera-math-block .katex" },

  // 9. Nested quotes
  { name: "9 terzo livello di citazione", selector: "blockquote blockquote blockquote", text: "Terzo livello" },
  { name: "9 elenco nella citazione", selector: "blockquote ul ul > li", text: "Voce annidata nella citazione" },
  { name: "9 numerato nella citazione", selector: "blockquote ol > li", text: "Numerata due" },
  { name: "9 codice nella citazione", selector: "blockquote pre", text: "dentro una citazione" },
  { name: "9 codice dritto nella citazione", selector: "blockquote pre, blockquote code", style: ["font-style", "normal"] },
  { name: "9 niente virgolette sulle voci", selector: "blockquote li p", style: ["content", "none"], pseudo: "::before" },

  // 10. Callouts with rich content
  { name: "10 riquadri", selector: ".lettera-callout", count: 7 },
  { name: "10 formula nel riquadro", selector: '.lettera-callout[data-callout-type="info"] .lettera-math-inline' },
  { name: "10 titolo del riquadro", selector: '.lettera-callout[data-callout-type="tip"] strong', text: "Titolo del riquadro" },
  { name: "10 due paragrafi nel riquadro", selector: '.lettera-callout[data-callout-type="warning"] > p', count: 2 },
  { name: "10 elenco nel riquadro", selector: ".lettera-callout ul ul > li", text: "Voce annidata nel riquadro" },
  { name: "10 attività nel riquadro", selector: `.lettera-callout ${TASK}`, count: 2 },
  { name: "10 codice nel riquadro", selector: ".lettera-callout pre", text: "nel riquadro" },

  // 11. Tables with formatted cells
  { name: "11 grassetto in cella", selector: "td strong", text: "grassetto" },
  { name: "11 codice in cella", selector: "td code", text: "codice" },
  { name: "11 formula in cella", selector: "td .lettera-math-inline .katex" },
  { name: "11 link in cella", selector: 'td a[href="https://example.com/t"]' },
  { name: "11 barrato in cella", selector: "td s" },
  { name: "11 evidenziato in cella", selector: "td mark" },
  { name: "11 apice e pedice in cella", selector: "td sup, td sub", min: 2 },
  { name: "11 barra verticale in cella", selector: "td", text: "cella con | barra" },
  { name: "11 sottolineato in cella", selector: "td u" },
  { name: "11 variabile in cella", marks: ["td"], text: "{autore}" },
  { name: "11 tre celle nella riga con la barra", selector: "tr:has(> td u) > td", count: 3 },

  // 12. Formulas and diagrams
  { name: "12 formule in linea", selector: ".lettera-math-inline .katex", count: 8 },
  { name: "12 formula su più righe", selector: ".lettera-math-block .katex .mtable" },
  { name: "12 diagramma", selector: ".lettera-mermaid-diagram svg" },
  { name: "12 etichette del diagramma", selector: ".lettera-mermaid-diagram svg", text: "sì" },
  { name: "12 etichette senza margini", selector: ".lettera-mermaid-diagram .edgeLabel p", style: ["margin-bottom", "0px"] },

  // 13. Footnotes in context
  { name: "13 richiami", selector: ".lettera-footnote-ref", count: 4 },
  { name: "13 richiamo in elenco", selector: "li .lettera-footnote-ref" },
  { name: "13 richiamo in citazione", selector: "blockquote .lettera-footnote-ref" },
  { name: "13 richiamo in tabella", selector: "td .lettera-footnote-ref" },
  { name: "13 note", selector: ".lettera-footnote-content", count: 4 },
  { name: "13 grassetto nella nota", selector: ".lettera-footnote-content strong" },
  { name: "13 link nella nota", selector: '.lettera-footnote-content a[href="https://example.com/nota"]' },

  // 14. Columns with nested content
  { name: "14 righe", selector: ".lettera-layout-row", count: 1 },
  { name: "14 colonne", selector: ".lettera-layout-row > .lettera-layout-column", count: 2 },
  { name: "14 titoli nelle colonne", selector: ".lettera-layout-column h3", count: 2 },
  { name: "14 elenco nella colonna", selector: ".lettera-layout-column ul ul > li", text: "Voce annidata nella colonna" },
  { name: "14 citazione nella colonna", selector: ".lettera-layout-column blockquote" },
  { name: "14 riquadro nella colonna", selector: ".lettera-layout-column .lettera-callout" },
  { name: "14 codice nella colonna", selector: ".lettera-layout-column pre", text: "destra" },

  // 15. Code holding syntax
  { name: "15 markdown nel codice", selector: "pre", text: "# Questo non è un titolo" },
  { name: "15 html nel codice", selector: "pre", text: '<div data-type="callout">' },
  { name: "15 simboli nel codice in linea", selector: "p code", text: "**non grassetto**" },
  { name: "15 formula non interpretata", selector: "p code", text: "$non formula$" },

  // 16. Line breaks and rules
  { name: "16 a capo forzato", selector: "p br", min: 1 },
  { name: "16 separatore", selector: "hr", count: 1 },

  // 17. Variables
  // The variable's node view draws the key as a "{key}" chip.
  { name: "17 variabili", contains: "Autore: {autore}, data: {data}" },
  { name: "17 variabile in grassetto", marks: ["strong"], text: "{titolo}" },

  // 18. Long text and scripts
  { name: "18 lingue", contains: "greco αβγ, cinese 你好, arabo مرحبا" },
];

// Markdown syntax that must never reach the visible text (code excluded).
export const MUST_NOT_APPEAR = ["**", "~~", "[!", ":::", "$$", "{{", "](", "[^", "- [ ]", "- [x]", "<u>"];
