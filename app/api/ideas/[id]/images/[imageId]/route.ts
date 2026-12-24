import { auth } from "@/auth";
import { IDEA_HTML_PREFIX, ideaAccess, ideaImageIds } from "@/lib/ideas";
import { prisma } from "@/lib/prisma";
import { fileResponseHeaders } from "@/lib/uploads";

export async function GET(_request: Request, { params }: {
  params: Promise<{ id: string; imageId: string }>;
}) {
  const { visible } = await ideaAccess((await auth())?.user?.id);
  const { id, imageId } = await params;
  const idea = await prisma.idea.findUnique({
    where: { id, AND: visible },
    select: { authorId: true, description: true },
  });
  if (!idea?.description.startsWith(IDEA_HTML_PREFIX) || !ideaImageIds(idea.description).has(imageId)) {
    return new Response(null, { status: 404 });
  }

  const image = await prisma.documentationImage.findUnique({
    where: { id: imageId, uploadedById: idea.authorId },
    select: { mimeType: true, size: true, data: true },
  });
  if (!image) return new Response(null, { status: 404 });
  return new Response(image.data, { headers: fileResponseHeaders(image.mimeType, image.size) });
}
