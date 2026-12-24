import { prisma } from "@/lib/prisma";
import { getViewerAccount } from "@/lib/viewer";

type Viewer = { id?: string; role?: string };

export async function epicOptions(viewer: Viewer) {
  const account = await getViewerAccount(viewer.id);
  if (!account?.isActive || !viewer.id) return [];
  return prisma.epic.findMany({
    where: viewer.role === "admin" ? {} : account.teamId
      ? { teamId: account.teamId }
      : { teamId: null, createdById: viewer.id },
    orderBy: { name: "asc" },
    select: { id: true, name: true, createdById: true, teamId: true, team: { select: { name: true } } },
  });
}

export async function validateEpic(viewer: Viewer, teamId: string | null, epicId: string | null) {
  if (!epicId) return null;
  const epic = await prisma.epic.findFirst({
    where: {
      id: epicId, teamId,
      ...(!teamId && viewer.role !== "admin" && { createdById: viewer.id }),
    },
    select: { id: true },
  });
  if (!epic) throw new Error("Select an epic for the task's team.");
  return epic.id;
}
