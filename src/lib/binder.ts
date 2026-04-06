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
