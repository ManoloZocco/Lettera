import { afterEach, describe, expect, it } from "vitest";
import { invoke, setDemoBackend } from "./tauri-core";

afterEach(() => setDemoBackend({}));

describe("l'invoke della versione di prova", () => {
  it("risponde con il backend finto ai comandi che conosce", async () => {
    setDemoBackend({ somma: ({ a, b }: { a: number; b: number }) => a + b });
    await expect(invoke<number>("somma", { a: 2, b: 3 })).resolves.toBe(5);
  });

  it("aspetta le risposte asincrone del backend", async () => {
    setDemoBackend({ lento: async () => "fatto" });
    await expect(invoke<string>("lento")).resolves.toBe("fatto");
  });

  it("rifiuta come nella versione web gli altri comandi", async () => {
    setDemoBackend({ somma: () => 0 });
    await expect(invoke("sync_start")).rejects.toBeTruthy();
  });

  it("rifiuta quando il backend finto rifiuta", async () => {
    setDemoBackend({
      rotto: () => {
        throw new Error("Nella prova non c'è");
      },
    });
    await expect(invoke("rotto")).rejects.toThrow("Nella prova non c'è");
  });
});
