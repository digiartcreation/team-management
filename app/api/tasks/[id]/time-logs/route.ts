import { auth } from "@/auth";
import { visibleTasks } from "@/lib/activeUsers";
import { prisma } from "@/lib/prisma";
import { BOARD_COLUMNS, type BoardTimeLog } from "@/lib/taskBoard";
import { getViewerAccount } from "@/lib/viewer";

/** Load saved entries only for a task the caller can see on a dashboard. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  const viewer = session?.user as { id?: string; role?: string } | undefined;
  if (!viewer?.id) return new Response(null, { status: 401 });
  const account = await getViewerAccount(viewer.id);
  if (!account?.isActive) return new Response(null, { status: 403 });

  const { id } = await params;
  const task = await prisma.task.findFirst({
    where: visibleTasks({
      id,
      status: { in: [...BOARD_COLUMNS] },
      OR: viewer.role === "admin" ? undefined : [
        { assignedToId: viewer.id },
        { watchers: { some: { userId: viewer.id } } },
        ...(viewer.role === "manager" && account.teamId ? [{ teamId: account.teamId }] : []),
      ],
    }),
    select: {
      timeLogs: {
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        select: { minutes: true, date: true, note: true, user: { select: { name: true } } },
      },
    },
  });
  if (!task) return new Response(null, { status: 404 });

  const logs: BoardTimeLog[] = task.timeLogs.map((log) => ({
    minutes: log.minutes,
    date: log.date.toISOString().slice(0, 10),
    userName: log.user.name,
    note: log.note,
  }));
  return Response.json(logs, { headers: { "Cache-Control": "private, no-store" } });
}
