import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES } from "@/lib/roles";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";

export const stages = {
  proposed: { label: "Proposed", tone: "bg-purple-50 text-purple-800" },
  reviewing: { label: "In review", tone: "bg-amber-50 text-amber-900" },
  planned: { label: "Planned", tone: "bg-blue-50 text-blue-800" },
  shipped: { label: "Implemented", tone: "bg-emerald-50 text-emerald-800" },
};

export function isStage(value: string): value is keyof typeof stages {
  return Object.hasOwn(stages, value);
}

export async function ideaAccess(id?: string) {
  const user = id && await prisma.user.findUnique({
    where: { id, isActive: true },
    select: { id: true, role: true, teamId: true, team: { select: { name: true } } },
  });
  if (!user) redirect("/login");
  const admin = ADMIN_ROLES.includes(user.role);
  const mine = { authorId: user.id };
  const visible: Prisma.IdeaWhereInput = admin ? {} : user.teamId
    ? { OR: [mine, { teamId: user.teamId }] } : mine;
  const review: Prisma.IdeaWhereInput | null = admin ? {} :
    user.role === "manager" && user.teamId ? { teamId: user.teamId } : null;
  return { user, admin, visible, mine, review };
}
