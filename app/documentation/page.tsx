import Link from "next/link";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { getShellSession, preloadShell } from "@/lib/shell";
import { prisma } from "@/lib/prisma";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PaginationControls from "@/components/layout/PaginationControls";
import { MobileCard, MobileCardList, MobileField } from "@/components/ui/MobileCard";
import MobileFilters from "@/components/ui/MobileFilters";
import ActionMenu from "@/components/ui/ActionMenu";
import DeleteMenuAction from "@/components/ui/DeleteMenuAction";
import { getPage, getPagination, PAGE_SIZE } from "@/lib/pagination";
import { documentationText } from "@/lib/documentation";
import { documentGroup, documentRole, readableBy, visibilityLabels } from "@/lib/documentAccess";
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
  searchParams: Promise<{ tab?: string; q?: string; page?: string }>;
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
  const page = getPage(params.page);
  const q = typeof params.q === "string" ? params.q.trim() : "";

  const where: Prisma.DocumentationWhereInput = q ? {
    AND: [
      readableBy(userId),
      { OR: [
        { title: { contains: q } },
        { content: { contains: q } },
        { createdBy: { name: { contains: q } } },
        { createdById: userId, shares: { some: { user: { isActive: true, name: { contains: q } } } } },
      ] },
    ],
  } : documentGroup(userId, tab);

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
        _count: tab === "mine" || q ? {
          select: { shares: { where: { user: { isActive: true } } } },
        } : false,
        updatedAt: true,
        createdBy: { select: { name: true } },
      },
    }),
    prisma.documentation.count({ where }),
  ]);

  const documents = pages.map(doc => {
    const role = documentRole(userId, doc);
    const href = `/documentation/${doc.id}?workspace=1${q ? `&tab=${tab}&q=${encodeURIComponent(q)}&page=${page}` : ""}`;
    const text = documentationText(doc.content);
    const preview =
      text.length > PREVIEW_LENGTH
        ? `${text.slice(0, PREVIEW_LENGTH).trimEnd()}...`
        : text;
    const assigned = role !== "Owner" && (doc.visibility === "INTERNAL" || doc.shares.length > 0);
    const person = role === "Owner" ? "you" : doc.createdBy?.name ?? "Former employee";
    const actions = role !== "Read" ? (
      <ActionMenu label={`Actions for ${doc.title}`}>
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
    ) : null;
    return { doc, role, href, preview, actions, person, assigned } as const;
  });

  return (
    <DashboardLayout>
      <div className="docs-list mx-auto flex w-full max-w-7xl flex-col gap-3 px-3 py-4 sm:gap-6 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
        <header className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-semibold tracking-normal text-slate-950 sm:text-2xl">Documents</h1>
          <Link
            href="/documentation/new"
            className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg bg-slate-950 px-4 text-sm font-medium text-white transition hover:bg-slate-800"
          >
            <span aria-hidden className="text-xl leading-none">+</span>
            <span>New<span className="max-sm:sr-only"> document</span></span>
          </Link>
        </header>

        {q ? (
          <div className="flex items-center justify-between gap-2">
            <h2 className="min-w-0 break-words text-sm font-semibold text-slate-800 sm:text-base">
              Results for &ldquo;{q}&rdquo; ({totalPages})
            </h2>
            <a href={`/documentation?tab=${tab}`} className="shrink-0 py-3 text-sm font-medium text-purple-700">
              Clear search
            </a>
          </div>
        ) : (
          <nav aria-label="Document collections" className="flex gap-2 border-b border-slate-200">
            {Object.entries(tabs).map(([key, [label]]) => (
              <a key={key} href={`/documentation?tab=${key}`}
                aria-current={key === tab ? "page" : undefined}
                className={`flex-1 border-b-2 px-1 py-3 text-center text-sm font-medium transition sm:flex-none sm:px-3 ${key === tab
                  ? "border-purple-700 text-purple-800"
                  : "border-transparent text-slate-600 hover:text-purple-700"}`}>
                {label}
              </a>
            ))}
          </nav>
        )}

        <form role="search" className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:p-0">
          <MobileFilters active={q ? 1 : 0}>
            <div className="flex items-center gap-1 max-md:rounded-md max-md:border max-md:border-slate-200 md:p-1">
              <input type="hidden" name="tab" value={tab} />
              <input
                type="search"
                aria-label="Search all documents you can access"
                name="q"
                defaultValue={q}
                placeholder="Search all documents"
                className="h-11 min-w-0 flex-1 rounded-md border-0 px-2 text-base sm:px-3 sm:text-sm"
              />
              <button
                type="submit"
                className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md bg-purple-50 text-sm font-medium text-purple-800 hover:bg-purple-100 sm:px-4"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-5">
                  <circle cx="10.5" cy="10.5" r="7" />
                  <path d="m16 16 5 5" strokeLinecap="round" />
                </svg>
                <span className="max-sm:sr-only">Search</span>
              </button>
            </div>
          </MobileFilters>
        </form>

        {pages.length === 0 ? (
          <section className="rounded-lg border border-slate-200 bg-white p-8 text-center shadow-sm">
            <p className="text-sm font-medium text-slate-700">
              {q ? "No pages match that search." : "No docs yet."}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {q
                ? "Try other words, or reset the search."
                : tabs[tab][1]}
            </p>
          </section>
        ) : (
          <>
            <MobileCardList>
              {documents.map(({ doc, role, href, preview, actions, person, assigned }) => (
                <MobileCard
                  key={doc.id}
                  title={<span className="line-clamp-2">{doc.title}</span>}
                  subtitle={
                    <>
                      {role === "Owner" ? doc.createdBy?.name ?? "You" : person} &middot;{" "}
                      {role === "Owner"
                        ? doc.visibility === "ONLY_ME" ? "Owner" : doc.visibility === "INTERNAL" ? "Everyone" : `${doc._count.shares} assigned`
                        : role === "Write" ? "Read and write" : "Read only"}
                    </>
                  }
                  status={
                    <span className="rounded-full bg-purple-50 px-2.5 py-1 text-xs font-medium text-purple-800">
                      {visibilityLabels[doc.visibility]}
                    </span>
                  }
                  actions={
                    <>
                      <Link href={href} className="inline-flex min-h-11 items-center rounded-md bg-[#770FC2] px-3 text-sm font-medium text-white">
                        Open document
                      </Link>
                      {actions}
                    </>
                  }
                >
                  <MobileField label={assigned ? "Assigned by" : "Created by"}>
                    {role === "Owner" ? "You" : person}
                  </MobileField>
                  <div className="grid grid-cols-2 gap-3">
                    <MobileField label="Your permission"><PermissionBadge role={role} /></MobileField>
                    <MobileField label="Updated">{dateFormatter.format(doc.updatedAt)}</MobileField>
                  </div>
                  {role === "Owner" && doc.visibility !== "ONLY_ME" && (
                    <MobileField label="Assigned people">{doc.visibility === "INTERNAL" ? "Everyone" : doc._count.shares}</MobileField>
                  )}
                  <MobileField label="Preview">
                    <span className="line-clamp-3">{preview || "Images only"}</span>
                  </MobileField>
                </MobileCard>
              ))}
            </MobileCardList>
            <section className="hidden gap-4 md:grid md:grid-cols-2">
              {documents.map(({ doc, role, href, preview, actions, person, assigned }) => (
                <article
                  key={doc.id}
                  className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#A05DD0]/60"
                >
                  <div className="flex items-center justify-between gap-3">
                    <Link
                      href={href}
                      className="min-w-0 break-words text-base font-semibold text-slate-950 hover:text-[#770FC2]"
                    >
                      {doc.title}
                    </Link>
                    {actions}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium">
                    <span className="rounded-full bg-purple-50 px-2 py-1 text-purple-800">{visibilityLabels[doc.visibility]}</span>
                    <PermissionBadge role={role} />
                    {role === "Owner" && doc.visibility !== "ONLY_ME" && (
                      <span className="text-slate-500">{doc.visibility === "INTERNAL" ? "Everyone" : `${doc._count.shares} assigned`}</span>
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
                    {assigned ? "Assigned by " : "Created by "}
                    <span className="font-medium text-slate-800">
                      {person}
                    </span>
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <span>Updated {dateFormatter.format(doc.updatedAt)}</span>
                    <Link href={href} className="inline-flex shrink-0 items-center font-medium text-purple-700 hover:underline">
                      Open document &rarr;
                    </Link>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}

        {(totalPages > PAGE_SIZE || page > 1) && <PaginationControls
          page={page}
          total={totalPages}
          pageSize={PAGE_SIZE}
          basePath="/documentation"
          searchParams={{ tab, q }}
        />}
      </div>
    </DashboardLayout>
  );
}
