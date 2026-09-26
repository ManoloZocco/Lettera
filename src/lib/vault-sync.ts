/**
 * Bridge between the vault on disk and the P2P document store (sync-core).
 *
 * Every text file of the vault has a CRDT document whose title is the file's
 * vault-relative path (`capitoli/uno.md`), so the same file maps to the same
 * document on every device. The disk stays the source of truth:
 *
 * - a local save updates the document, which the backend broadcasts;
 * - a document changed by a peer is written back to its file, and an open
 *   tab reloads if it has no unsaved edits (otherwise the usual
 *   external-change check asks what to keep);
 * - a rename or move changes the title, a deletion deletes the document;
 * - a remote deletion moves the file to the system trash, never deletes it;
 * - when sync starts, files edited while it was off win over the store, new
 *   files are added and documents missing locally are written to disk (or
 *   deleted, if this device deleted the file while offline).
 *
 * Only runs in the main window, and only while sync is running and a vault
 * is set. Images and attachments stay out: a CRDT is no place for binaries.
 */

import { invoke } from "@tauri-apps/api/core";
import { useAppStore, type FileEntry } from "@/stores/app-store";
import { toVaultRelativePath, normalizeVaultPath } from "@/lib/vault";
import { joinPath } from "@/lib/path-utils";

export interface SyncDocMeta {
  id: string;
  title: string;
  created_at: number;
  updated_at: number;
}

interface SyncDocData {
  id: string;
  title: string;
  content: string;
}

const TEXT_FILE = /\.(md|markdown|txt)$/i;

/** read_directory stops descending at this depth and lists deeper folders empty. */
const LISTING_DEPTH = 3;

/**
 * Whether `rel` is a path this bridge may turn into a file inside the vault.
 * Titles arrive from peers, so this is the gate against writing anywhere
 * else: no absolute paths, no drive letters, no `..`, no hidden segments
 * (which also keeps `.lettera/` out), text files only.
 */
export function isSafeVaultPath(rel: string): boolean {
  if (!rel || rel.includes("\\") || rel.includes("\0")) return false;
  if (rel.startsWith("/") || /^[A-Za-z]:/.test(rel)) return false;
  const segments = rel.split("/");
  if (segments.some((s) => s === "" || s === "." || s === ".." || s.startsWith("."))) return false;
  return TEXT_FILE.test(rel);
}

/**
 * Picks one document per path. Two devices that create the same file before
 * they first meet produce two documents with the same title; every device
 * settles on the smallest id, so they all read and write the same one.
 */
export function indexByPath(metas: SyncDocMeta[]): Map<string, string> {
  const byPath = new Map<string, string>();
  for (const meta of metas) {
    if (!isSafeVaultPath(meta.title)) continue;
    const current = byPath.get(meta.title);
    if (current === undefined || meta.id < current) byPath.set(meta.title, meta.id);
  }
  return byPath;
}

/** Paths equal to `rel` or inside it when `rel` is a folder. */
export function pathsUnder(paths: Iterable<string>, rel: string): string[] {
  return [...paths].filter((p) => p === rel || p.startsWith(`${rel}/`));
}

// ── State ────────────────────────────────────────────────

interface Context {
  vault: string;
  caseInsensitive: boolean;
}

let context: Context | null = null;
let docsByPath = new Map<string, string>();
/** Serializes every operation, so a save never interleaves with a remote write. */
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T | undefined> {
  const run = queue.then(task, task);
  queue = run.catch((err) => console.error("[VaultSync]", err));
  return run.catch(() => undefined);
}

function knownKey(vault: string): string {
  return `lettera.sync.known:${normalizeVaultPath(vault)}`;
}

/** Paths this device has seen synced, to tell an offline deletion from a new remote file. */
function loadKnown(vault: string): Set<string> {
  try {
    const raw = localStorage.getItem(knownKey(vault));
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveKnown(vault: string, known: Set<string>) {
  try {
    localStorage.setItem(knownKey(vault), JSON.stringify([...known]));
  } catch {
    // Without it an offline deletion comes back on the next start; nothing is lost.
  }
}

function relPathFor(ctx: Context, path: string): string | null {
  const rel = toVaultRelativePath(ctx.vault, path, ctx.caseInsensitive);
  if (!rel || !isSafeVaultPath(rel)) return null;
  const backup = useAppStore.getState().settings.backupFolder;
  if (backup && toVaultRelativePath(backup, path, ctx.caseInsensitive) !== null) return null;
  return rel;
}

function absolutePath(ctx: Context, rel: string): string {
  return joinPath(ctx.vault, ...rel.split("/"));
}

async function listDocuments(): Promise<SyncDocMeta[]> {
  return invoke<SyncDocMeta[]>("sync_list_documents");
}

async function refreshIndex(): Promise<void> {
  docsByPath = indexByPath(await listDocuments());
}

async function listVaultTextFiles(dir: string): Promise<string[]> {
  const entries = await invoke<FileEntry[]>("read_directory", { path: dir });
  const files: string[] = [];
  const walk = async (list: FileEntry[], depth: number) => {
    for (const entry of list) {
      if (!entry.isDirectory) {
        if (TEXT_FILE.test(entry.name)) files.push(entry.path);
      } else if (depth < LISTING_DEPTH) {
        await walk(entry.children ?? [], depth + 1);
      } else {
        files.push(...(await listVaultTextFiles(entry.path)));
      }
    }
  };
  await walk(entries, 0);
  return files;
}

/**
 * Creates the folders of `rel` one level at a time: the backend only creates
 * a folder whose parent already exists (it canonicalizes the parent to check
 * it is inside a trusted scope).
 */
async function ensureParentFolders(ctx: Context, rel: string): Promise<void> {
  const segments = rel.split("/").slice(0, -1);
  for (let i = 1; i <= segments.length; i++) {
    const dir = absolutePath(ctx, segments.slice(0, i).join("/"));
    if (!(await invoke<boolean>("file_exists", { path: dir }))) {
      await invoke("create_directory", { path: dir });
    }
  }
}

async function writeFromDocument(ctx: Context, rel: string, id: string): Promise<void> {
  const doc = await invoke<SyncDocData | null>("sync_get_document", { docId: id });
  if (!doc) return;
  const target = absolutePath(ctx, rel);

  if (await invoke<boolean>("file_exists", { path: target })) {
    const current = await invoke<string>("read_file", { path: target });
    if (current === doc.content) return;
  } else {
    await ensureParentFolders(ctx, rel);
  }
  await invoke("atomic_write_file", { path: target, content: doc.content });

  const store = useAppStore.getState();
  const open = store.panes.flatMap((p) => p.tabs).filter((t) => t.path === target);
  if (open.length > 0 && open.every((t) => !t.isUnsaved)) {
    await store.reloadTabFromDisk(target);
  }
}

// ── Lifecycle ────────────────────────────────────────────

/**
 * Starts mirroring the vault, first bringing store and disk in line. Safe to
 * call again: it re-reads the vault setting and reconciles once more.
 */
export function activateVaultSync(): Promise<void> {
  return enqueue(async () => {
    const vault = useAppStore.getState().settings.vaultFolder;
    if (!vault) {
      context = null;
      return;
    }
    const { getDesktopPlatform } = await import("@/lib/platform");
    const platform = await getDesktopPlatform();
    const ctx: Context = { vault, caseInsensitive: platform !== "linux" };
    await invoke("register_trusted_scope", { path: vault }).catch(() => undefined);

    await refreshIndex();
    const known = loadKnown(vault);
    const local = new Set<string>();

    for (const path of await listVaultTextFiles(vault)) {
      const rel = relPathFor(ctx, path);
      if (!rel) continue;
      local.add(rel);
      const content = await invoke<string>("read_file", { path });
      const id = docsByPath.get(rel);
      if (!id) {
        const meta = await invoke<SyncDocMeta>("sync_create_document", { title: rel, content });
        docsByPath.set(rel, meta.id);
        continue;
      }
      const doc = await invoke<SyncDocData | null>("sync_get_document", { docId: id });
      if (doc && doc.content !== content) {
        await invoke("sync_update_content", { docId: id, content });
      }
    }

    for (const [rel, id] of docsByPath) {
      if (local.has(rel)) continue;
      if (known.has(rel)) {
        // Synced here before and gone from disk now: deleted while sync was off.
        await invoke("sync_delete_document", { docId: id });
        docsByPath.delete(rel);
      } else {
        await writeFromDocument(ctx, rel, id);
      }
    }

    saveKnown(vault, new Set(docsByPath.keys()));
    context = ctx;
  }).then(() => undefined);
}

export function deactivateVaultSync(): void {
  context = null;
  docsByPath = new Map();
}

export function isVaultSyncActive(): boolean {
  return context !== null;
}

// ── Local changes ────────────────────────────────────────

/** Called after a document has been saved to disk. */
export function onLocalSave(path: string, content: string): Promise<void> {
  const ctx = context;
  if (!ctx) return Promise.resolve();
  const rel = relPathFor(ctx, path);
  if (!rel) return Promise.resolve();

  return enqueue(async () => {
    const id = docsByPath.get(rel);
    if (id) {
      await invoke("sync_update_content", { docId: id, content });
    } else {
      const meta = await invoke<SyncDocMeta>("sync_create_document", { title: rel, content });
      docsByPath.set(rel, meta.id);
      saveKnown(ctx.vault, new Set(docsByPath.keys()));
    }
  }).then(() => undefined);
}

/** Called after a file or folder has been renamed or moved on disk. */
export function onLocalRename(oldPath: string, newPath: string): Promise<void> {
  const ctx = context;
  if (!ctx) return Promise.resolve();
  const oldRel = toVaultRelativePath(ctx.vault, oldPath, ctx.caseInsensitive);
  if (!oldRel) return Promise.resolve();
  const newRel = toVaultRelativePath(ctx.vault, newPath, ctx.caseInsensitive);

  return enqueue(async () => {
    for (const rel of pathsUnder(docsByPath.keys(), oldRel)) {
      const id = docsByPath.get(rel)!;
      docsByPath.delete(rel);
      const moved = newRel ? newRel + rel.slice(oldRel.length) : null;
      if (moved && isSafeVaultPath(moved)) {
        await invoke("sync_update_title", { docId: id, title: moved });
        docsByPath.set(moved, id);
      } else {
        // Moved out of the vault, or to a name that is no longer a text file.
        await invoke("sync_delete_document", { docId: id });
      }
    }
    saveKnown(ctx.vault, new Set(docsByPath.keys()));
  }).then(() => undefined);
}

/** Called after a file or folder has been moved to the trash. */
export function onLocalDelete(path: string): Promise<void> {
  const ctx = context;
  if (!ctx) return Promise.resolve();
  const rel = toVaultRelativePath(ctx.vault, path, ctx.caseInsensitive);
  if (!rel) return Promise.resolve();

  return enqueue(async () => {
    for (const each of pathsUnder(docsByPath.keys(), rel)) {
      await invoke("sync_delete_document", { docId: docsByPath.get(each)! });
      docsByPath.delete(each);
    }
    saveKnown(ctx.vault, new Set(docsByPath.keys()));
  }).then(() => undefined);
}

// ── Remote changes ───────────────────────────────────────

/** A peer created, edited or renamed a document. */
export function onRemoteUpdate(meta: SyncDocMeta): Promise<void> {
  if (!context) return Promise.resolve();

  return enqueue(async () => {
    const ctx = context;
    if (!ctx) return;
    const previous = [...docsByPath].find(([, id]) => id === meta.id)?.[0];
    await refreshIndex();
    const rel = [...docsByPath].find(([, id]) => id === meta.id)?.[0];
    // Unsafe title, or a duplicate that lost to a smaller id.
    if (!rel) return;

    if (previous && previous !== rel) {
      const from = absolutePath(ctx, previous);
      const to = absolutePath(ctx, rel);
      if (
        (await invoke<boolean>("file_exists", { path: from })) &&
        !(await invoke<boolean>("file_exists", { path: to }))
      ) {
        await ensureParentFolders(ctx, rel);
        await invoke("rename_path", { oldPath: from, newPath: to });
        useAppStore.getState().renameTabPath(from, to);
      }
    }

    await writeFromDocument(ctx, rel, meta.id);
    saveKnown(ctx.vault, new Set(docsByPath.keys()));
  }).then(() => undefined);
}

/** A peer deleted a document: its file goes to the trash, recoverable. */
export function onRemoteDelete(id: string): Promise<void> {
  if (!context) return Promise.resolve();

  return enqueue(async () => {
    const ctx = context;
    if (!ctx) return;
    const rel = [...docsByPath].find(([, each]) => each === id)?.[0];
    if (!rel) return;
    docsByPath.delete(rel);
    const target = absolutePath(ctx, rel);
    if (await invoke<boolean>("file_exists", { path: target })) {
      await invoke("delete_path", { path: target, permanently: false });
    }
    saveKnown(ctx.vault, new Set(docsByPath.keys()));
  }).then(() => undefined);
}
