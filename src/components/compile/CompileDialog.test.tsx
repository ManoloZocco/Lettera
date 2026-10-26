import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { CompileDialog } from "./CompileDialog";
import { useAppStore } from "../../stores/app-store";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock i18next
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (_key: string, fallback: string) => fallback,
  }),
  initReactI18next: {
    type: "3rdParty",
    init: () => {},
  },
}));

// Mock tauri functions
const compileProjectToPdfMock = vi.fn().mockResolvedValue("/fake/path/preview.pdf");
vi.mock("../../lib/tauri", () => ({
  compileProjectToPdf: (...args: unknown[]) => compileProjectToPdfMock(...args),
  pdfEngineAvailable: vi.fn().mockResolvedValue(true),
  registerTrustedScope: vi.fn().mockResolvedValue(undefined),
  fileExists: vi.fn().mockResolvedValue(true),
}));

// Mock compile functions
vi.mock("../../lib/compile", () => ({
  flattenBinderTree: vi.fn().mockReturnValue([{ id: "1", type: "file", title: "Test Doc", path: "test.md" }]),
  loadCompileDocuments: vi.fn().mockResolvedValue([
    { id: "1", title: "Test Doc", html: "<p>Test</p>", markdown: "Test", wordCount: 1, path: "", missing: false }
  ]),
  buildCompiledHtml: vi.fn().mockReturnValue("<p>Test</p>"),
  buildCompiledHtmlPage: vi.fn().mockReturnValue("<html><p>Test</p></html>"),
  buildCompiledMarkdown: vi.fn().mockReturnValue("Test"),
  preparePdfDocuments: vi.fn(async (docs: unknown[]) => docs),
}));

describe("CompileDialog Integration", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  beforeEach(() => {
    vi.useFakeTimers();
    compileProjectToPdfMock.mockClear();

    useAppStore.setState({
      compileDialogOpen: true,
      activeProjectDir: "/fake/dir",
      projectManifest: {
        binderVersion: "1.0",
        title: "Test Project",
        tree: [{ id: "1", type: "file", title: "Test Doc", path: "test.md" }],
        compileConfig: {
          separator: "pageBreak",
          autoHeading: true,
          headingLevel: 1,
          fontFamily: "Literata",
          fontSizePt: 11,
          lineSpacing: "onePointFive",
          margins: "normal",
          pageNumbers: true,
          pageNumberPosition: "bottomCenter",
          selectedDocIds: ["1"],
          docOrder: ["1"],
          variables: {},
        },
      },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    if (root) {
      act(() => {
        root?.unmount();
      });
    }
    container?.remove();
    root = null;
    container = null;
  });

  it("should compile PDF via tauri on config change after debounce", async () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root?.render(<CompileDialog />);
    });

    // Wait for documents to load and dialog to render fully
    await act(async () => {
      await Promise.resolve(); // Flush loadCompileDocuments promise
    });

    // Initially compilation is triggered. Wait for the debounce timer (750ms) to fire.
    expect(compileProjectToPdfMock).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(800);
    });

    // Now it should have been called
    expect(compileProjectToPdfMock).toHaveBeenCalledTimes(1);
    expect(compileProjectToPdfMock).toHaveBeenCalledWith(
      [
        { id: "1", title: "Test Doc", html: "<p>Test</p>", markdown: "Test", wordCount: 1, path: "", missing: false }
      ],
      expect.objectContaining({
        fontFamily: "Literata",
      })
    );
  });
});
