import { describe, expect, it } from "vitest";
import type { BinderManifest } from "@/lib/binder";
import type { WritingStats } from "@/lib/writing-stats";
import { DEMO_CONFIG_DIR } from "../backend";
import { assets, buildSeed, DEMO_PROJECT, DEMO_ROOT, seed } from "./index";

describe("il racconto della prova", () => {
  it("è un progetto i cui capitoli esistono tutti", () => {
    const manifest = JSON.parse(seed.files[`${DEMO_PROJECT}/lettera.json`]!) as BinderManifest;
    expect(manifest.tree).toHaveLength(5);
    for (const item of manifest.tree) expect(seed.files[`${DEMO_PROJECT}/${item.path}`]).toBeDefined();
  });

  it("ha tre versioni del secondo capitolo nella cronologia del vault", () => {
    const versions = Object.keys(seed.files).filter((p) =>
      p.startsWith(`${DEMO_ROOT}/.lettera/history/Il tram delle sette/Capitoli/02 La fermata.md/`),
    );
    expect(versions).toHaveLength(3);
  });

  it("serve l'immagine del terzo capitolo", () => {
    expect(assets[`${DEMO_PROJECT}/Immagini/tram.svg`]).toBeTruthy();
  });

  it("ha trenta giorni di scrittura che finiscono oggi", () => {
    const stats = JSON.parse(seed.files[`${DEMO_CONFIG_DIR}/writing-stats.json`]!) as WritingStats;
    expect(stats.daily).toHaveLength(30);
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    expect(stats.daily[0]!.date).toBe(iso);
  });
});

describe("il Thesaurus della prova", () => {
  it("ha le parole del racconto, «cantavamo» compresa", async () => {
    const answers = await seed.thesaurus();
    for (const word of ["cantavamo", "pioggia", "ritardo", "quaderno"]) expect(answers[word]).toBeDefined();
  });
});

describe("il racconto in inglese (?lang=en)", () => {
  const { seed: en, assets: enAssets } = buildSeed("en");
  const project = "/Documents/The Seven O'Clock Tram";

  it("ha gli stessi capitoli, note, immagine e cronologia del racconto italiano", () => {
    const manifest = JSON.parse(en.files[`${project}/lettera.json`]!) as BinderManifest;
    expect(manifest.tree).toHaveLength(5);
    for (const item of manifest.tree) expect(en.files[`${project}/${item.path}`]).toBeDefined();
    expect(en.files["/Documents/Notes/Characters.md"]).toBeDefined();
    expect(enAssets[`${project}/Images/tram.svg`]).toBeTruthy();
    const versions = Object.keys(en.files).filter((p) =>
      p.startsWith(`/Documents/.lettera/history/The Seven O'Clock Tram/Chapters/02 The Stop.md/`),
    );
    expect(versions).toHaveLength(3);
  });

  it("parla inglese e ha le risposte del thesaurus in inglese", async () => {
    expect(en.settings).toMatchObject({ language: "en", spellcheckLanguage: "en", vaultFolder: "/Documents" });
    expect((await en.thesaurus()).noise).toBeDefined();
  });
});
