import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getViewerAccount } from "@/lib/viewer";

type Viewer = { id?: string; role?: string };

function availableTo(viewer: Viewer): Prisma.EpicWhereInput {
  if (!viewer.id) return { OR: [] };
  if (viewer.role === "admin") return {};
  return { OR: [{ createdById: viewer.id }, { assignees: { some: { userId: viewer.id } } }] };
}

// Only pass a kept ID from a task the viewer is already allowed to edit.
export async function epicOptions(viewer: Viewer, keepId?: string | null) {
  if (!(await getViewerAccount(viewer.id))?.isActive) return [];
  const access = availableTo(viewer);
  return prisma.epic.findMany({
    where: keepId && viewer.role !== "admin" ? { OR: [access, { id: keepId }] } : access,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true, createdById: true },
  });
}

export async function validateEpic(viewer: Viewer, epicId: string | null) {
  if (!epicId) return null;
  const epic = await prisma.epic.findFirst({
    where: { id: epicId, ...availableTo(viewer) },
    select: { id: true },
  });
  if (!epic) throw new Error("Select an epic available to you.");
  return epic.id;
}
