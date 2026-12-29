// Templates-tab scan: walk the project one `listDir` level at a time and
// keep only folders that (transitively) contain a *.template.md file.
// Paths are project-scope relative ("." is the project root; host file APIs
// treat anything not starting with "/" or "~" as project-relative) and
// always joined with "/", never "\", per the guest path rules.
import type { FileListEntry } from "@openchamber/sdk";

export const TEMPLATE_SUFFIX = ".template.md";
export const MAX_SCAN_DEPTH = 6;
export const MAX_SCAN_FOLDERS = 200;
const LIST_CONCURRENCY = 4;
const SKIP_FOLDERS = new Set(["node_modules", ".git"]);

export type TemplateFile = { name: string; path: string };
export type TemplateFolder = {
  name: string;
  path: string;
  files: TemplateFile[];
  folders: TemplateFolder[];
};
export type TemplateScan = {
  rootFiles: TemplateFile[];
  folders: TemplateFolder[];
  truncated: boolean;
  scannedFolders: number;
};
export type ListDirFn = (path: string) => Promise<{ entries: FileListEntry[] }>;

function joinPath(parent: string, name: string): string {
  return parent === "." ? name : parent + "/" + name;
}
function isSkippedFolder(name: string): boolean {
  return SKIP_FOLDERS.has(name) || (name.startsWith(".") && name !== "." && name !== "..");
}
function byName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name);
}

// Raw folder collected during the walk; pruned into TemplateFolder after.
type RawFolder = {
  name: string;
  path: string;
  files: TemplateFile[];
  sub: RawFolder[];
};

export async function scanTemplates(listDir: ListDirFn): Promise<TemplateScan> {
  let scannedFolders = 0;
  let truncated = false;
  const root: RawFolder = { name: "", path: ".", files: [], sub: [] };

  // BFS level by level; a failing root listDir (capability denied, no
  // project) propagates so the panel can show that message, while a failing
  // subfolder just prunes that subtree and flags truncation.
  type Job = { raw: RawFolder; depth: number };
  let level: Job[] = [{ raw: root, depth: 0 }];
  while (level.length) {
    const nextLevel: Job[] = [];
    for (let i = 0; i < level.length; i += LIST_CONCURRENCY) {
      const batch = level.slice(i, i + LIST_CONCURRENCY);
      const results = await Promise.all(
        batch.map(async (job) => {
          try {
            return { job, entries: (await listDir(job.raw.path)).entries };
          } catch (e) {
            if (job.raw.path === ".") throw e;
            truncated = true;
            return { job, entries: null };
          }
        }),
      );
      for (const { job, entries } of results) {
        if (!entries) continue;
        scannedFolders += 1;
        const subNames: string[] = [];
        for (const entry of entries) {
          const name = entry.name;
          if (!name || name === "." || name === ".." || name.includes("/") || name.includes("\\")) continue;
          if (entry.kind === "directory") {
            if (isSkippedFolder(name)) continue;
            if (job.depth >= MAX_SCAN_DEPTH) { truncated = true; continue; }
            subNames.push(name);
          } else if (entry.kind === "file" && name.endsWith(TEMPLATE_SUFFIX)) {
            job.raw.files.push({ name, path: joinPath(job.raw.path, name) });
          }
        }
        subNames.sort((a, b) => a.localeCompare(b));
        for (const name of subNames) {
          if (scannedFolders + nextLevel.length >= MAX_SCAN_FOLDERS) { truncated = true; continue; }
          const child: RawFolder = { name, path: joinPath(job.raw.path, name), files: [], sub: [] };
          job.raw.sub.push(child);
          nextLevel.push({ raw: child, depth: job.depth + 1 });
        }
      }
    }
    level = nextLevel;
  }

  function prune(raw: RawFolder): TemplateFolder | null {
    const folders: TemplateFolder[] = [];
    for (const child of raw.sub) {
      const pruned = prune(child);
      if (pruned) folders.push(pruned);
    }
    if (!raw.files.length && !folders.length) return null;
    raw.files.sort(byName);
    folders.sort(byName);
    return { name: raw.name, path: raw.path, files: raw.files, folders };
  }

  const folders: TemplateFolder[] = [];
  for (const child of root.sub) {
    const pruned = prune(child);
    if (pruned) folders.push(pruned);
  }
  root.files.sort(byName);
  folders.sort(byName);
  return { rootFiles: root.files, folders, truncated, scannedFolders };
}
