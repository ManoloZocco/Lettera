import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { createDirector, createStage, type DemoMessage, type Scene, type SceneName, type Stage } from "./director";

const tick = () => new Promise((r) => setTimeout(r, 0));

/** A scene that waits until it is stopped, recording how it ended. */
function waitingScene(log: string[], name: string): Scene {
  return async (stage) => {
    log.push(`${name}:inizio`);
    try {
      await stage.wait(10_000);
      log.push(`${name}:fine`);
    } catch (err) {
      log.push(`${name}:${(err as Error).name}`);
      throw err;
    }
  };
}

describe("il regista", () => {
  let posted: DemoMessage[];
  let log: string[];

  beforeEach(() => {
    posted = [];
    log = [];
  });

  /** What the director told the page, without the start of each scene. */
  const notStarts = () => posted.filter((m) => m.lettera !== "via");

  function director(scenes: Partial<Record<SceneName, Scene>>) {
    return createDirector({
      scenes,
      reset: async (name) => void log.push(`reset:${name}`),
      post: (message) => posted.push(message),
      origin: "https://manolozocco.github.io",
      stage: (signal) => createStage({ signal, getView: () => null, reducedMotion: false }),
    });
  }

  it("recita la scena chiesta da una pagina della stessa origine, dopo aver rimesso lo stato pulito", async () => {
    const d = director({ forma: async () => void log.push("forma") });
    await d.receive({ origin: "https://manolozocco.github.io", data: { lettera: "scena", nome: "forma" } });
    expect(log).toEqual(["reset:forma", "forma"]);
    expect(posted).toContainEqual({ lettera: "fine", nome: "forma" });
  });

  it("dice alla pagina quando la scena parte, dopo lo stato pulito e prima della fine", async () => {
    const d = director({ forma: async () => void log.push(`forma dopo ${posted.length} messaggi`) });
    await d.receive({ origin: "https://manolozocco.github.io", data: { lettera: "scena", nome: "forma" } });
    expect(posted).toEqual([{ lettera: "via", nome: "forma" }, { lettera: "fine", nome: "forma" }]);
    expect(log).toEqual(["reset:forma", "forma dopo 1 messaggi"]);
  });

  it("ignora i messaggi di un'altra origine", async () => {
    const d = director({ forma: async () => void log.push("forma") });
    await d.receive({ origin: "https://altro.example", data: { lettera: "scena", nome: "forma" } });
    expect(log).toEqual([]);
  });

  it("ignora le scene che non conosce", async () => {
    const d = director({});
    await d.receive({ origin: "https://manolozocco.github.io", data: { lettera: "scena", nome: "boh" } });
    expect(log).toEqual([]);
  });

  it("interrompe la scena in corso quando ne arriva un'altra", async () => {
    const d = director({ forma: waitingScene(log, "forma"), blocchi: async () => void log.push("blocchi") });
    const first = d.receive({ origin: "https://manolozocco.github.io", data: { lettera: "scena", nome: "forma" } });
    await tick();
    await d.receive({ origin: "https://manolozocco.github.io", data: { lettera: "scena", nome: "blocchi" } });
    await first;
    expect(log).toEqual(["reset:forma", "forma:inizio", "forma:AbortError", "reset:blocchi", "blocchi"]);
    expect(posted).not.toContainEqual({ lettera: "fine", nome: "forma" });
  });

  it("si ferma e passa il controllo quando il visitatore tocca la finestra", async () => {
    const d = director({ forma: waitingScene(log, "forma") });
    const running = d.receive({ origin: "https://manolozocco.github.io", data: { lettera: "scena", nome: "forma" } });
    await tick();
    d.takeOver();
    await running;
    expect(log).toContain("forma:AbortError");
    expect(posted).toContainEqual({ lettera: "controllo" });
  });

  /** A scene stuck in a step that does not listen to the stop, like waiting for the app. */
  const deafScene = (name: string): Scene => async () => {
    log.push(`${name}:inizio`);
    await new Promise((r) => setTimeout(r, 30));
    log.push(`${name}:fine`);
  };
  const ask = (d: ReturnType<typeof director>, nome: SceneName) =>
    d.receive({ origin: "https://manolozocco.github.io", data: { lettera: "scena", nome } });

  it("quando le richieste arrivano a raffica recita solo l'ultima", async () => {
    const d = director({
      forma: deafScene("forma"),
      blocchi: async () => void log.push("blocchi"),
      formule: async () => void log.push("formule"),
      diviso: async () => void log.push("diviso"),
    });
    const all = [ask(d, "forma")];
    await tick();
    all.push(ask(d, "blocchi"), ask(d, "formule"), ask(d, "diviso"));
    await Promise.all(all);
    expect(log).toEqual(["reset:forma", "forma:inizio", "forma:fine", "reset:diviso", "diviso"]);
    expect(notStarts()).toEqual([{ lettera: "fine", nome: "diviso" }]);
  });

  it("si ferma senza passare il controllo quando la pagina lo chiede", async () => {
    const d = director({ forma: waitingScene(log, "forma") });
    const running = ask(d, "forma");
    await tick();
    await d.receive({ origin: "https://manolozocco.github.io", data: { lettera: "ferma" } });
    await running;
    expect(log).toContain("forma:AbortError");
    expect(notStarts()).toEqual([]);
  });

  it("un clic mentre la scena di prima si chiude ferma anche quella che aspettava", async () => {
    const d = director({ forma: deafScene("forma"), blocchi: async () => void log.push("blocchi") });
    const all = [ask(d, "forma")];
    await tick();
    all.push(ask(d, "blocchi"));
    d.takeOver();
    await Promise.all(all);
    expect(log).not.toContain("blocchi");
    expect(notStarts()).toEqual([{ lettera: "controllo" }]);
  });
});

describe("la scena", () => {
  let editor: Editor;

  beforeEach(() => {
    editor = new Editor({ element: document.createElement("div"), extensions: [StarterKit], content: "<p></p>" });
    editor.commands.focus("start");
  });
  afterEach(() => editor.destroy());

  function stage(signal = new AbortController().signal, reducedMotion = true): Stage {
    return createStage({ signal, getView: () => editor.view, reducedMotion });
  }

  it("scrive come la tastiera, così le regole del Markdown scattano", async () => {
    await stage().type("## Titolo");
    // TipTap keeps an empty paragraph after a heading at the end of the document.
    expect(editor.getHTML()).toMatch(/^<h2>Titolo<\/h2>/);
  });

  it("con il movimento ridotto non aspetta", async () => {
    vi.useFakeTimers();
    await stage(undefined, true).wait(5000);
    vi.useRealTimers();
  });

  it("prima di indicare qualcosa fuori vista scorre il riquadro che lo contiene", async () => {
    const box = document.createElement("div");
    box.style.overflowY = "auto";
    const button = document.createElement("button");
    box.append(button);
    document.body.append(box);
    // jsdom has no layout: the box shows 300px, the button is 200px below them.
    let scrollTop = 0;
    Object.defineProperty(box, "scrollTop", { get: () => scrollTop, set: (v: number) => (scrollTop = v) });
    vi.spyOn(box, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 400, 300));
    vi.spyOn(button, "getBoundingClientRect").mockImplementation(() => new DOMRect(10, 480 - scrollTop, 100, 20));
    await stage().click(button);
    expect(button.getBoundingClientRect().bottom).toBeLessThanOrEqual(300);
    box.remove();
  });

  it("smette di scrivere quando la scena viene interrotta", async () => {
    const controller = new AbortController();
    const s = stage(controller.signal, false);
    const typing = s.type("Una frase lunga che non finisce");
    controller.abort();
    await expect(typing).rejects.toMatchObject({ name: "AbortError" });
    expect(editor.getText().length).toBeLessThan("Una frase lunga che non finisce".length);
  });
});
