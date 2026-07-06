import { beforeEach, describe, expect, it } from "vitest";
import { useAppStore } from "../src/stores/app-store";

describe("Spacing settings", () => {
  beforeEach(() => {
    useAppStore.setState(useAppStore.getInitialState());
  });

  it("defaults all four spacing settings to normal", () => {
    const { settings } = useAppStore.getState();
    expect(settings.headingSpacing).toBe("normal");
    expect(settings.paragraphSpacing).toBe("normal");
    expect(settings.listSpacing).toBe("normal");
    expect(settings.listItemSpacing).toBe("normal");
  });

  it("sets heading spacing", () => {
    useAppStore.getState().setHeadingSpacing("compact");
    expect(useAppStore.getState().settings.headingSpacing).toBe("compact");
  });

  it("sets paragraph spacing", () => {
    useAppStore.getState().setParagraphSpacing("airy");
    expect(useAppStore.getState().settings.paragraphSpacing).toBe("airy");
  });

  it("sets list spacing", () => {
    useAppStore.getState().setListSpacing("airy");
    expect(useAppStore.getState().settings.listSpacing).toBe("airy");
  });

  it("sets list item spacing", () => {
    useAppStore.getState().setListItemSpacing("compact");
    expect(useAppStore.getState().settings.listItemSpacing).toBe("compact");
  });
});
