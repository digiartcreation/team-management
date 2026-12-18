import type { DocumentVisibility, Prisma } from "@prisma/client";

export const visibilityLabels = {
  ONLY_ME: "Only me",
  PRIVATE: "Private",
  INTERNAL: "Internal",
  PUBLIC: "Public",
} satisfies Record<DocumentVisibility, string>;

export type Share = { userId: string; canWrite: boolean };

export function writableBy(userId: string): Prisma.DocumentationWhereInput {
  return { OR: [
    { createdById: userId },
    { visibility: { not: "ONLY_ME" }, shares: { some: { userId, canWrite: true } } },
  ] };
}

export function readableBy(userId?: string): Prisma.DocumentationWhereInput {
  if (!userId) return { visibility: "PUBLIC" };
  return { OR: [
    { createdById: userId },
    { visibility: { in: ["INTERNAL", "PUBLIC"] } },
    { visibility: "PRIVATE", shares: { some: { userId } } },
  ] };
}

export function documentGroup(userId: string, tab: string): Prisma.DocumentationWhereInput {
  const others = { OR: [{ createdById: null }, { createdById: { not: userId } }] };
  if (tab === "shared") return {
    ...others, visibility: { not: "ONLY_ME" }, shares: { some: { userId } },
  };
  if (tab === "team") return {
    ...others, visibility: { in: ["INTERNAL", "PUBLIC"] }, shares: { none: { userId } },
  };
  return { createdById: userId };
}

export function documentRole(userId: string, doc: {
  createdById: string | null; visibility: DocumentVisibility; shares: Share[];
}) {
  if (doc.createdById === userId) return "Owner";
  return doc.visibility !== "ONLY_ME" && doc.shares.some(s => s.userId === userId && s.canWrite)
    ? "Write" : "Read";
}

export function parseSharing(data: FormData, ownerId: string) {
  const visibility = data.get("visibility");
  if (typeof visibility !== "string" || !Object.prototype.hasOwnProperty.call(visibilityLabels, visibility)) {
    return null;
  }
  const shares: Share[] = [];
  const seen = new Set([ownerId]);
  if (visibility !== "ONLY_ME") {
    for (const role of ["read", "write"]) {
      for (const userId of data.getAll(role)) {
        if (typeof userId !== "string" || !userId || seen.has(userId)) return null;
        seen.add(userId);
        shares.push({ userId, canWrite: role === "write" });
      }
    }
    if (visibility === "PRIVATE" && !shares.length) return null;
  }
  return { visibility: visibility as DocumentVisibility, shares };
}
