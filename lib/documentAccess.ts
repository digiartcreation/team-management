import type { DocumentVisibility, Prisma } from "@prisma/client";

export const visibilityLabels = {
  ONLY_ME: "Only me",
  PRIVATE: "Private",
  INTERNAL: "Internal",
  PUBLIC: "Public",
} satisfies Record<DocumentVisibility, string>;

export type Share = { userId: string; canWrite: boolean };

export function internalShares(people: { id: string }[], shares: Share[]): Share[] {
  const writers = new Set(shares.filter(s => s.canWrite).map(s => s.userId));
  return people.map(({ id }) => ({ userId: id, canWrite: writers.has(id) }));
}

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

export function documentGroup(
  userId: string,
  tab: "mine" | "shared"
): Prisma.DocumentationWhereInput {
  if (tab === "mine") return { createdById: userId };
  const others = { OR: [{ createdById: null }, { createdById: { not: userId } }] };
  return {
    AND: [others, { OR: [
      { visibility: "INTERNAL" },
      { visibility: { in: ["PRIVATE", "PUBLIC"] }, shares: { some: { userId } } },
    ] }],
  };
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
