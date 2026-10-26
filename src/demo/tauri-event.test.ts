import { describe, expect, it } from "vitest";
import { emit, emitTo, listen, once } from "./tauri-event";

describe("gli eventi della versione di prova", () => {
  it("arrivano a chi li ascolta, finché ascolta", async () => {
    const got: unknown[] = [];
    const stop = await listen<number>("conta", (e) => got.push(e.payload));
    await emit("conta", 1);
    await emitTo("main", "conta", 2);
    stop();
    await emit("conta", 3);
    expect(got).toEqual([1, 2]);
  });

  it("con once arrivano una volta sola", async () => {
    const got: unknown[] = [];
    await once<string>("una", (e) => got.push(e.payload));
    await emit("una", "a");
    await emit("una", "b");
    expect(got).toEqual(["a"]);
  });
});
