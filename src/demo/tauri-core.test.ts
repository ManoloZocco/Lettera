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

describe("i canali della versione di prova", () => {
  it("si creano senza Tauri e consegnano i messaggi che il backend manda", async () => {
    const { Channel } = await import("./tauri-core");
    const received: number[] = [];
    const channel = new Channel<number>();
    channel.onmessage = (n) => received.push(n);
    setDemoBackend({ conta: ({ onProgress }: { onProgress: { onmessage: (n: number) => void } }) => onProgress.onmessage(3) });
    await invoke("conta", { onProgress: channel });
    expect(received).toEqual([3]);
  });
});
