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
