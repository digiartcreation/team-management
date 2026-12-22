import { auth } from "@/auth";
import { loadTaskBoard } from "@/lib/taskBoard";
import { getViewerAccount } from "@/lib/viewer";

/** Only the admin dashboard can expand another person's board. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ assignee: string }> }
) {
  const session = await auth();
  const viewer = session?.user as { id?: string; role?: string } | undefined;
  if (!viewer?.id || viewer.role !== "admin" || !(await getViewerAccount(viewer.id))?.isActive) {
    return new Response(null, { status: 403 });
  }

  const { assignee } = await params;
  const columns = await loadTaskBoard({ assignedToId: assignee === "unassigned" ? null : assignee });
  return Response.json(columns, { headers: { "Cache-Control": "private, no-store" } });
}
