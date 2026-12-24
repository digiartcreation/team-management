"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { ideaAccess, isStage } from "@/lib/ideas";

function value(data: FormData, key: string) {
  const field = data.get(key);
  return typeof field === "string" ? field.trim() : "";
}

export async function saveIdea(data: FormData) {
  const { user, mine } = await ideaAccess((await auth())?.user?.id);
  const id = value(data, "id");
  const title = value(data, "title");
  const description = value(data, "description");
  if (!title || title.length > 150) return "Enter a title of up to 150 characters.";
  if (!description || description.length > 5000) return "Describe your idea in up to 5,000 characters.";
  if (id) {
    const result = await prisma.idea.updateMany({ where: { id, ...mine }, data: { title, description } });
    if (!result.count) return "Only the author can edit this idea.";
  } else {
    await prisma.idea.create({ data: { title, description, ...mine, teamId: user.teamId } });
  }
  revalidatePath("/ideas");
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
