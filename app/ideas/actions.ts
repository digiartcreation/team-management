"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { IDEA_HTML_PREFIX, ideaAccess, ideaImageIds } from "@/lib/ideas";
import { documentationText, sanitizeDocumentationHtml } from "@/lib/documentation";
import { redirect } from "next/navigation";

function value(data: FormData, key: string) {
  const field = data.get(key);
  return typeof field === "string" ? field.trim() : "";
}

export async function saveIdea(_previous: string, data: FormData): Promise<string> {
  const { user, mine } = await ideaAccess((await auth())?.user?.id);
  const id = value(data, "id");
  const title = value(data, "title");
  const html = sanitizeDocumentationHtml(value(data, "description"));
  const text = documentationText(html);
  const images = ideaImageIds(html);
  const description = IDEA_HTML_PREFIX + html;
  if (!title || title.length > 150) return "Enter a title of up to 150 characters.";
  if ((!text && !images.size) || text.length > 5000) return "Describe your idea in up to 5,000 characters.";
  if (Buffer.byteLength(description, "utf8") > 65535) return "Remove some formatting or shorten links before saving.";
  if (images.size) {
    const owned = await prisma.documentationImage.count({
      where: { id: { in: [...images] }, uploadedById: user.id },
    });
    if (owned !== images.size) return "An image is unavailable. Remove it or upload it again.";
  }
  if (id) {
    const result = await prisma.idea.updateMany({ where: { id, ...mine }, data: { title, description } });
    if (!result.count) return "Only the author can edit this idea.";
  } else {
    await prisma.idea.create({ data: { title, description, ...mine, teamId: user.teamId } });
  }
  revalidatePath("/ideas");
  redirect("/ideas");
}

export async function decideIdea(data: FormData) {
  const { user, admin, review } = await ideaAccess((await auth())?.user?.id);
  if (!review) return "Only a team manager or admin can decide on ideas.";
  const id = value(data, "id");
  const decision = value(data, "decision");
  const note = value(data, "note");
  const idea = await prisma.idea.findFirst({ where: { id, ...review } });
  if (!idea || idea.status !== "proposed") return "This idea is no longer pending.";
  if (decision === "declined") {
    if (!note) return "Add a reason before declining this idea.";
    await prisma.idea.update({ where: { id }, data: { status: "declined", decisionNote: note } });
  } else if (decision === "accepted") {
    const assignedToId = value(data, "assignedToId");
    const epicId = value(data, "epicId") || null;
    if (!assignedToId) return "Choose who will own the implementation task.";
    const assignee = await prisma.user.findFirst({
      where: { id: assignedToId, isActive: true, ...(admin ? {} : { teamId: user.teamId }) },
      select: { id: true },
    });
    if (!assignee) return "Choose an active employee from this team.";
    if (epicId) {
      const epic = await prisma.epic.findFirst({
        where: { id: epicId, ...(admin ? {} : { OR: [{ createdById: user.id }, { assignees: { some: { userId: user.id } } }] }) },
        select: { id: true },
      });
      if (!epic) return "Choose an Epic available to you.";
    }
    await prisma.$transaction(async tx => {
      const task = await tx.task.create({ data: {
        title: idea.title,
        description: note || `Created from idea: ${idea.title}`,
        assignedToId,
        teamId: idea.teamId,
        epicId,
      }, select: { id: true } });
      await tx.idea.update({ where: { id }, data: { status: "accepted", decisionNote: note || null, taskId: task.id } });
      if (idea.authorId) await tx.notification.create({ data: {
        userId: idea.authorId, title: "Your idea was accepted", message: `${idea.title} was accepted and assigned for implementation.`, type: "IDEA", important: true,
      } });
    });
  } else return "Choose Accept or Decline.";
  if (decision === "declined" && idea.authorId) await prisma.notification.create({ data: {
    userId: idea.authorId, title: "Your idea was declined", message: `${idea.title}: ${note}`, type: "IDEA", important: true,
  } });
  revalidatePath("/ideas");
  revalidatePath("/tasks");
}

export async function deleteIdea(data: FormData) {
  const { admin, mine } = await ideaAccess((await auth())?.user?.id);
  const result = await prisma.idea.deleteMany({
    where: { id: value(data, "id"), ...(!admin && mine) },
  });
  if (!result.count) return "This idea is no longer available.";
  revalidatePath("/ideas");
}
