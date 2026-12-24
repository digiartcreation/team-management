import BackLink from "@/components/ui/BackLink";
import { redirect } from "next/navigation";
import { getShellSession, preloadShell } from "@/lib/shell";
import { prisma } from "@/lib/prisma";
import { getViewerAccount } from "@/lib/viewer";
import DashboardLayout from "@/components/layout/DashboardLayout";
import TaskForm from "@/components/tasks/TaskForm";
import { createTask } from "@/app/tasks/actions";
import { getTaskClientOptions } from "@/lib/taskClients";
import { getWatcherOptions } from "@/lib/taskWatchers";
import { epicOptions } from "@/lib/epics";

/** The dashboards a task can be added from, and where "Back" leads for each. */
const RETURN_PATHS: Record<string, { href: string; label: string }> = {
  "/": { href: "/", label: "Back to Dashboard" },
  "/manager": { href: "/manager", label: "Back to Dashboard" },
  "/member": { href: "/member", label: "Back to Dashboard" },
};

type NewTaskPageProps = {
  searchParams: Promise<{ from?: string; epicId?: string }>;
};

export default async function NewTaskPage({ searchParams }: NewTaskPageProps) {
  const session = await getShellSession();

  if (!session?.user) {
    redirect("/login");
  }

  preloadShell(session);

  const sessionUser = session.user as typeof session.user & {
    id?: string;
    role?: string;
  };
  const isAdmin = sessionUser.role === "admin";
  // Managers and employees both add work for their own team only.
  const scopedToTeam = !isAdmin;
  const isMember = sessionUser.role !== "admin" && sessionUser.role !== "manager";

  const { from, epicId } = await searchParams;
  const back = (from && RETURN_PATHS[from]) || {
    href: "/tasks",
    label: "Back to Tasks",
  };

  const currentUser = scopedToTeam
    ? await getViewerAccount(sessionUser.id)
    : null;

  const teamId = scopedToTeam ? currentUser?.teamId ?? "__no_team__" : undefined;

  const [epics, employees, teams, clients, watcherOptions] = await Promise.all([
    epicOptions(sessionUser),
    prisma.user.findMany({
      // An employee without a team can still add a task -- for themselves.
      // Inactive employees are not given new work.
      where:
        isMember && !currentUser?.teamId
          ? { id: sessionUser.id }
          : { isActive: true, ...(teamId ? { teamId } : {}) },
      orderBy: {
        name: "asc",
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
    }),
    prisma.team.findMany({
      where: teamId ? { id: teamId } : undefined,
      orderBy: {
        name: "asc",
      },
      select: {
        id: true,
        name: true,
      },
    }),
    getTaskClientOptions(),
    getWatcherOptions(),
  ]);

  return (
    <DashboardLayout>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <header>
          <BackLink href={back.href}>{back.label}</BackLink>
          <h1 className="mt-3 text-2xl font-semibold tracking-normal text-slate-950">
            Add Task
          </h1>
        </header>

        <TaskForm
          action={createTask}
          submitLabel="Create Task"
          pendingLabel="Creating Task..."
          employees={employees}
          teams={teams}
          watcherOptions={watcherOptions}
          clients={clients}
          returnTo={back.href}
          defaultAssigneeId={
            employees.some((employee) => employee.id === sessionUser.id)
              ? sessionUser.id
              : undefined
          }
          epics={epics}
          fixedTeam={scopedToTeam}
          defaultEpicId={epicId}
          defaultTeamId={currentUser?.teamId ?? epics.find(e => e.id === epicId)?.teamId ?? undefined}
        />
      </div>
    </DashboardLayout>
  );
}
