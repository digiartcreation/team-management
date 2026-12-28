import Link from "next/link";
import { getShellSession, preloadShell } from "@/lib/shell";
import { prisma } from "@/lib/prisma";
import { ideaAccess, ideaDescriptionHtml, isStage, stages } from "@/lib/ideas";
import { formatOfficeDate } from "@/lib/officeTime";
import { getPage, getPagination, PAGE_SIZE } from "@/lib/pagination";
import PaginationControls from "@/components/layout/PaginationControls";
import DashboardLayout from "@/components/layout/DashboardLayout";
import FormDialog from "@/components/ui/FormDialog";
import ExpandableEntry from "@/components/ui/ExpandableEntry";
import IdeaDescription from "./IdeaDescription";
import { deleteIdea } from "./actions";
import { redirect } from "next/navigation";
import { epicOptions } from "@/lib/epics";
import { decideIdea } from "./actions";

const field = "min-h-11 min-w-0 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-base font-normal sm:px-3 sm:text-sm";
const link = "inline-flex min-h-11 items-center py-2 text-sm font-medium text-purple-800 hover:underline";

export default async function IdeasPage({ searchParams }: {
  searchParams: Promise<{ page?: string; q?: string; status?: string; mine?: string }>;
}) {
  const session = await getShellSession();
  if (!session?.user) redirect("/login");
  preloadShell(session);
  const { user, visible, mine, admin, review } = await ideaAccess(session.user.id);
  const params = await searchParams;
  const page = getPage(params.page);
  const q = typeof params.q === "string" ? params.q.trim() : "";
  const status = typeof params.status === "string" && isStage(params.status) ? params.status : "";
  const own = params.mine === "1";
  const where = {
    AND: [
      own ? mine : visible,
      { OR: [{ author: { isActive: true } }, { authorId: null }] },
      ...(status ? [{ status }] : []),
      ...(q ? [{ OR: [{ title: { contains: q } }, { description: { contains: q } }, { author: { name: { contains: q } } }] }] : []),
    ],
  };
  const [ideas, total, employees, epics] = await Promise.all([
    prisma.idea.findMany({
      where, ...getPagination(page), orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      include: { author: { select: { name: true } }, team: { select: { name: true } }, task: { select: { id: true, number: true, title: true, assignedTo: { select: { name: true } }, epic: { select: { name: true } } } } },
    }),
    prisma.idea.count({ where }),
    review ? prisma.user.findMany({ where: { isActive: true, ...(admin ? {} : { teamId: user.teamId }) }, orderBy: { name: "asc" }, select: { id: true, name: true } }) : Promise.resolve([]),
    review ? epicOptions({ id: user.id, role: user.role }) : Promise.resolve([]),
  ]);
  const choices = Object.entries(stages).map(([key, stage]) => <option key={key} value={key}>{stage.label}</option>);
  return (
    <DashboardLayout>
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-4 px-3 py-4 sm:gap-6 sm:px-6 sm:py-6 lg:p-8">
        <header className="flex flex-wrap items-center justify-between gap-3 sm:flex-nowrap">
          <div className="contents sm:block">
            <h1 className="text-2xl font-semibold text-slate-950">Idea board</h1>
            <p className="text-sm text-slate-500 max-sm:order-last max-sm:w-full sm:mt-1">Share suggestions and follow their progress.</p>
          </div>
          <Link href="/ideas/write" className="inline-flex min-h-11 shrink-0 items-center rounded-lg bg-slate-950 px-4 text-sm font-medium text-white hover:bg-slate-800">
            + New idea
          </Link>
        </header>
        <form className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:gap-3 sm:p-4 md:flex">
          <input type="search" name="q" aria-label="Search ideas" placeholder="Search ideas or authors" defaultValue={q} className={field + " col-span-2 md:flex-1"} />
          <select name="mine" aria-label="Show ideas" defaultValue={own ? "1" : ""} className={field + " md:w-auto"}>
            <option value="">All ideas</option>
            <option value="1">My ideas</option>
          </select>
          <select name="status" aria-label="Filter by status" defaultValue={status} className={field + " md:w-auto"}>
            <option value="">All statuses</option>{choices}
          </select>
          <button className="min-h-11 rounded-lg bg-purple-50 px-5 py-2 text-sm font-semibold text-purple-800 hover:bg-purple-100">Apply</button>
          <Link href="/ideas" className="inline-flex min-h-11 items-center justify-center text-sm font-medium text-slate-600 hover:underline">Reset</Link>
        </form>
        {!ideas.length && <div className="grid justify-items-center gap-3 rounded-xl border border-dashed border-purple-200 bg-white px-4 py-16 text-center">
          <svg aria-hidden viewBox="0 0 24 24" className="size-12 rounded-xl bg-purple-50 p-2 text-purple-700" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round">
            <path d="M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9zM9 20h6m-5 3h4"/>
          </svg>
          <h2 className="font-semibold text-slate-900">{q || status || own || page > 1 ? "No matching ideas" : "What could we improve?"}</h2>
          {q || status || own || page > 1 ? <Link className={link} href="/ideas">See all ideas</Link> :
            <p className="text-sm text-slate-500">Use New idea to suggest a change for your team.</p>}
        </div>}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {ideas.map(idea => {
            const author = user.id === idea.authorId;
            const canReview = review && (admin || idea.teamId === user.teamId);
            const stage = isStage(idea.status) ? stages[idea.status] : stages.proposed;
            return (
              <ExpandableEntry key={idea.id} name={idea.author?.name ?? "Former employee"}
                title={idea.title} badge={stage.label}
                className="flex min-w-0 flex-col gap-3 p-4 md:h-full md:gap-4 md:rounded-xl md:border md:border-slate-200 md:bg-white md:p-5 md:shadow-sm">
                <div className="hidden flex-wrap items-center justify-between gap-2 md:flex">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${stage.tone}`}>{stage.label}</span>
                  <span className="text-xs text-slate-500">{formatOfficeDate(idea.createdAt)}</span>
                </div>
                <h2 className="break-words text-lg font-semibold leading-snug text-slate-950">{idea.title}</h2>
                <IdeaDescription html={ideaDescriptionHtml(idea.description, idea.id)} />
                {idea.decisionNote && <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700"><strong>Decision note:</strong> {idea.decisionNote}</p>}
                {idea.task && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">Implementation: <Link className="font-semibold underline" href={`/tasks/${idea.task.id}/edit`}>Task #{idea.task.number}: {idea.task.title}</Link> · Owner: {idea.task.assignedTo?.name ?? "Unassigned"}{idea.task.epic && <> · Epic: {idea.task.epic.name}</>}</p>}
                <p className="mt-auto break-words text-xs text-slate-500">
                  <strong className="font-semibold text-slate-700">{author ? "You" : idea.author?.name ?? "Former employee"}</strong>
                  {idea.team && ` · ${idea.team.name}`}
                  <span className="md:hidden"> · {formatOfficeDate(idea.createdAt)}</span>
                </p>
                {(author || canReview) && <div className="flex flex-wrap gap-x-5 border-t border-slate-100 pt-2">
                  {author && <Link href={`/ideas/write?id=${idea.id}`} className={link}>Edit</Link>}
                  {canReview && idea.status === "proposed" && <FormDialog title="Accept idea and assign work" trigger="Accept" submit="Accept and create task" action={decideIdea} className={link}>
                    <input type="hidden" name="id" value={idea.id} /><input type="hidden" name="decision" value="accepted" />
                    <p className="text-sm text-slate-600">Accepting creates an implementation task linked to this idea.</p>
                    <label className="grid gap-2 text-sm font-medium">Task owner<select required name="assignedToId" className={field}><option value="">Choose an employee</option>{employees.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
                    <label className="grid gap-2 text-sm font-medium">Epic (optional)<select name="epicId" className={field}><option value="">No Epic</option>{epics.map(epic => <option key={epic.id} value={epic.id}>{epic.name}</option>)}</select></label>
                    <label className="grid gap-2 text-sm font-medium">Response to submitter<textarea name="note" maxLength={2000} rows={3} className={field} placeholder="Optional note" /></label>
                  </FormDialog>}
                  {canReview && idea.status === "proposed" && <FormDialog title="Decline idea" trigger="Decline" submit="Decline idea" action={decideIdea} className="inline-flex min-h-11 items-center text-sm font-medium text-rose-700 hover:underline">
                    <input type="hidden" name="id" value={idea.id} /><input type="hidden" name="decision" value="declined" />
                    <label className="grid gap-2 text-sm font-medium">Reason for declining<textarea name="note" required maxLength={2000} rows={4} className={field} placeholder="Explain the decision to the submitter" /></label>
                  </FormDialog>}
                  {(author || admin) && <FormDialog title="Delete idea?" trigger="Delete" submit="Delete idea" action={deleteIdea} className="ml-auto min-h-11 py-2 text-sm font-medium text-red-700 hover:underline">
                    <input type="hidden" name="id" value={idea.id} />
                    <p className="break-words text-sm">“{idea.title}” will be permanently deleted.</p>
                  </FormDialog>}
                </div>}
              </ExpandableEntry>
            );
          })}
        </div>
        {(total > PAGE_SIZE || page > 1) && <PaginationControls basePath="/ideas" page={page} pageSize={PAGE_SIZE} total={total}
          searchParams={{ q, status, mine: own ? "1" : "" }} />}
      </div>
    </DashboardLayout>
  );
}
