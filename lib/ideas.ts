import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES } from "@/lib/roles";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { sanitizeDocumentationHtml } from "@/lib/documentation";

// The existing TEXT column also contains plain text, including literal markup.
// Keep the marker wordless so it doesn't match the board's keyword search.
export const IDEA_HTML_PREFIX = "<!---->";

const uploadedImage = /(<img\b[^>]*?\ssrc=")\/api\/documentation\/images\/([a-z0-9]+)(")/g;

export function ideaImageIds(html: string) {
  return new Set(Array.from(html.matchAll(uploadedImage), match => match[2]));
}

export function ideaDescriptionHtml(stored: string, ideaId?: string) {
  if (stored.startsWith(IDEA_HTML_PREFIX)) {
    const html = sanitizeDocumentationHtml(stored.slice(IDEA_HTML_PREFIX.length));
    return ideaId ? html.replace(uploadedImage, (_, prefix, imageId, suffix) => `${prefix}/api/ideas/${encodeURIComponent(ideaId)}/images/${imageId}${suffix}`) : html;
  }
  const escaped = stored.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return `<p>${escaped.replace(/\r?\n/g, "<br>")}</p>`;
}

export const stages = {
  proposed: { label: "Pending", tone: "bg-amber-50 text-amber-900" },
  accepted: { label: "Accepted", tone: "bg-emerald-50 text-emerald-800" },
  declined: { label: "Declined", tone: "bg-rose-50 text-rose-800" },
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
