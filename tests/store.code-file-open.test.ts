import { describe, it, expect, beforeEach, vi } from "vitest";
import { useAppStore } from "../src/stores/app-store";
import { readFile, readTextFile } from "../src/lib/tauri";
import { findProjectRoot } from "../src/lib/binder";
import { toast } from "sonner";

vi.mock("../src/lib/tauri", () => ({
  readFile: vi.fn(),
  readTextFile: vi.fn(),
  registerTrustedScope: vi.fn(),
  getFileMtime: vi.fn().mockResolvedValue(12345),
  readDirectory: vi.fn().mockResolvedValue([]),
}));

vi.mock("../src/lib/binder", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/lib/binder")>()),
  findProjectRoot: vi.fn().mockResolvedValue(null),
}));

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), warning: vi.fn(), success: vi.fn(), info: vi.fn() }),
}));

const utf8 = (text: string) => ({ text, encoding: "utf-8" as const, bom: false });

function activeTab() {
  const s = useAppStore.getState();
  return s.panes[s.activePaneIndex].tabs.find((t) => t.id === s.panes[s.activePaneIndex].activeTabId);
}

describe("opening code and plain-text files", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(findProjectRoot).mockResolvedValue(null);
    useAppStore.setState(useAppStore.getInitialState());
  });

  it("opens .ini verbatim", async () => {
    const text = "# commento\n[sez]\nk = *v*\n";
    vi.mocked(readTextFile).mockResolvedValue(utf8(text));
    await useAppStore.getState().openFile("/x/app.ini");
    const tab = activeTab();
    expect(tab?.kind).toBe("code");
    expect(tab?.codeLanguage).toBe("ini");
    expect(tab?.content).toBe(text);
    expect(tab?.frontmatter).toBeUndefined();
    expect(tab?.textEncoding).toEqual({ encoding: "utf-8", bom: false });
    expect(readFile).not.toHaveBeenCalled();
  });

  it("opens .html as source", async () => {
    vi.mocked(readTextFile).mockResolvedValue(utf8("<h1>Ciao</h1>"));
    await useAppStore.getState().openFile("/x/index.html");
    expect(activeTab()?.kind).toBe("code");
    expect(activeTab()?.content).toBe("<h1>Ciao</h1>");
  });

  it(".md stays rich", async () => {
    vi.mocked(readFile).mockResolvedValue("# T");
    await useAppStore.getState().openFile("/x/a.md");
    expect(activeTab()?.kind).toBeUndefined();
    expect(activeTab()?.content).toContain("<h1>");
    expect(readTextFile).not.toHaveBeenCalled();
  });

  it(".txt outside a project is code", async () => {
    vi.mocked(readTextFile).mockResolvedValue(utf8("# not a heading"));
    await useAppStore.getState().openFile("/x/notes.txt");
    expect(activeTab()?.kind).toBe("code");
    expect(activeTab()?.content).toBe("# not a heading");
  });

  it(".txt inside a project stays rich", async () => {
    vi.mocked(findProjectRoot).mockResolvedValue({
      dir: "/p",
      manifest: { binderVersion: "1", title: "P", tree: [] },
    });
    vi.mocked(readFile).mockResolvedValue("Capitolo uno");
    await useAppStore.getState().openFile("/p/cap1.txt");
    expect(activeTab()?.kind).toBeUndefined();
    expect(activeTab()?.content).toContain("<p>Capitolo uno</p>");
  });

  it(".txt under the active project dir stays rich without probing the disk", async () => {
    useAppStore.setState({ activeProjectDir: "/p" });
    vi.mocked(readFile).mockResolvedValue("Capitolo due");
    await useAppStore.getState().openFile("/p/parte/cap2.txt");
    expect(activeTab()?.kind).toBeUndefined();
    expect(findProjectRoot).not.toHaveBeenCalledWith("/p/parte", 4);
  });

  it(".py inside a project is code", async () => {
    vi.mocked(findProjectRoot).mockResolvedValue({
      dir: "/p",
      manifest: { binderVersion: "1", title: "P", tree: [] },
    });
    vi.mocked(readTextFile).mockResolvedValue(utf8("print('x')\n"));
    await useAppStore.getState().openFile("/p/tool.py");
    expect(activeTab()?.kind).toBe("code");
    expect(activeTab()?.codeLanguage).toBe("python");
  });

  it("openFileInPane applies the same rule to a .rs file", async () => {
    vi.mocked(readTextFile).mockResolvedValue(utf8("fn main() {}\n"));
    await useAppStore.getState().openFileInPane("/x/main.rs", 1);
    const tab = useAppStore.getState().panes[1].tabs[0];
    expect(tab.kind).toBe("code");
    expect(tab.codeLanguage).toBe("rust");
    expect(tab.content).toBe("fn main() {}\n");
  });

  it("reloadTabFromDisk keeps raw text", async () => {
    vi.mocked(readTextFile).mockResolvedValue(utf8("{\"a\":1}\n"));
    await useAppStore.getState().openFile("/x/data.json");
    vi.mocked(readTextFile).mockResolvedValue(utf8("{\"a\":2}\n"));
    await useAppStore.getState().reloadTabFromDisk("/x/data.json");
    expect(activeTab()?.content).toBe("{\"a\":2}\n");
    expect(activeTab()?.isUnsaved).toBe(false);
    expect(activeTab()?.kind).toBe("code");
  });

  it("binary file shows an error and opens no tab", async () => {
    vi.mocked(readTextFile).mockRejectedValue("BINARY_FILE");
    await useAppStore.getState().openFile("/x/blob.bin");
    expect(useAppStore.getState().panes[0].tabs).toHaveLength(0);
    expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("binar"));
  });
});
