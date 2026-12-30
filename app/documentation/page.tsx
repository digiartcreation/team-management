import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { getShellSession, preloadShell } from "@/lib/shell";
import { prisma } from "@/lib/prisma";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PaginationControls from "@/components/layout/PaginationControls";
import FormDialog from "@/components/ui/FormDialog";
import ExpandableEntry from "@/components/ui/ExpandableEntry";
import { Breadcrumbs, FolderDialog } from "@/components/documentation/FolderNavigation";
import CollectionTree from "@/components/documentation/CollectionTree";
import { collectionFolders, folderOptions, folderUrl, ownFolders } from "@/lib/documentFolders";
import ActionMenu from "@/components/ui/ActionMenu";
import DeleteMenuAction from "@/components/ui/DeleteMenuAction";
import { getPage, getPagination, PAGE_SIZE } from "@/lib/pagination";
import { documentationText } from "@/lib/documentation";
import { documentGroup, documentRole, readableBy, visibilityLabels } from "@/lib/documentAccess";
import { activeViewer } from "@/lib/documentUsers";
import PermissionBadge from "@/components/documentation/PermissionBadge";
import { deleteDocumentation, deleteFolder, moveDocument } from "@/app/documentation/actions";

const dateFormatter = new Intl.DateTimeFormat("en", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

/** How much of a page's text its card previews. */
const PREVIEW_LENGTH = 220;

type DocumentationPageProps = {
  searchParams: Promise<{ tab?: string; q?: string; page?: string; folder?: string }>;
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

  const folderId = !q && typeof params.folder === "string" && params.folder ? params.folder : null;
  const folders = q ? await ownFolders(userId) : await collectionFolders(userId, tab);
  const current = folders.find(folder => folder.id === folderId);
  if (folderId && !current) notFound();
  const childFolders = folders.filter(folder => folder.parentId === (current?.id ?? null));
  const options = tab === "mine" || q ? folderOptions(folders) : [];
  const destination = tab === "mine" ? current?.id : undefined;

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
  } : { ...documentGroup(userId, tab), folderId };

  const [pages, totalPages, treeEntries] = await Promise.all([
    prisma.documentation.findMany({
      where,
      ...getPagination(page),
      orderBy: q ? { updatedAt: "desc" } : [{ title: "asc" }, { id: "asc" }],
      select: {
        id: true,
        title: true,
        folderId: true,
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
    q ? Promise.resolve([] as { id: string; title: string; folderId: string | null }[]) : prisma.documentation.findMany({
      where: documentGroup(userId, tab),
      orderBy: [{ folderId: "asc" }, { title: "asc" }, { id: "asc" }],
      select: { id: true, title: true, folderId: true },
    }),
  ]);

  const documents = pages.map(doc => {
    const role = documentRole(userId, doc);
    const href = `/documentation/${doc.id}?workspace=1&tab=${tab}&page=${page}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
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
      <div className="docs-list mx-auto flex w-full max-w-7xl flex-col gap-4 px-3 py-4 sm:px-6 sm:py-6 md:gap-6 lg:px-8 lg:py-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-semibold tracking-normal text-slate-950 sm:text-2xl">Documents</h1>
          <div className="flex flex-wrap gap-2">
            {tab === "mine" && !q && <FolderDialog parentId={folderId} />}
            <Link
              href={destination ? `/documentation/new?folder=${destination}` : "/documentation/new"}
              className="inline-flex min-h-11 items-center justify-center gap-1 rounded-lg bg-slate-950 px-4 text-sm font-medium text-white transition hover:bg-slate-800"
            >
              <span aria-hidden className="text-xl leading-none">+</span>
              <span>New<span className="max-sm:sr-only"> document</span></span>
            </Link>
          </div>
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

        <form role="search" className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <input type="hidden" name="tab" value={tab} />
          <input type="search" aria-label="Search all documents" name="q" defaultValue={q} placeholder="Search all documents"
            className="h-11 min-w-0 flex-1 rounded-lg border-0 px-3 text-base sm:text-sm" />
          <div><button className="rounded-lg bg-purple-50 px-4 py-2.5 text-sm font-semibold text-purple-800 hover:bg-purple-100">Search</button></div>
        </form>

        <div className={`grid gap-4 lg:items-start ${q ? "grid-cols-1" : "lg:grid-cols-[270px_minmax(0,1fr)] lg:gap-6"}`}>
        {!q && <CollectionTree tab={tab} folders={folders} entries={treeEntries} activeFolderId={folderId} />}
        <div className="min-w-0">
        {!q && <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Breadcrumbs folders={folders} folderId={folderId} tab={tab} />
          {current && tab === "mine" && <div className="flex w-full items-center gap-2 sm:w-auto">
            <FolderDialog parentId={current.parentId} folder={current} />
            <FormDialog title="Delete folder?" trigger="Delete folder" submit="Delete folder" action={deleteFolder}
              className="inline-flex min-h-10 items-center rounded-lg border border-red-100 bg-white px-3 text-sm font-semibold text-red-700 shadow-sm hover:border-red-200 hover:bg-red-50">
              <input type="hidden" name="id" value={current.id} />
              <p className="break-words text-sm">Delete &ldquo;{current.name}&rdquo;? Only empty folders can be deleted.</p>
            </FormDialog>
          </div>}
        </div>}
        {!q && childFolders.length > 0 && <section aria-label="Folders" className="mb-4 md:hidden">
          <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Folders</h2>
          <ul className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {childFolders.map(folder => <li key={folder.id} className="border-b border-slate-100 last:border-b-0">
              <Link href={folderUrl(tab, folder.id)} prefetch={false}
                className="flex min-h-14 items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:bg-purple-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500">
                <svg aria-hidden className="size-5 shrink-0 text-purple-600" viewBox="0 0 24 24" fill="currentColor"><path d="M3 5.5A1.5 1.5 0 0 1 4.5 4h5l2 2H19a2 2 0 0 1 2 2v9.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5v-12Z" /></svg>
                <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{folder.name}</span>
                <svg aria-hidden className="size-4 shrink-0 text-slate-400" viewBox="0 0 16 16" fill="currentColor"><path d="m5 3 5 5-5 5V3Z" /></svg>
              </Link>
            </li>)}
          </ul>
        </section>}
        {!q && <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500 md:hidden">Documents</h2>}
        <section className="grid grid-cols-1 gap-4 md:block md:divide-y md:divide-slate-100 md:rounded-xl md:border md:border-slate-200 md:bg-white md:shadow-sm">
          {documents.length === 0 && (
            <div className="p-8 text-center text-sm text-slate-500">
              {q ? "No documents match this search." : current || folders.length ? "No documents at this level." : tabs[tab][1]}
            </div>
          )}
          {documents.map(({ doc, role, href, preview, actions, person, assigned }) => (
            <ExpandableEntry key={doc.id} name={doc.createdBy?.name ?? "Former employee"}
              title={doc.title} badge={visibilityLabels[doc.visibility]}
              className="flex min-w-0 items-start gap-3 p-3 sm:p-4 md:gap-4 md:p-5">
              <svg aria-hidden className="mt-0.5 hidden size-6 shrink-0 text-slate-400 md:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                <path d="M14 3H5v18h14V8zM14 3v5h5M8 12h8m-8 4h6"/>
              </svg>
              <div className="min-w-0 flex-1">
                <Link href={href} className="hidden font-semibold text-slate-950 hover:text-purple-800 [overflow-wrap:anywhere] md:inline">{doc.title}</Link>
                <p className="mt-0 line-clamp-2 break-words text-sm leading-6 text-slate-600 md:mt-1">{preview || "Images only"}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 sm:mt-3 sm:gap-y-2">
                  <PermissionBadge role={role} />
                  <span className="hidden md:inline">{visibilityLabels[doc.visibility]}</span>
                  {role === "Owner" && doc.visibility !== "ONLY_ME" && <span>{doc.visibility === "INTERNAL" ? "Everyone" : `${doc._count.shares} assigned`}</span>}
                  <span>{assigned ? "Assigned by" : "Created by"} {person}</span>
                  <span>Updated {dateFormatter.format(doc.updatedAt)}</span>
                  {role === "Owner" && options.length > 0 && (
                    <FormDialog title="Move document" trigger="Move" action={moveDocument} submit="Move document"
                      className="py-1 font-semibold text-purple-800 hover:underline max-md:min-h-11 max-md:text-sm">
                      <input type="hidden" name="id" value={doc.id} />
                      <label className="grid min-w-0 gap-2 text-sm font-medium text-slate-700">Destination
                        <select className="w-full rounded-lg border border-slate-300 px-3 py-2" name="folderId" defaultValue={doc.folderId ?? ""}>
                          <option value="">My documents</option>
                          {options.map(folder => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
                        </select>
                      </label>
                      <p className="text-sm text-slate-500">People with access keep their permissions and can see the new path.</p>
                    </FormDialog>
                  )}
                </div>
                <Link href={href} className="mt-1 inline-flex min-h-10 items-center text-sm font-semibold text-purple-800 md:hidden">
                  Open document &rarr;
                </Link>
              </div>
              {actions}
            </ExpandableEntry>
          ))}
        </section>
        {(totalPages > PAGE_SIZE || page > 1) && <PaginationControls
          page={page} total={totalPages} pageSize={PAGE_SIZE} basePath="/documentation"
          searchParams={{ tab, q, folder: folderId ?? undefined }}
        />}
        </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
