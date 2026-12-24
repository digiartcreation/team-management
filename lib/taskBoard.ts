import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ACTIVE_USER, visibleTasks } from "@/lib/activeUsers";
import { COMPLETED_STALE_DAYS, formatTaskStatus } from "@/lib/taskStatus";

/**
 * The board's columns, in the order work moves through them. Reopened sits
 * before Completed rather than after it: a task that came back is waiting on
 * someone again, and belongs next to the other open work, not filed with the
 * finished.
 */
export const BOARD_COLUMNS = [
  "pending",
  "in_progress",
  "reopened",
  "completed",
] as const;

export type BoardStatus = (typeof BOARD_COLUMNS)[number];

/**
 * How many cards a column shows. The header still counts every task, so a
 * capped column reads as "25 of 60 shown" rather than quietly lying; the rest
 * are a click away on the Tasks page.
 */
const COLUMN_CARD_LIMIT = 25;

export type BoardCard = {
  number: number;
  epic: string | null;
  id: string;
  title: string;
  priority: string;
  clientName: string | null;
  clientWork: string | null;
  assigneeName: string | null;
  /** Everything logged against the task, rework included. */
  minutes: number;
  /** The share of that spent after a reopen. */
  reopenMinutes: number;
  reopenCount: number;
  /** The most recent note written against a reopen cycle, if any. */
  latestReopenNote: string | null;
  /** When the task was first completed (locked after that), as an ISO string. */
  completedAt: string | null;
  /**
   * Still sitting in Completed more than COMPLETED_STALE_DAYS (lib/taskStatus)
   * after it was first completed: due to be closed, so the card is outlined
   * in red.
   */
  completedStale: boolean;
  logCount: number;
};

export type BoardTimeLog = {
  minutes: number;
  /** The day the work was done, as "YYYY-MM-DD". */
  date: string;
  userName: string;
  note: string | null;
};

export type BoardColumn = {
  status: BoardStatus;
  label: string;
  /** Every task in this column, not just the ones with a card. */
  total: number;
  cards: BoardCard[];
};

/**
 * Every task in one column of a board, not just the ones with a card: the
 * dashboards' stat cards read these rather than counting the same tasks again.
 */
export function columnTotal(columns: BoardColumn[], status: BoardStatus) {
  return columns.find((column) => column.status === status)?.total ?? 0;
}

/**
 * Loads the dashboard board for whichever slice of tasks the caller owns --
 * everything for an admin, one team for a manager, one person for an employee.
 *
 * Pick the newest cards per column without losing the full counts. Only
 * these cards need details and time totals.
 */
export async function loadTaskBoard(
  where: Prisma.TaskWhereInput
): Promise<BoardColumn[]> {
  const scope = visibleTasks({ ...where, status: { in: [...BOARD_COLUMNS] } });
  const onBoard = await prisma.task.findMany({
    where: scope,
    // Most recently touched first, so a column opens on what moved last.
    orderBy: { updatedAt: "desc" },
    select: { id: true, status: true },
  });

  const columnIds = new Map<string, string[]>(BOARD_COLUMNS.map((status) => [status, []]));
  const totals = new Map<string, number>();

  for (const task of onBoard) {
    totals.set(task.status, (totals.get(task.status) ?? 0) + 1);
    const ids = columnIds.get(task.status);

    if (ids && ids.length < COLUMN_CARD_LIMIT) {
      ids.push(task.id);
    }
  }

  const shownIds = [...columnIds.values()].flat();
  const [cards, times] = shownIds.length
    ? await Promise.all([
        prisma.task.findMany({
          where: { AND: [scope, { id: { in: shownIds } }] },
          select: BOARD_CARD_SELECT,
        }),
        loadCardTimes(shownIds),
      ])
    : [[], new Map<string, CardTime>()] as const;
  const cardsById = new Map(cards.map((card) => [card.id, card]));

  return BOARD_COLUMNS.map((status) => ({
    status,
    label: formatTaskStatus(status),
    total: totals.get(status) ?? 0,
    // In the first query's order; a task deleted in between is left out.
    cards: (columnIds.get(status) ?? []).flatMap((id) => {
      const card = cardsById.get(id);
      return card ? [toBoardCard(card, times.get(id))] : [];
    }),
  }));
}

const BOARD_CARD_SELECT = {
  number: true,
  epic: { select: { name: true } },
  id: true,
  title: true,
  status: true,
  priority: true,
  clientWork: true,
  reopenCount: true,
  completedAt: true,
  client: { select: { name: true } },
  assignedTo: { select: { name: true } },
} satisfies Prisma.TaskSelect;

type BoardTask = Prisma.TaskGetPayload<{ select: typeof BOARD_CARD_SELECT }>;

const COMPLETED_STALE_MS = COMPLETED_STALE_DAYS * 24 * 60 * 60 * 1000;

type CardTime = Pick<BoardCard, "minutes" | "reopenMinutes" | "logCount" | "latestReopenNote">;

// Return one summary per card. Only tasks with rework need the additional
// lookup for the newest nonempty note, ordered as in the saved-time dialog.
async function loadCardTimes(ids: string[]) {
  const rows = await prisma.$queryRaw<{
    taskId: string;
    minutes: Prisma.Decimal;
    reopenMinutes: Prisma.Decimal;
    logCount: bigint;
    latestReopenNote: string | null;
  }[]>`
    SELECT l.taskId, SUM(l.minutes) AS minutes, COUNT(*) AS logCount,
           SUM(CASE WHEN l.reopenCycle > 0 THEN l.minutes ELSE 0 END) AS reopenMinutes,
           CASE WHEN MAX(l.reopenCycle) > 0 THEN (
             SELECT r.note FROM \`TaskTimeLog\` r
             WHERE r.taskId = l.taskId AND r.reopenCycle > 0 AND LENGTH(r.note) > 0
             ORDER BY r.date DESC, r.createdAt DESC LIMIT 1
           ) END AS latestReopenNote
    FROM \`TaskTimeLog\` l
    WHERE l.taskId IN (${Prisma.join(ids)})
    GROUP BY l.taskId
  `;
  return new Map(rows.map((row) => [row.taskId, {
    minutes: Number(row.minutes),
    reopenMinutes: Number(row.reopenMinutes),
    logCount: Number(row.logCount),
    latestReopenNote: row.latestReopenNote,
  }]));
}

function toBoardCard(task: BoardTask, time?: CardTime): BoardCard {
  return {
    id: task.id,
    number: task.number,
    epic: task.epic?.name ?? null,
    title: task.title,
    priority: task.priority,
    clientName: task.client?.name ?? null,
    clientWork: task.clientWork,
    assigneeName: task.assignedTo?.name ?? null,
    minutes: time?.minutes ?? 0,
    reopenMinutes: time?.reopenMinutes ?? 0,
    logCount: time?.logCount ?? 0,
    reopenCount: task.reopenCount,
    latestReopenNote: time?.latestReopenNote ?? null,
    completedAt: task.completedAt?.toISOString() ?? null,
    // Worked out here, on the server, so the page and the browser agree.
    completedStale:
      task.status === "completed" &&
      task.completedAt !== null &&
      Date.now() - task.completedAt.getTime() > COMPLETED_STALE_MS,
  };
}

/**
 * The tasks a person has been added to as a watcher, for the Watching board on
 * their dashboard: the same columns as their own board. Closed tasks are left
 * out, as on every board; time cannot be logged on them, and logging time is
 * what the board is for.
 */
export function loadWatchedBoard(userId: string) {
  return loadTaskBoard({ watchers: { some: { userId } } });
}

/** One person's board, for the admin dashboard's board-per-member view. */
export type BoardGroup = {
  /** The assignee's id, or "unassigned". */
  key: string;
  /** Null for the Unassigned board. */
  name: string | null;
  /** Every task on this person's board, across all four columns. */
  taskCount: number;
  /** Folded boards start with a count only. */
  columns?: BoardColumn[];
};

/**
 * Every active member, plus other active assignees with tasks. Keep the
 * unassigned group last. Only the viewer's own board starts expanded.
 */
export async function loadTaskBoardsByAssignee(viewerId?: string): Promise<BoardGroup[]> {
  const [people, totals] = await Promise.all([
    prisma.user.findMany({
      where: ACTIVE_USER,
      orderBy: { name: "asc" },
      select: { id: true, name: true, role: true },
    }),
    prisma.task.groupBy({
      by: ["assignedToId"],
      where: visibleTasks({ status: { in: [...BOARD_COLUMNS] } }),
      _count: { _all: true },
    }),
  ]);
  const counts = new Map(totals.map((row) => [row.assignedToId, row._count._all]));
  const groups: BoardGroup[] = people
    .filter((person) => person.role === "member" || counts.has(person.id))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ id, name }) => ({ key: id, name, taskCount: counts.get(id) ?? 0 }));

  if (counts.has(null)) {
    groups.push({ key: "unassigned", name: null, taskCount: counts.get(null)! });
  }

  const own = groups.find((group) => group.key === viewerId);
  if (own) own.columns = await loadTaskBoard({ assignedToId: own.key });
  return groups;
}
