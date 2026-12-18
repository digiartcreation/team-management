import { NextResponse } from "next/server";
import { activeViewer } from "@/lib/documentUsers";
import { readableBy } from "@/lib/documentAccess";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { fileResponseHeaders } from "@/lib/uploads";

type AttachmentRouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: AttachmentRouteContext) {
  const session = await auth();

  const userId = await activeViewer(session?.user?.id);
  const { id } = await params;
  const attachment = await prisma.documentationAttachment.findUnique({
    where: { documentationId: id, documentation: readableBy(userId) },
    select: { fileName: true, mimeType: true, size: true, data: true },
  });

  if (!attachment) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new Response(attachment.data, {
    headers: fileResponseHeaders(
      attachment.mimeType,
      attachment.size,
      attachment.fileName
    ),
  });
}
