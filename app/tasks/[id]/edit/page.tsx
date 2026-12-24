import BackLink from "@/components/ui/BackLink";
import { notFound, redirect } from "next/navigation";
import { getShellSession, preloadShell } from "@/lib/shell";
import { prisma } from "@/lib/prisma";
import { getViewerAccount } from "@/lib/viewer";
import DashboardLayout from "@/components/layout/DashboardLayout";
import TaskForm from "@/components/tasks/TaskForm";
import { updateTask } from "@/app/tasks/actions";
import { getTaskClientOptions } from "@/lib/taskClients";
import { getWatcherOptions } from "@/lib/taskWatchers";
import { epicOptions } from "@/lib/epics";

type EditTaskPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function EditTaskPage({ params }: EditTaskPageProps) {
  const session = await getShellSession();

  if (!session?.user) {
    redirect("/login");
  }

  preloadShell(session);

  const sessionUser = session.user as typeof session.user & {
    id?: string;
    role?: string;
  };

  const isMember = sessionUser.role !== "admin" && sessionUser.role !== "manager";
  // Managers and employees both edit within their own team only.
  const scopedToTeam = sessionUser.role !== "admin";

  const { id } = await params;

  const currentUser = scopedToTeam
    ? await getViewerAccount(sessionUser.id)
    : null;

  const teamId = scopedToTeam ? currentUser?.teamId ?? "__no_team__" : undefined;

  const [task, employees, teams] = await Promise.all([
    prisma.task.findUnique({
      // An employee can open only the tasks assigned to them.
      where: isMember
        ? { id, assignedToId: sessionUser.id }
        : { id, ...(teamId ? { teamId } : {}) },
      select: {
        id: true,
        title: true,
        number: true,
        epicId: true,
        description: true,
        assignedToId: true,
        teamId: true,
        clientId: true,
        clientWork: true,
        digitalMarketingAmount: true,
        videoWeightage: true,
        posterCount: true,
        status: true,
        priority: true,
        watchers: { select: { userId: true } },
      },
    }),
    prisma.user.findMany({
      // An employee without a team can only keep the task for themselves.
      // Inactive employees are not offered, unless this task is already
      // theirs: dropping them from the list would unassign it on save.
      where:
        isMember && !currentUser?.teamId
          ? { id: sessionUser.id }
          : {
              ...(teamId ? { teamId } : {}),
              OR: [{ isActive: true }, { tasks: { some: { id } } }],
            },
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
  ]);

  if (!task) {
    notFound();
  }

  const watcherIds = task.watchers.map((watcher) => watcher.userId);
  // Need the task itself, so they cannot join the Promise.all above.
  const [epics, clients, watcherOptions] = await Promise.all([
    epicOptions(sessionUser, task.epicId),
    getTaskClientOptions(task.clientId),
    getWatcherOptions(watcherIds),
  ]);

  return (
    <DashboardLayout>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <header>
          <BackLink href="/tasks">
            Back to Tasks
          </BackLink>
          <h1 className="mt-3 text-2xl font-semibold tracking-normal text-slate-950">
            Edit Task · TASK-{task.number}
          </h1>
        </header>

        <TaskForm
          action={updateTask}
          submitLabel="Update Task"
          pendingLabel="Updating Task..."
          employees={employees}
          teams={teams}
          epics={epics}
          fixedTeam={scopedToTeam}
          defaultTeamId={currentUser?.teamId ?? undefined}
          watcherOptions={watcherOptions}
          clients={clients}
          task={{
            ...task,
            watcherIds,
            digitalMarketingAmount: task.digitalMarketingAmount?.toNumber() ?? null,
            videoWeightage: task.videoWeightage?.toNumber() ?? null,
          }}
        />
      </div>
    </DashboardLayout>
  );
}
