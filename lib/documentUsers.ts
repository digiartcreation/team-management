import { readableBy } from "@/lib/documentAccess";
import { prisma } from "@/lib/prisma";
import { getViewerAccount } from "@/lib/viewer";

export async function activeViewer(id?: string) {
  return (await getViewerAccount(id))?.isActive ? id : undefined;
}

export function documentPeople(ownerId: string) {
  return prisma.user.findMany({
    where: { isActive: true, id: { not: ownerId } },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });
}

// The owner sees the full roster. Other viewers see only their own grant.
export function visibleAssignments(userId?: string) {
  return {
    where: {
      user: { isActive: true },
      // An empty OR matches nothing for signed-out public readers.
      OR: userId ? [{ userId }, { documentation: { createdById: userId } }] : [],
    },
    orderBy: [{ canWrite: "desc" }, { user: { name: "asc" } }],
    select: {
      userId: true,
      canWrite: true,
      user: { select: { name: true } },
    },
  } satisfies import("@prisma/client").Prisma.DocumentationShareFindManyArgs;
}

export function accessibleImages(userId?: string) {
  return {
    OR: [
      ...(userId ? [{ uploadedById: userId }] : []),
      { documents: { some: readableBy(userId) } },
    ],
  };
}
