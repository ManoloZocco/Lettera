import { describe, it, expect, beforeEach, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { useAppStore } from "@/stores/app-store";
import {
  activateVaultSync,
  deactivateVaultSync,
  indexByPath,
  isSafeVaultPath,
  onLocalDelete,
  onLocalRename,
  onLocalSave,
  onRemoteDelete,
  onRemoteUpdate,
} from "./vault-sync";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn() }));
vi.mock("@/lib/platform", () => ({ getDesktopPlatform: async () => "linux" }));

const VAULT = "/home/me/vault";

/** Files on disk and documents in the CRDT store, both in memory. */
let files: Map<string, string>;
let dirs: Set<string>;
let docs: Map<string, { title: string; content: string }>;
let trashed: string[];
let nextId: number;

function fakeInvoke(cmd: string, args: Record<string, unknown> = {}): unknown {
  const a = args as Record<string, string>;
  switch (cmd) {
    case "register_trusted_scope":
      return undefined;
    case "create_directory": {
      const parent = a.path!.slice(0, a.path!.lastIndexOf("/"));
      if (parent !== VAULT && !dirs.has(parent)) throw new Error(`parent does not exist: ${a.path}`);
      dirs.add(a.path!);
      return undefined;
    }
    case "read_directory":
      return [...files.keys()]
        .filter((p) => p.startsWith(`${a.path}/`) && !p.slice(a.path!.length + 1).includes("/"))
        .map((p) => ({ name: p.split("/").pop(), path: p, isDirectory: false }));
    case "read_file":
      return files.get(a.path!);
    case "file_exists":
      return files.has(a.path!) || dirs.has(a.path!);
    case "atomic_write_file":
      files.set(a.path!, a.content!);
      return undefined;
    case "rename_path":
      files.set(a.newPath!, files.get(a.oldPath!)!);
      files.delete(a.oldPath!);
      return undefined;
    case "delete_path":
      trashed.push(a.path!);
      files.delete(a.path!);
      return undefined;
    case "sync_list_documents":
      return [...docs].map(([id, d]) => ({ id, title: d.title, created_at: 0, updated_at: 0 }));
    case "sync_get_document": {
      const d = docs.get(a.docId!);
      return d ? { id: a.docId, ...d } : null;
    }
    case "sync_create_document": {
      const id = `00000000-0000-4000-8000-${String(nextId++).padStart(12, "0")}`;
      docs.set(id, { title: a.title!, content: a.content! });
      return { id, title: a.title, created_at: 0, updated_at: 0 };
    }
    case "sync_update_content":
      docs.get(a.docId!)!.content = a.content!;
      return undefined;
    case "sync_update_title":
      docs.get(a.docId!)!.title = a.title!;
      return undefined;
    case "sync_delete_document":
      docs.delete(a.docId!);
      return undefined;
    default:
      throw new Error(`unexpected command ${cmd}`);
  }
}

function meta(id: string) {
  return { id, title: docs.get(id)!.title, created_at: 0, updated_at: 0 };
}

beforeEach(() => {
  files = new Map();
  dirs = new Set();
  docs = new Map();
  trashed = [];
  nextId = 1;
  localStorage.clear();
  deactivateVaultSync();
  vi.mocked(invoke).mockImplementation(async (cmd, args) => fakeInvoke(cmd, args as Record<string, unknown>));
  useAppStore.setState(useAppStore.getInitialState());
  useAppStore.setState((s) => ({ settings: { ...s.settings, vaultFolder: VAULT, backupFolder: "" } }));
});

describe("isSafeVaultPath", () => {
  it("accepts vault-relative text files", () => {
    expect(isSafeVaultPath("capitoli/uno.md")).toBe(true);
    expect(isSafeVaultPath("note.txt")).toBe(true);
  });

  it("rejects anything that could land outside the vault or is not text", () => {
    for (const bad of ["../fuori.md", "/etc/passwd.md", "C:/x.md", "a//b.md", ".lettera/x.md", "a\\b.md", "foto.png", ""]) {
      expect(isSafeVaultPath(bad)).toBe(false);
    }
  });
});

describe("indexByPath", () => {
  it("settles duplicates on the smallest id, the same on every device", () => {
    const index = indexByPath([
      { id: "b", title: "uno.md", created_at: 0, updated_at: 0 },
      { id: "a", title: "uno.md", created_at: 0, updated_at: 0 },
      { id: "c", title: "../evil.md", created_at: 0, updated_at: 0 },
    ]);
    expect([...index]).toEqual([["uno.md", "a"]]);
  });
});

describe("vault sync", () => {
  it("adds vault files to the store and writes remote documents to disk on start", async () => {
    files.set(`${VAULT}/uno.md`, "Uno");
    docs.set("00000000-0000-4000-8000-00000000abcd", { title: "due.md", content: "Due" });

    await activateVaultSync();

    expect([...docs.values()].map((d) => d.title).sort()).toEqual(["due.md", "uno.md"]);
    expect(files.get(`${VAULT}/due.md`)).toBe("Due");
  });

  it("lets the disk win over the store for a file edited while sync was off", async () => {
    docs.set("00000000-0000-4000-8000-00000000abcd", { title: "uno.md", content: "Vecchio" });
    files.set(`${VAULT}/uno.md`, "Nuovo");
    await activateVaultSync();
    expect(docs.get("00000000-0000-4000-8000-00000000abcd")!.content).toBe("Nuovo");
  });

  it("deletes the document of a file removed while sync was off", async () => {
    files.set(`${VAULT}/uno.md`, "Uno");
    await activateVaultSync();
    deactivateVaultSync();

    files.delete(`${VAULT}/uno.md`);
    await activateVaultSync();
    expect(docs.size).toBe(0);
    expect(files.has(`${VAULT}/uno.md`)).toBe(false);
  });

  it("pushes local saves, renames and deletions", async () => {
    await activateVaultSync();

    await onLocalSave(`${VAULT}/uno.md`, "Testo");
    const [id] = [...docs.keys()];
    expect(docs.get(id!)).toEqual({ title: "uno.md", content: "Testo" });

    await onLocalRename(`${VAULT}/uno.md`, `${VAULT}/capitoli/uno.md`);
    expect(docs.get(id!)!.title).toBe("capitoli/uno.md");

    await onLocalDelete(`${VAULT}/capitoli`);
    expect(docs.size).toBe(0);
  });

  it("ignores files outside the vault", async () => {
    await activateVaultSync();
    await onLocalSave("/home/me/altrove/uno.md", "Testo");
    expect(docs.size).toBe(0);
  });

  it("writes remote edits, follows remote renames and trashes remote deletions", async () => {
    files.set(`${VAULT}/uno.md`, "Uno");
    await activateVaultSync();
    const [id] = [...docs.keys()];

    docs.get(id!)!.content = "Uno, modificato altrove";
    await onRemoteUpdate(meta(id!));
    expect(files.get(`${VAULT}/uno.md`)).toBe("Uno, modificato altrove");

    docs.get(id!)!.title = "libro/capitoli/uno.md";
    await onRemoteUpdate(meta(id!));
    expect(files.has(`${VAULT}/uno.md`)).toBe(false);
    expect(files.get(`${VAULT}/libro/capitoli/uno.md`)).toBe("Uno, modificato altrove");

    docs.delete(id!);
    await onRemoteDelete(id!);
    expect(trashed).toEqual([`${VAULT}/libro/capitoli/uno.md`]);
  });

  it("never writes a document whose title escapes the vault", async () => {
    await activateVaultSync();
    docs.set("00000000-0000-4000-8000-00000000beef", { title: "../../.bashrc.md", content: "x" });
    await onRemoteUpdate(meta("00000000-0000-4000-8000-00000000beef"));
    expect([...files.keys()]).toEqual([]);
  });

  it("does nothing without a vault", async () => {
    useAppStore.setState((s) => ({ settings: { ...s.settings, vaultFolder: "" } }));
    await activateVaultSync();
    await onLocalSave(`${VAULT}/uno.md`, "Testo");
    expect(docs.size).toBe(0);
  });
});
