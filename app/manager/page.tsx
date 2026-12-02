import { redirect } from "next/navigation";
import { getShellSession, preloadShell } from "@/lib/shell";
import { prisma } from "@/lib/prisma";
import { getViewerAccount } from "@/lib/viewer";
import StatCard from "@/components/dashboard/StatCard";
import TaskBoard from "@/components/dashboard/TaskBoard";
import WatchingBoard from "@/components/dashboard/WatchingBoard";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { columnTotal, loadTaskBoard, loadWatchedBoard } from "@/lib/taskBoard";
import { officeDate } from "@/lib/officeTime";

// Only used by the welcome header, which is commented out for now.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function formatRole(role?: string | null) {
  return role === "member" ? "employee" : role;
}

function todayInputValue() {
  return officeDate(new Date()).toISOString().slice(0, 10);
}

export default async function ManagerDashboardPage() {
  const session = await getShellSession();

  if (!session?.user) {
    redirect("/login");
  }

  preloadShell(session);

  const sessionUser = session.user as typeof session.user & {
    id?: string;
    role?: string;
  };

  if (sessionUser.role === "member") {
    redirect("/member");
  }

  // The team is known from the shell's account read (request-cached), so the
  // team board starts alongside the rest instead of after the lookup below.
  const viewerTeamId = (await getViewerAccount(sessionUser.id))?.teamId ?? null;

  const [watched, manager, earlyBoard] = await Promise.all([
    // A manager can be added as a watcher on any team’s task, team or not.
    loadWatchedBoard(sessionUser.id ?? "__no_user__"),
    prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: {
        name: true,
        role: true,
        teamId: true,
        team: {
          select: {
            name: true,
            _count: {
              select: {
                members: true,
                tasks: true,
              },
            },
          },
        },
      },
    }),
    viewerTeamId ? loadTaskBoard({ teamId: viewerTeamId }) : null,
  ]);

  if (!manager?.teamId || !manager.team) {
    return (
      <DashboardLayout>
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <header className="brand-hero rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm font-medium uppercase tracking-normal text-slate-500">
              Digiart Creation
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-slate-950">
              Manager Dashboard
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Welcome back, {session.user.name}
            </p>
          </header>
          <section className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm">
            <p className="text-sm font-medium text-slate-700">
              You are not assigned to a team yet.
            </p>
          </section>
          <WatchingBoard columns={watched} today={todayInputValue()} />
        </div>
      </DashboardLayout>
    );
  }

  // Same team as the early read in all but a race with a team change.
  const board =
    earlyBoard && viewerTeamId === manager.teamId
      ? earlyBoard
      : await loadTaskBoard({ teamId: manager.teamId });

  // The stat cards count the same tasks as the board's column headers.
  const backlogTasks = columnTotal(board, "pending");
  const inProgressTasks = columnTotal(board, "in_progress");
  const completedTasks = columnTotal(board, "completed");
  const reopenedTasks = columnTotal(board, "reopened");

  return (
    <DashboardLayout>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Welcome header hidden so the task board leads the page.
        <header className="brand-hero flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-normal text-slate-500">
              Digiart Creation
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-slate-950">
              Manager Dashboard
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Welcome back, {manager.name}
            </p>
          </div>
          <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-normal text-slate-500">
              Role
            </p>
            <p className="mt-1 text-sm font-semibold capitalize text-slate-950">
              {formatRole(manager.role)}
            </p>
          </div>
        </header>
        */}

        <TaskBoard
          heading="Team Task Board"
          description="Your team's tasks by stage. Drag a card to a new column to move its status."
          columns={board}
          today={todayInputValue()}
          dashboardPath="/manager"
        />

        <WatchingBoard columns={watched} today={todayInputValue()} />

        <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard
            label="Assigned Team"
            value={1}
            description={manager.team.name}
          />
          <StatCard
            label="Team Members"
            value={manager.team._count.members}
            description="Employees in your team"
          />
          <StatCard
            label="Team Tasks"
            value={manager.team._count.tasks}
            description="Tasks linked to your team"
          />
          <StatCard
            label="Backlog"
            value={backlogTasks}
            description="Team tasks not started yet"
          />
          <StatCard
            label="In Progress"
            value={inProgressTasks}
            description="Team tasks underway"
          />
          <StatCard
            label="Completed"
            value={completedTasks}
            description="Team tasks finished"
          />
          <StatCard
            label="Reopened"
            value={reopenedTasks}
            description="Sent back for rework"
          />
        </section>
      </div>
    </DashboardLayout>
  );
}
