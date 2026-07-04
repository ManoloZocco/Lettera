import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, expect, it } from "vitest";
import { MathBlock } from "./MathBlock";
import { MathInline } from "./MathInline";

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

function paste(ed: Editor, text: string) {
  const clipboardData = {
    getData: (type: string) => (type === "text/plain" ? text : ""),
    types: ["text/plain"],
    files: [] as unknown as FileList,
  };
  const event = new Event("paste", { bubbles: true, cancelable: true });
  Object.defineProperty(event, "clipboardData", { value: clipboardData });
  ed.view.dom.dispatchEvent(event);
}

it("handles the full real-world NotebookLM document without corrupting any node", () => {
  editor = new Editor({
    element: document.createElement("div"),
    extensions: [StarterKit, MathBlock, MathInline],
    content: "<p></p>",
    autofocus: "start",
  });

  const text = `Il calcolo delle emissioni (E) si basa sul prodotto tra il dato di attività e il fattore di emissione: E = AD \\times FE

Metriche del Riscaldamento Globale: GWP e Lifetime

Per confrontare gas serra diversi, si utilizza il Global Warming Potential (GWP), calcolato in base al forzante radiativo (a_x) e al tempo di permanenza del gas in atmosfera (x(t)). L'evoluzione dei valori IPCC (fino all'AR6 del 2021) per un orizzonte temporale di 100 anni (GWP100) è essenziale per la conversione in CO2 equivalente (CO_{2}e):

Modellizzazione della decomposizione anaerobica in discarica tramite il modello di decadimento di primo ordine (IPCC Waste Model): DDOC_m = DDOC_m(0) \\cdot e^{-kt} Il 2019 Refinement ha aggiornato i parametri per la frazione di carbonio organico degradabile (DOC_f).

Assorbimento Forestale (Metodo Gain-Loss): \\Delta C_B = \\Delta C_G - \\Delta C_L Dove \\Delta C_G (Guadagno) considera l'incremento di biomassa (G_{total}, I_v, BCEF_I, R, CF) e \\Delta C_L (Perdita) considera incendi, tagli e disturbi.

Suoli e Land Use Change: Emissioni di N2O da fertilizzazione e variazioni di stock di carbonio dovute alla conversione del suolo (\\Delta C_{CONVERSION}).`;

  paste(editor, text);

  const json = editor.getJSON();
  const serialized = JSON.stringify(json);

  // No node's text content should ever be a lone stray character split off
  // from a larger match (the corruption signature we hit and fixed).
  const mathTexts = (serialized.match(/"type":"(?:mathInline|mathBlock)","content":\[\{"type":"text","text":"([^"]*)"/g) ?? [])
    .map((s) => s.match(/"text":"([^"]*)"$/)?.[1]);

  for (const t of mathTexts) {
    expect(t?.length ?? 0).toBeGreaterThan(1);
  }

  expect(serialized).toContain("E = AD \\\\times FE");
  expect(serialized).toContain("DDOC_m = DDOC_m(0) \\\\cdot e^{-kt}");
  expect(serialized).toContain("\\\\Delta C_B = \\\\Delta C_G - \\\\Delta C_L");
  expect(serialized).toContain("(CO_{2}e)");
  expect(serialized).toContain("(\\\\Delta C_{CONVERSION})");

  // The three full equations (E = AD × FE, DDOC_m = ..., ΔC_B = ...) should
  // each have been promoted to their own mathBlock, splitting the
  // surrounding prose into separate paragraphs.
  const blockCount = (serialized.match(/"type":"mathBlock"/g) ?? []).length;
  expect(blockCount).toBe(3);
});
