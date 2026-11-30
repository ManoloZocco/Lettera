import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const conf = JSON.parse(
  readFileSync(path.resolve(__dirname, "../../src-tauri/tauri.conf.json"), "utf8"),
) as { app: { security: { csp: string } } };

function directive(name: string): string[] {
  const part = conf.app.security.csp
    .split(";")
    .map((d) => d.trim())
    .find((d) => d.startsWith(`${name} `));
  return part ? part.split(/\s+/).slice(1) : [];
}

describe("content security policy", () => {
  // Tauri sends every invoke as a fetch to ipc://localhost (http://ipc.localhost
  // on Windows). Without these sources the first call is refused and Tauri
  // falls back, for the whole session, to the slower postMessage channel.
  it("lets invoke use Tauri's IPC protocol", () => {
    expect(directive("connect-src")).toEqual(expect.arrayContaining(["ipc:", "http://ipc.localhost"]));
  });

  it("still loads scripts only from the app itself", () => {
    expect(directive("script-src")).toEqual(["'self'"]);
  });
});
