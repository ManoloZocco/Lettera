import { describe, expect, it } from "vitest";
import { findText, onStage, until } from "./wait";

describe("le attese delle scene", () => {
  it("finiscono appena la condizione è vera", async () => {
    onStage(new AbortController().signal);
    let ready = false;
    setTimeout(() => (ready = true), 20);
    await until(() => ready, 2000);
    expect(ready).toBe(true);
  });

  it("si fermano appena la scena viene interrotta, senza aspettare il tempo massimo", async () => {
    const controller = new AbortController();
    onStage(controller.signal);
    const started = Date.now();
    setTimeout(() => controller.abort(), 20);
    await expect(until(() => false, 5000)).rejects.toMatchObject({ name: "AbortError" });
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it("trovano un elemento per il suo testo", async () => {
    onStage(new AbortController().signal);
    document.body.innerHTML = `<button>Uno</button><button>Suoni</button>`;
    expect((await findText("button", "Suoni", { exact: true })).textContent).toBe("Suoni");
  });
});
