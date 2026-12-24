import { prisma } from "@/lib/prisma";
import { documentGroup } from "@/lib/documentAccess";

const select = { id: true, name: true, parentId: true } as const;
export type Folder = { id: string; name: string; parentId: string | null };
export type Collection = "mine" | "shared";

export function folderUrl(tab: Collection, id?: string | null) {
  return `/documentation?tab=${tab}${id ? "&folder=" + encodeURIComponent(id) : ""}`;
}

export function folderPath(folders: Folder[], id?: string | null) {
  const byId = new Map(folders.map(folder => [folder.id, folder]));
  const path: Folder[] = [];
  while (id && byId.has(id)) {
    const folder = byId.get(id)!;
    path.unshift(folder);
    byId.delete(id);
    id = folder.parentId;
  }
  return path;
}

export async function ownFolders(ownerId: string) {
  return prisma.documentFolder.findMany({ where: { ownerId }, select, orderBy: { name: "asc" } });
}

export function folderOptions(folders: Folder[]) {
  return folders.map(folder => ({
    id: folder.id, name: folderPath(folders, folder.id).map(f => f.name).join(" / "),
  })).sort((a, b) => a.name.localeCompare(b.name));
}

// Only follow paths up from shared documents. Never list a colleague's other folders.
export async function collectionFolders(userId: string, tab: Collection) {
  if (tab === "mine") return ownFolders(userId);
  const visible = await prisma.documentation.groupBy({
    by: ["folderId"], where: { ...documentGroup(userId, tab), folderId: { not: null } },
  });
  let ids = visible.flatMap(row => row.folderId ? [row.folderId] : []);
  const folders = new Map<string, Folder>();
  while (ids.length) {
    const rows = await prisma.documentFolder.findMany({ where: { id: { in: ids } }, select });
    for (const row of rows) folders.set(row.id, row);
    ids = [...new Set(rows.flatMap(row => row.parentId && !folders.has(row.parentId) ? [row.parentId] : []))];
  }
  return [...folders.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function validFolder(ownerId: string, id: string | null) {
  return !id || Boolean(await prisma.documentFolder.findUnique({ where: { id, ownerId }, select: { id: true } }));
}
