import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ideaAccess, ideaImageIds } from "@/lib/ideas";
import { fileResponseHeaders } from "@/lib/uploads";

export async function GET(_request: Request, context: { params: Promise<{ id: string; imageId: string }> }) {
  const session = await auth();
  const { id, imageId } = await context.params;
  if (!/^[a-z0-9]+$/.test(imageId)) return new Response(null, { status: 404 });
  const { visible } = await ideaAccess(session?.user?.id);
  const idea = await prisma.idea.findFirst({ where: { id, ...visible }, select: { description: true } });
  if (!idea || !ideaImageIds(idea.description).has(imageId)) return new Response(null, { status: 404 });
  const image = await prisma.documentationImage.findUnique({ where: { id: imageId }, select: { mimeType: true, size: true, data: true } });
  if (!image) return new Response(null, { status: 404 });
  return new Response(image.data, { headers: fileResponseHeaders(image.mimeType, image.size) });
}
