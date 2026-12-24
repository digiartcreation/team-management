"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { IDEA_HTML_PREFIX, ideaAccess, ideaImageIds, isStage } from "@/lib/ideas";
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

export async function reviewIdea(data: FormData) {
  const { review } = await ideaAccess((await auth())?.user?.id);
  const status = value(data, "status");
  if (!review || !isStage(status)) return "Choose an available status.";
  const result = await prisma.idea.updateMany({ where: { id: value(data, "id"), ...review }, data: { status } });
  if (!result.count) return "This idea is no longer available for review.";
  revalidatePath("/ideas");
}

export async function deleteIdea(data: FormData) {
  const { admin, mine } = await ideaAccess((await auth())?.user?.id);
  const result = await prisma.idea.deleteMany({
    where: { id: value(data, "id"), ...(!admin && mine) },
  });
  if (!result.count) return "This idea is no longer available.";
  revalidatePath("/ideas");
}
