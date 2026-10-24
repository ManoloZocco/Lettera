import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { CompilePreview } from "./CompilePreview";
import type { CompileConfig } from "@/lib/binder";
import { describe, it, expect, vi, afterEach } from "vitest";

// Mock i18next
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (_key: string, fallback: string) => fallback,
  }),
}));

describe("CompilePreview PDF Integration", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
    }
    container?.remove();
    root = null;
    container = null;
  });

  it("should show blur loader during compilation and render iframe when path is ready", () => {
    const mockDocs = [
      { id: "1", title: "Test", html: "<p>Test</p>", markdown: "Test", wordCount: 1, path: "", missing: false }
    ];
    const mockConfig = {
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
      docOrder: ["1"]
    } as CompileConfig;

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);

    act(() => {
      root?.render(
        <CompilePreview 
          pdfPath="" 
          compiling={true} 
          documents={mockDocs} 
          config={mockConfig} 
        />
      );
    });

    // Check for blur loader / loading text
    expect(container.innerHTML).toContain("Impaginazione");

    // Re-render with pdfPath and compiling false
    act(() => {
      root?.render(
        <CompilePreview 
          pdfPath="/tmp/preview.pdf" 
          compiling={false} 
          documents={mockDocs} 
          config={mockConfig} 
        />
      );
    });

    // The local-file handler only answers localfile://localhost/… (400 otherwise).
    const iframe = container.querySelector("iframe");
    expect(iframe).not.toBeNull();
    expect(iframe?.getAttribute("src")).toBe("localfile://localhost/tmp/preview.pdf");
  });

  it("on Windows the preview goes through the http form of the local-file scheme", () => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => {
      root?.render(
        <CompilePreview
          pdfPath={"C:\\Users\\me\\compile_preview.pdf"}
          compiling={false}
          documents={[
            { id: "1", title: "Test", html: "<p>Test</p>", markdown: "Test", wordCount: 1, path: "", missing: false },
          ]}
          config={{ selectedDocIds: [], docOrder: [] } as unknown as CompileConfig}
        />
      );
    });
    const src = container.querySelector("iframe")?.getAttribute("src") ?? "";
    expect(src.startsWith("http://localfile.localhost/")).toBe(true);
  });
});
