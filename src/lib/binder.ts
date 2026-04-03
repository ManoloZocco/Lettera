import { readFile, fileExists, saveJsonFile, registerTrustedScope } from "@/lib/tauri";
import { joinPath } from "@/lib/path-utils";

const MANIFEST_FILENAME = "lettera.json";

export interface BinderItem {
  id: string;
  type: "file" | "folder";
  path?: string;
  title: string;
  children?: BinderItem[];
}

export interface BinderManifest {
  binderVersion: string;
  title: string;
  tree: BinderItem[];
}

export function parseManifest(raw: string): BinderManifest {
  return JSON.parse(raw) as BinderManifest;
}

export function serializeManifest(manifest: BinderManifest): string {
  return JSON.stringify(manifest, null, 2);
}

export async function loadProjectManifest(projectDir: string): Promise<BinderManifest | null> {
  await registerTrustedScope(projectDir);
  const manifestPath = joinPath(projectDir, MANIFEST_FILENAME);
  const exists = await fileExists(manifestPath);
  if (!exists) return null;
  try {
    const raw = await readFile(manifestPath);
    return parseManifest(raw);
  } catch {
    return null;
  }
}

export async function saveProjectManifest(projectDir: string, manifest: BinderManifest): Promise<void> {
  const manifestPath = joinPath(projectDir, MANIFEST_FILENAME);
  await saveJsonFile(manifestPath, manifest);
}
