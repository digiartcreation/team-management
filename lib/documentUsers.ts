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

export function accessibleImages(userId?: string) {
  return {
    OR: [
      ...(userId ? [{ uploadedById: userId }] : []),
      { documents: { some: readableBy(userId) } },
    ],
  };
}
