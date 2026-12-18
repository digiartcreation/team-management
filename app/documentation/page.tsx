import Link from "next/link";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { getShellSession, preloadShell } from "@/lib/shell";
import { prisma } from "@/lib/prisma";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PaginationControls from "@/components/layout/PaginationControls";
import ActionMenu from "@/components/ui/ActionMenu";
import DeleteMenuAction from "@/components/ui/DeleteMenuAction";
import { getPage, getPagination, PAGE_SIZE } from "@/lib/pagination";
import { documentationText } from "@/lib/documentation";
import { documentGroup, documentRole, visibilityLabels } from "@/lib/documentAccess";
import { activeViewer } from "@/lib/documentUsers";
import PermissionBadge from "@/components/documentation/PermissionBadge";
import { deleteDocumentation } from "@/app/documentation/actions";

const dateFormatter = new Intl.DateTimeFormat("en", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

/** How much of a page's text its card previews. */
const PREVIEW_LENGTH = 220;

type DocumentationPageProps = {
  searchParams: Promise<{ tab?: string; scope?: string; q?: string; page?: string }>;
};

export default async function DocumentationListPage({
  searchParams,
}: DocumentationPageProps) {
  const session = await getShellSession();

  if (!session?.user) {
    redirect("/login");
  }

  preloadShell(session);

  const userId = await activeViewer(session.user.id);
  if (!userId) redirect("/login");
  const params = await searchParams;
  const tabs = {
    mine: ["My documents", "Documents you create will appear here."],
    shared: ["Shared with me", "Documents assigned to you for reading or writing will appear here."],
  };
  const tab = params.tab === "shared" || params.tab === "team" ? "shared" : "mine";
  const includeOrganization = tab === "shared" && (params.scope === "all" || params.tab === "team");
  const page = getPage(params.page);
  const q = params.q?.trim();

  const where: Prisma.DocumentationWhereInput = {
    AND: [
      documentGroup(userId, tab, includeOrganization),
      q ? { OR: [
        { title: { contains: q } },
        { content: { contains: q } },
        { createdBy: { name: { contains: q } } },
        { createdById: userId, shares: { some: { user: { isActive: true, name: { contains: q } } } } },
      ] } : {},
    ],
  };

  const [pages, totalPages] = await Promise.all([
    prisma.documentation.findMany({
      where,
      ...getPagination(page),
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
        content: true,
        createdById: true,
        visibility: true,
        shares: { where: { userId }, select: { userId: true, canWrite: true } },
        _count: tab === "mine" ? {
          select: { shares: { where: { user: { isActive: true } } } },
        } : false,
        updatedAt: true,
        createdBy: { select: { name: true } },
      },
    }),
    prisma.documentation.count({ where }),
  ]);

  return (
    <DashboardLayout>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium uppercase tracking-normal text-slate-500">
              Docs
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-normal text-slate-950">
              Team Docs
            </h1>
          </div>
          <Link
            href="/documentation/new"
            className="inline-flex items-center justify-center rounded-md bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            New Page
          </Link>
        </header>

        <nav aria-label="Document collections" className="flex flex-wrap gap-2 border-b border-slate-200">
          {Object.entries(tabs).map(([key, [label]]) => (
            <a key={key} href={`/documentation?tab=${key}&q=${encodeURIComponent(q ?? "")}`}
              aria-current={key === tab ? "page" : undefined}
              className={`border-b-2 px-3 py-3 text-sm font-medium transition ${key === tab
                ? "border-purple-700 text-purple-800"
                : "border-transparent text-slate-600 hover:text-purple-700"}`}>
              {label}
            </a>
          ))}
        </nav>
        <form className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input type="hidden" name="tab" value={tab} />
            {tab === "shared" && (
              <select
                name="scope"
                aria-label="Shared document filter"
                defaultValue={includeOrganization ? "all" : "assigned"}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="assigned">Assigned to me</option>
                <option value="all">Include internal and public docs</option>
              </select>
            )}
            <input
              aria-label="Search documents"
              name="q"
              defaultValue={params.q ?? ""}
              placeholder={tab === "mine" ? "Search documents or assigned people" : "Search documents or owners"}
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-md bg-slate-950 px-4 py-2 text-sm font-medium text-white"
            >
              Search
            </button>
            {/* A plain link, a full page load like the form: in production a
                client-side hop that only changes the query string sometimes
                never finishes, leaving the old filters on screen. */}
            <a
              href={`/documentation?tab=${tab}`}
              className="inline-flex items-center justify-center rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Reset
            </a>
          </div>
        </form>

        {pages.length === 0 ? (
          <section className="rounded-lg border border-slate-200 bg-white p-8 text-center shadow-sm">
            <p className="text-sm font-medium text-slate-700">
              {q ? "No pages match that search." : "No docs yet."}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {q
                ? "Try other words, or reset the search."
                : includeOrganization ? "No shared, internal or public documents are available." : tabs[tab][1]}
            </p>
          </section>
        ) : (
          <section className="grid gap-4 md:grid-cols-2">
            {pages.map((doc) => {
              const role = documentRole(userId, doc);
              const text = documentationText(doc.content);
              const preview =
                text.length > PREVIEW_LENGTH
                  ? `${text.slice(0, PREVIEW_LENGTH).trimEnd()}...`
                  : text;

              return (
                <article
                  key={doc.id}
                  className="flex min-w-0 flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#A05DD0]/60"
                >
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      href={`/documentation/${doc.id}?workspace=1`}
                      className="min-w-0 break-words text-base font-semibold text-slate-950 hover:text-[#770FC2]"
                    >
                      {doc.title}
                    </Link>
                    {role !== "Read" ? (
                      <ActionMenu>
                        <Link
                          href={`/documentation/${doc.id}/edit`}
                          className="rounded px-3 py-2 text-sm text-[#1F2937] transition hover:bg-[#F3E8FF] hover:text-[#770FC2]"
                        >
                          {role === "Owner" ? "Edit & share" : "Edit"}
                        </Link>
                        {role === "Owner" && <DeleteMenuAction
                          id={doc.id}
                          action={deleteDocumentation}
                          message="Are you sure you want to delete this page?"
                        />}
                      </ActionMenu>
                    ) : null}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium">
                    <span className="rounded-full bg-purple-50 px-2 py-1 text-purple-800">{visibilityLabels[doc.visibility]}</span>
                    <PermissionBadge role={role} />
                    {role === "Owner" && doc.visibility !== "ONLY_ME" && (
                      <span className="text-slate-500">{doc._count.shares} assigned</span>
                    )}
                  </div>
                  {preview ? (
                    <p className="mt-3 line-clamp-2 break-words text-sm text-slate-600">
                      {preview}
                    </p>
                  ) : (
                    <p className="mt-2 text-sm italic text-slate-400">
                      Images only
                    </p>
                  )}
                  <p className="mt-auto break-words pt-3 text-xs text-slate-500">
                    {tab === "shared" && doc.shares.length > 0 ? "Assigned by " : "Created by "}
                    <span className="font-medium text-slate-800">
                      {role === "Owner" ? "you" : doc.createdBy?.name ?? "Former employee"}
                    </span>
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <span>Updated {dateFormatter.format(doc.updatedAt)}</span>
                    <Link href={`/documentation/${doc.id}?workspace=1`} className="font-medium text-purple-700 hover:underline">
                      Open document &rarr;
                    </Link>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        <PaginationControls
          page={page}
          total={totalPages}
          pageSize={PAGE_SIZE}
          basePath="/documentation"
          searchParams={{ tab, q, scope: includeOrganization ? "all" : undefined }}
        />
      </div>
    </DashboardLayout>
  );
}
