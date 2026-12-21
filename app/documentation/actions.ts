"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/activity";
import { internalShares, parseSharing, writableBy } from "@/lib/documentAccess";
import { accessibleImages, activeViewer } from "@/lib/documentUsers";
import {
  hasDocumentationContent,
  sanitizeDocumentationHtml,
} from "@/lib/documentation";

/** The title column is a VARCHAR(191). */
const MAX_TITLE_LENGTH = 191;

/**
 * Returned to the form rather than thrown: a thrown error swaps the page for
 * the error boundary, and with it whatever had just been written in the editor.
 */
export type DocumentationFormState = { error: string } | null;

function getValue(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

async function getSessionUser() {
  const session = await auth();
  const sessionUser = session?.user as
    | (NonNullable<typeof session>["user"] & {
        id?: string;
        role?: string;
      })
    | undefined;

  if (!sessionUser?.id || !(await activeViewer(sessionUser.id))) {
    redirect("/login");
  }

  return sessionUser as typeof sessionUser & { id: string };
}

function readPage(
  formData: FormData
): { error: string } | { title: string; content: string } {
  const title = getValue(formData, "title");
  const content = sanitizeDocumentationHtml(getValue(formData, "content"));

  if (!title) {
    return { error: "Give the page a heading." };
  }

  if (title.length > MAX_TITLE_LENGTH) {
    return {
      error: `Keep the heading under ${MAX_TITLE_LENGTH} characters.`,
    };
  }

  if (!hasDocumentationContent(content)) {
    return { error: "Write something on the page before saving it." };
  }

  return { title, content };
}

async function sharingSettings(data: FormData, ownerId: string) {
  const settings = parseSharing(data, ownerId);
  if (!settings) return null;
  if (settings.visibility === "INTERNAL") {
    const people = await prisma.user.findMany({
      where: { isActive: true, id: { not: ownerId } }, select: { id: true },
    });
    return { ...settings, shares: internalShares(people, settings.shares) };
  }
  const ids = settings.shares.map(s => s.userId);
  if (ids.length) {
    const users = await prisma.user.findMany({
      where: { id: { in: ids }, isActive: true }, select: { id: true },
    });
    const active = new Set(users.map(u => u.id));
    if (ids.some(id => !active.has(id))) return null;
  }
  return settings;
}

// Only link uploads the author can already open. A copied URL alone grants nothing.
async function pageImages(content: string, userId: string) {
  const ids = [...new Set(Array.from(
    content.matchAll(/<img\b[^>]*?\ssrc="\/api\/documentation\/images\/([a-z0-9]+)"/gi),
    match => match[1]
  ))];
  if (!ids.length) return [];
  const images = await prisma.documentationImage.findMany({
    where: { id: { in: ids }, ...accessibleImages(userId) },
    select: { id: true },
  });
  return images.length === ids.length ? images : null;
}

const sharingError = { error: "Check visibility and select active people for private access." };
const imageError = { error: "An embedded image is unavailable. Remove it or upload it again." };

export async function createDocumentation(
  _previous: DocumentationFormState,
  formData: FormData
): Promise<DocumentationFormState> {
  const sessionUser = await getSessionUser();
  const page = readPage(formData);

  if ("error" in page) {
    return { error: page.error };
  }

  const settings = await sharingSettings(formData, sessionUser.id);
  if (!settings) return sharingError;
  const images = await pageImages(page.content, sessionUser.id);
  if (!images) return imageError;
  let id: string;

  try {
    const created = await prisma.documentation.create({
      data: {
        title: page.title,
        content: page.content,
        createdById: sessionUser.id,
        visibility: settings.visibility,
        shares: { create: settings.shares },
        images: { connect: images },
      },
      select: { id: true },
    });
    id = created.id;

    await logActivity({
      userId: sessionUser.id,
      action: "created",
      entityType: "documentation",
      entityId: id,
      description: `Created documentation ${page.title}`,
    });
  } catch {
    return { error: "Could not save the page. Please try again." };
  }

  revalidatePath("/documentation");
  redirect(`/documentation/${id}?workspace=1`);
}

export async function updateDocumentation(
  _previous: DocumentationFormState,
  formData: FormData
): Promise<DocumentationFormState> {
  const sessionUser = await getSessionUser();
  const id = getValue(formData, "id");
  const page = readPage(formData);

  if ("error" in page) {
    return { error: page.error };
  }

  const existing = await prisma.documentation.findUnique({
    where: { id, AND: writableBy(sessionUser.id) },
    select: { createdById: true, updatedAt: true },
  });
  if (!existing) return { error: "You do not have write access to this document." };

  if (existing.updatedAt.toISOString() !== getValue(formData, "version")) {
    return { error: "This document changed since you opened it. Copy your edits and reload before saving." };
  }
  const owner = existing.createdById === sessionUser.id;
  const settings = owner ? await sharingSettings(formData, sessionUser.id) : null;
  if (owner && !settings) return sharingError;
  const images = await pageImages(page.content, sessionUser.id);
  if (!images) return imageError;

  try {
    await prisma.documentation.update({
      where: { id, updatedAt: existing.updatedAt, AND: writableBy(sessionUser.id) },
      data: {
        ...page,
        images: { set: images },
        ...(settings && {
          visibility: settings.visibility,
          shares: { deleteMany: {}, create: settings.shares },
        }),
      },
      select: { id: true },
    });

    await logActivity({
      userId: sessionUser.id,
      action: "updated",
      entityType: "documentation",
      entityId: id,
      description: `Updated documentation ${page.title}`,
    });
  } catch {
    return { error: "Could not save the page. Please try again." };
  }

  revalidatePath("/documentation");
  revalidatePath(`/documentation/${id}`);
  redirect(`/documentation/${id}?workspace=1`);
}

export async function deleteDocumentation(id: string) {
  const sessionUser = await getSessionUser();

  const existing = await prisma.documentation.delete({
    where: { id, createdById: sessionUser.id },
    select: { title: true },
  });

  await logActivity({
    userId: sessionUser.id,
    action: "deleted",
    entityType: "documentation",
    entityId: id,
    description: `Deleted documentation ${existing.title}`,
  });

  revalidatePath("/documentation");
  redirect("/documentation");
}
