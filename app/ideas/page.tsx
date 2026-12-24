import Link from "next/link";
import { getShellSession, preloadShell } from "@/lib/shell";
import { prisma } from "@/lib/prisma";
import { ideaAccess, isStage, stages } from "@/lib/ideas";
import { formatOfficeDate } from "@/lib/officeTime";
import { getPage, getPagination, PAGE_SIZE } from "@/lib/pagination";
import PaginationControls from "@/components/layout/PaginationControls";
import DashboardLayout from "@/components/layout/DashboardLayout";
import FormDialog from "@/components/ui/FormDialog";
import { deleteIdea, reviewIdea, saveIdea } from "./actions";
import { redirect } from "next/navigation";

const field = "min-w-0 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-normal";
const link = "py-2 text-sm font-medium text-purple-800 hover:underline";

function IdeaForm({ idea, audience }: {
  idea?: { id: string; title: string; description: string };
  audience?: string;
}) {
  return (
    <FormDialog title={idea ? "Edit idea" : "New idea"} trigger={idea ? "Edit" : "+ New idea"}
      submit={idea ? "Save changes" : "Submit idea"} action={saveIdea}
      className={idea ? link : "shrink-0 rounded-lg bg-slate-950 px-4 py-3 text-sm font-medium text-white hover:bg-slate-800"}>
      {idea && <input type="hidden" name="id" value={idea.id} />}
      <label className="grid gap-2 text-sm font-medium">Title
        <input name="title" maxLength={150} required defaultValue={idea?.title} className={field} placeholder="Give your idea a short title" />
      </label>
      <label className="grid gap-2 text-sm font-medium">Description
        <textarea name="description" rows={6} required maxLength={5000} defaultValue={idea?.description} className={field}
          placeholder="What could we improve? Describe the change and who it would help." />
      </label>
      {!idea && <p className="text-sm text-slate-500">Visible to {audience ? `the ${audience} team and admins` : "you and admins"}.</p>}
    </FormDialog>
  );
}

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
  const [ideas, total] = await Promise.all([
    prisma.idea.findMany({
      where, ...getPagination(page), orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      include: { author: { select: { name: true } }, team: { select: { name: true } } },
    }),
    prisma.idea.count({ where }),
  ]);
  const choices = Object.entries(stages).map(([key, stage]) => <option key={key} value={key}>{stage.label}</option>);
  return (
    <DashboardLayout>
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:p-8">
        <header className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-slate-950">Idea board</h1>
            <p className="mt-1 text-sm text-slate-500">Share suggestions and follow their progress.</p>
          </div>
          <IdeaForm audience={user.team?.name} />
        </header>
        <form className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:flex">
          <input type="search" name="q" aria-label="Search ideas" placeholder="Search ideas or authors" defaultValue={q} className={field + " col-span-2 md:flex-1"} />
          <select name="mine" aria-label="Show ideas" defaultValue={own ? "1" : ""} className={field + " md:w-auto"}>
            <option value="">All ideas</option>
            <option value="1">My ideas</option>
          </select>
          <select name="status" aria-label="Filter by status" defaultValue={status} className={field + " md:w-auto"}>
            <option value="">All statuses</option>{choices}
          </select>
          <button className="rounded-lg bg-purple-50 px-5 py-2 text-sm font-semibold text-purple-800 hover:bg-purple-100">Apply</button>
          <Link href="/ideas" className="self-center text-center text-sm font-medium text-slate-600 hover:underline">Reset</Link>
        </form>
        {!ideas.length && <div className="grid justify-items-center gap-3 rounded-xl border border-dashed border-purple-200 bg-white px-4 py-16 text-center">
          <svg aria-hidden viewBox="0 0 24 24" className="size-12 rounded-xl bg-purple-50 p-2 text-purple-700" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round">
            <path d="M9 17c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9zM9 20h6m-5 3h4"/>
          </svg>
          <h2 className="font-semibold text-slate-900">{q || status || own || page > 1 ? "No matching ideas" : "What could we improve?"}</h2>
          {q || status || own || page > 1 ? <Link className={link} href="/ideas">See all ideas</Link> :
            <p className="text-sm text-slate-500">Use New idea to suggest a change for your team.</p>}
        </div>}
        <div className="grid gap-4 md:grid-cols-2">
          {ideas.map(idea => {
            const author = user.id === idea.authorId;
            const canReview = review && (admin || idea.teamId === user.teamId);
            const stage = isStage(idea.status) ? stages[idea.status] : stages.proposed;
            return (
              <article key={idea.id} className="flex min-w-0 flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${stage.tone}`}>{stage.label}</span>
                  <span className="text-xs text-slate-500">{formatOfficeDate(idea.createdAt)}</span>
                </div>
                <h2 className="break-words text-lg font-semibold leading-snug text-slate-950">{idea.title}</h2>
                <p className="max-h-64 overflow-y-auto whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">{idea.description}</p>
                <p className="mt-auto break-words text-xs text-slate-500">
                  <strong className="font-semibold text-slate-700">{author ? "You" : idea.author?.name ?? "Former employee"}</strong>
                  {idea.team && ` · ${idea.team.name}`}
                </p>
                {(author || canReview) && <div className="flex flex-wrap gap-x-5 border-t border-slate-100 pt-2">
                  {author && <IdeaForm idea={idea} />}
                  {canReview && <FormDialog title="Update status" trigger="Update status" submit="Save status" action={reviewIdea} className={link}>
                    <input type="hidden" name="id" value={idea.id} />
                    <label className="grid gap-2 break-words text-sm font-medium">{idea.title}
                      <select name="status" aria-label="Status" defaultValue={idea.status} className={field}>{choices}</select>
                    </label>
                  </FormDialog>}
                  {(author || admin) && <FormDialog title="Delete idea?" trigger="Delete" submit="Delete idea" action={deleteIdea} className="ml-auto py-2 text-sm font-medium text-red-700 hover:underline">
                    <input type="hidden" name="id" value={idea.id} />
                    <p className="break-words text-sm">“{idea.title}” will be permanently deleted.</p>
                  </FormDialog>}
                </div>}
              </article>
            );
          })}
        </div>
        {(total > PAGE_SIZE || page > 1) && <PaginationControls basePath="/ideas" page={page} pageSize={PAGE_SIZE} total={total}
          searchParams={{ q, status, mine: own ? "1" : "" }} />}
      </div>
    </DashboardLayout>
  );
}
