import { prisma } from "@/lib/prisma";
import { ADMIN_ROLES } from "@/lib/roles";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { sanitizeDocumentationHtml } from "@/lib/documentation";

// The existing TEXT column also contains plain text, including literal markup.
// Keep the marker wordless so it doesn't match the board's keyword search.
export const IDEA_HTML_PREFIX = "<!---->";

// Keep the editor's original upload URLs in storage. Board readers use a
// scoped URL so the image handler can check access to this specific idea.
const uploadedImage = /(<img\b[^>]*?\ssrc=")\/api\/documentation\/images\/([a-z0-9]+)"/g;

export function ideaImageIds(html: string) {
  return new Set(Array.from(html.matchAll(uploadedImage), match => match[2]));
}

export function ideaDescriptionHtml(stored: string, ideaId?: string) {
  if (stored.startsWith(IDEA_HTML_PREFIX)) {
    const html = sanitizeDocumentationHtml(stored.slice(IDEA_HTML_PREFIX.length));
    if (!ideaId) return html;
    return html.replace(uploadedImage, (_, prefix, imageId) =>
      prefix + "/api/ideas/" + encodeURIComponent(ideaId) + "/images/" + imageId + '"'
    );
  }
  const escaped = stored.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return `<p>${escaped.replace(/\r?\n/g, "<br>")}</p>`;
}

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
  const visible: Prisma.IdeaWhereInput = {
    AND: [
      admin ? {} : user.teamId ? { OR: [mine, { teamId: user.teamId }] } : mine,
      { OR: [{ author: { isActive: true } }, { authorId: null }] },
    ],
  };
  const review: Prisma.IdeaWhereInput | null = admin ? {} :
    user.role === "manager" && user.teamId ? { teamId: user.teamId } : null;
  return { user, admin, visible, mine, review };
}
