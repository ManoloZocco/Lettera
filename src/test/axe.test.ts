import { describe, expect, it } from "vitest";
import { axeViolations } from "./axe";

describe("axeViolations", () => {
  it("reports a control with no name, so a clean result means something", async () => {
    const host = document.createElement("div");
    host.innerHTML = '<button type="button"></button><input type="text">';
    document.body.appendChild(host);
    const found = await axeViolations(host);
    host.remove();
    expect(found.some((line) => line.startsWith("button-name"))).toBe(true);
    expect(found.some((line) => line.startsWith("label"))).toBe(true);
  });
});
