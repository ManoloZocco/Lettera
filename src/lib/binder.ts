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

export type CompileSeparator = "pageBreak" | "horizontalRule" | "extraSpace";
export type CompilePageNumberPosition = "bottomCenter" | "bottomRight";

export interface CompileConfig {
  separator: CompileSeparator;
  autoHeading: boolean;
  headingLevel: 1 | 2 | 3;
  fontFamily: string;
  fontSizePt: number;
  lineSpacing: "single" | "onePointFive" | "double";
  margins: "narrow" | "normal" | "wide";
  pageNumbers: boolean;
  pageNumberPosition: CompilePageNumberPosition;
  /** IDs of documents to include (subset of tree). Empty = all. */
  selectedDocIds: string[];
  /** Custom ordering of document IDs for compilation. Empty = tree order. */
  docOrder: string[];
  variables?: Record<string, string>;
}

export const DEFAULT_COMPILE_CONFIG: CompileConfig = {
  separator: "pageBreak",
  autoHeading: true,
  headingLevel: 1,
  fontFamily: "Literata",
  fontSizePt: 11,
  lineSpacing: "onePointFive",
  margins: "normal",
  pageNumbers: true,
  pageNumberPosition: "bottomCenter",
  selectedDocIds: [],
  docOrder: [],
  variables: {},
};

export interface BinderManifest {
  binderVersion: string;
  title: string;
  tree: BinderItem[];
  compileConfig?: CompileConfig;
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

/**
 * Starting from `startDir`, walk up to `maxDepth` parent directories looking
 * for a `lettera.json` manifest.  Returns the project root path and parsed
 * manifest on the first hit, or `null` if no project is found.
 */
export async function findProjectRoot(
  startDir: string,
  maxDepth = 2,
): Promise<{ dir: string; manifest: BinderManifest } | null> {
  let dir = startDir;
  for (let i = 0; i < maxDepth; i++) {
    try {
      const manifest = await loadProjectManifest(dir);
      if (manifest) return { dir, manifest };
    } catch {
      // Not a project at this level
    }
    // Go up one directory
    const parent = dir.replace(/[/\\][^/\\]+$/, "");
    if (parent === dir) break; // Reached filesystem root
    dir = parent;
  }
  return null;
}
