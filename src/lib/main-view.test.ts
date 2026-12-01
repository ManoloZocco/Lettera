import { describe, expect, it } from "vitest";
import { mainView } from "./main-view";

describe("mainView", () => {
  it("shows the editor when there is a document", () => {
    expect(mainView({ showEditor: true, sessionRestoring: false, configLoaded: true })).toBe("editor");
  });

  it("shows the start screen when there is none, once the configuration is in", () => {
    expect(mainView({ showEditor: false, sessionRestoring: false, configLoaded: true })).toBe("start");
  });

  // Before the configuration there are no tabs yet, also for whoever starts
  // on a blank sheet: a start screen drawn then would be thrown away a moment
  // later, and as a first view it would drop the keys kept for the editor.
  it("shows nothing until the configuration is loaded", () => {
    expect(mainView({ showEditor: false, sessionRestoring: false, configLoaded: false })).toBe("none");
  });

  it("shows nothing while the last session comes back", () => {
    expect(mainView({ showEditor: false, sessionRestoring: true, configLoaded: true })).toBe("none");
  });
});
