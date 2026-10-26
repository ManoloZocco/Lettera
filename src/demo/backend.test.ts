import { describe, expect, it } from "vitest";
import { createBackend, type DemoSeed } from "./backend";

const seed: DemoSeed = {
  files: {
    "/Documenti/Il tram/lettera.json": "{}",
    "/Documenti/Il tram/capitoli/2 La fermata.md": "# La fermata\n\nMarta aspettava.",
    "/Documenti/Il tram/capitoli/1 Lunedì.md": "# Lunedì\n\nIl tram arrivò in ritardo.",
    "/Documenti/Il tram/appunti.md": "Appunti",
  },
  settings: { welcomeSeen: true, themeMode: "paper" },
  thesaurus: async () => ({ cantavamo: { lang: "it", entries: [{ lemma: "cantare", groups: [] }] } }),
};

function call<T>(backend: ReturnType<typeof createBackend>, cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  // As invoke does: a handler that throws becomes a rejection.
  return Promise.resolve().then(() => backend[cmd]!(args)) as Promise<T>;
}

describe("il backend della versione di prova", () => {
  it("elenca una cartella come read_directory: cartelle prima, poi i file, con i figli", async () => {
    const tree = await call<{ name: string; isDirectory: boolean; children?: { name: string }[] }[]>(
      createBackend(seed),
      "read_directory",
      { path: "/Documenti/Il tram" },
    );
    expect(tree.map((e) => e.name)).toEqual(["capitoli", "appunti.md", "lettera.json"]);
    expect(tree[0]!.isDirectory).toBe(true);
    expect(tree[0]!.children!.map((e) => e.name)).toEqual(["1 Lunedì.md", "2 La fermata.md"]);
  });

  it("rifiuta una cartella che non c'è", async () => {
    await expect(call(createBackend(seed), "read_directory", { path: "/altrove" })).rejects.toThrow();
  });

  it("legge come read_text_file e rilegge quello che scrive", async () => {
    const backend = createBackend(seed);
    const path = "/Documenti/Il tram/appunti.md";
    expect(await call(backend, "read_text_file", { path })).toEqual({ text: "Appunti", encoding: "utf-8", bom: false });
    await call(backend, "write_text_file", { path, text: "Nuovi appunti" });
    expect(await call(backend, "read_file", { path })).toBe("Nuovi appunti");
    await call(backend, "atomic_write_file", { path: "/Documenti/Il tram/nuovo.md", content: "Ciao" });
    expect(await call(backend, "file_exists", { path: "/Documenti/Il tram/nuovo.md" })).toBe(true);
  });

  it("rifiuta un file che non c'è", async () => {
    await expect(call(createBackend(seed), "read_file", { path: "/Documenti/manca.md" })).rejects.toThrow();
  });

  it("parte con le impostazioni della prova", async () => {
    expect(await call(createBackend(seed), "load_settings")).toMatchObject({ welcomeSeen: true, themeMode: "paper" });
  });

  it("risponde con il Thesaurus registrato, e senza sinonimi per le altre parole", async () => {
    const backend = createBackend(seed);
    expect(await call(backend, "thesaurus_lookup", { word: "cantavamo", lang: "it" })).toEqual((await seed.thesaurus()).cantavamo);
    expect(await call(backend, "thesaurus_lookup", { word: "zanzara", lang: "it" })).toEqual({ lang: "it", entries: [] });
    // A word at the start of a sentence: the recorded answers are lower case, like the app's lookup.
    expect(await call(backend, "thesaurus_lookup", { word: "Cantavamo", lang: "it" })).toEqual((await seed.thesaurus()).cantavamo);
  });

  it("non condivide i file tra due backend", async () => {
    const a = createBackend(seed);
    await call(a, "write_text_file", { path: "/Documenti/Il tram/appunti.md", text: "cambiato" });
    expect(await call(createBackend(seed), "read_file", { path: "/Documenti/Il tram/appunti.md" })).toBe("Appunti");
  });
  it("dice che la sincronizzazione è spenta, come in un'app mai collegata", async () => {
    expect(await call(createBackend(seed), "sync_status", {})).toEqual({ space_id: null, peer_count: 0, running: false });
  });
});
