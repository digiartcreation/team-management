import { NextResponse } from "next/server";
import { activeViewer, accessibleImages } from "@/lib/documentUsers";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { fileResponseHeaders } from "@/lib/uploads";

type ImageRouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: ImageRouteContext) {
  const session = await auth();

  const userId = await activeViewer(session?.user?.id);
  const { id } = await params;
  if (!/^[a-z0-9]+$/.test(id)) return new Response(null, { status: 404 });
  const image = await prisma.documentationImage.findUnique({
    where: { id, ...accessibleImages(userId) },
    select: { mimeType: true, size: true, data: true },
  });

  if (!image) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new Response(image.data, {
    headers: fileResponseHeaders(image.mimeType, image.size),
  });
}
