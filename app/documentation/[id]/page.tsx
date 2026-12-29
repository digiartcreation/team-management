import Link from "next/link";
import BackLink from "@/components/ui/BackLink";
import { notFound, redirect } from "next/navigation";
import { getShellSession, preloadShell } from "@/lib/shell";
import { prisma } from "@/lib/prisma";
import { getPage } from "@/lib/pagination";
import DashboardLayout from "@/components/layout/DashboardLayout";
import CopyDocumentLink from "@/components/documentation/CopyDocumentLink";
import DeleteDocumentationButton from "@/components/documentation/DeleteDocumentationButton";
import { Breadcrumbs } from "@/components/documentation/FolderNavigation";
import DocumentTree from "@/components/documentation/DocumentTree";
import { collectionFolders, folderUrl } from "@/lib/documentFolders";
import { documentGroup, readableBy, documentRole, internalShares, visibilityLabels } from "@/lib/documentAccess";
import { activeViewer, documentPeople, visibleAssignments } from "@/lib/documentUsers";
import DocumentAssignments from "@/components/documentation/DocumentAssignments";
import DocumentBody, { documentBodySelect } from "@/components/documentation/DocumentBody";

const dateFormatter = new Intl.DateTimeFormat("en", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

type DocumentationViewPageProps = {
  searchParams: Promise<{ workspace?: string; q?: string; tab?: string; page?: string }>;
  params: Promise<{ id: string }>;
};

export default async function DocumentationViewPage({
  params,
  searchParams,
}: DocumentationViewPageProps) {
  const { id } = await params;
  const query = await searchParams;
  // Older copied links used the unqualified document URL, even for public pages.
  if (query.workspace !== "1") {
    const published = await prisma.documentation.findUnique({
      where: { id, visibility: "PUBLIC" },
      select: { id: true },
    });
    if (published) redirect(`/share/docs/${published.id}`);
  }

  const session = await getShellSession();
  const userId = await activeViewer(session?.user?.id);
  if (!session?.user || !userId) redirect("/login");
  preloadShell(session);

  const doc = await prisma.documentation.findUnique({
    where: { id, AND: readableBy(userId) },
    select: {
      ...documentBodySelect,
      folderId: true,
      createdById: true,
      visibility: true,
      shares: visibleAssignments(userId),
      createdAt: true,
      createdBy: { select: { name: true } },
    },
  });

  if (!doc) notFound();
  const role = documentRole(userId, doc);
  if (role === "Owner" && doc.visibility === "INTERNAL") {
    const people = await documentPeople(userId);
    doc.shares = internalShares(people, doc.shares).map((share, index) => ({
      ...share, user: { name: people[index].name },
    }));
  }
  const search = typeof query.q === "string" ? query.q.trim() : "";
  const tab = role === "Owner" ? "mine" : "shared";
  const inCollection = role === "Owner" || doc.visibility === "INTERNAL" || doc.shares.length > 0;
  const [folders, index] = inCollection ? await Promise.all([
    collectionFolders(userId, tab),
    prisma.documentation.findMany({
      where: documentGroup(userId, tab),
      orderBy: [{ folderId: "asc" }, { title: "asc" }, { id: "asc" }],
      select: { id: true, title: true, folderId: true },
    }),
  ]) : [[], []];
  const folderIndex = index.filter(item => item.folderId === doc.folderId);
  const position = folderIndex.findIndex(item => item.id === doc.id);
  const backHref = search
    ? `/documentation?tab=${query.tab === "shared" ? "shared" : "mine"}&q=${encodeURIComponent(search)}&page=${getPage(query.page)}`
    : `${folderUrl(tab, inCollection ? doc.folderId : null)}&page=${getPage(query.page)}`;

  return (
    <DashboardLayout>
      <div className="docs-page mx-auto flex w-full max-w-7xl flex-col gap-3 px-3 py-3 sm:gap-6 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
        <BackLink href={backHref}>
          {search ? "Back to search results" : "Back to Docs"}
        </BackLink>

        {inCollection && <Breadcrumbs folders={folders} folderId={doc.folderId} tab={tab} />}
        <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
          {index.length > 0 && <DocumentTree tab={tab} folders={folders} entries={index} activeId={doc.id} activeFolderId={doc.folderId} />}

          <article className={`min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 ${index.length > 0 ? "lg:col-start-2" : "lg:col-span-2"} xl:p-12`}>
            <header className="flex flex-col gap-4">
              <div className="min-w-0">
                <p className="mb-2 text-xs font-semibold text-purple-700">
                  {visibilityLabels[doc.visibility]}
                </p>
                <h1 className="break-words text-2xl font-semibold tracking-normal text-slate-950 sm:text-3xl">
                  {doc.title}
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                  Created{" "}
                  {dateFormatter.format(doc.createdAt)}
                  {doc.updatedAt.getTime() !== doc.createdAt.getTime()
                    ? ` · Updated ${dateFormatter.format(doc.updatedAt)}`
                    : null}
                </p>
              </div>
              <div className="grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap max-sm:[&>*:only-child]:col-span-2">
                {doc.visibility !== "ONLY_ME" && <CopyDocumentLink id={doc.id} isPublic={doc.visibility === "PUBLIC"} />}
                {role !== "Read" && <Link
                  href={`/documentation/${doc.id}/edit`}
                  className="inline-flex items-center justify-center rounded-md bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
                >
                  {role === "Owner" ? "Edit & share" : "Edit"}
                </Link>}
                {role === "Owner" && <DeleteDocumentationButton id={doc.id} />}
              </div>
            </header>

            <details className="mt-4 text-sm">
              <summary className="cursor-pointer font-medium text-purple-800">Access and sharing</summary>
              <DocumentAssignments doc={doc} role={role} />
            </details>

            <div className="mt-6 border-t border-slate-100 pt-2">
              <DocumentBody doc={doc} />
            </div>
            {position >= 0 && folderIndex.length > 1 && (
              <nav aria-label="Continue reading" className="mt-10 grid grid-cols-2 gap-4 border-t border-slate-200 pt-5 text-sm">
                {[folderIndex[position - 1], folderIndex[position + 1]].map((item, i) => item && (
                  <Link key={item.id} href={`/documentation/${item.id}?workspace=1`}
                    className={`min-w-0 break-words font-medium text-purple-800 hover:underline ${i ? "col-start-2 text-right" : ""}`}>
                    <span className="mb-1 block text-xs text-slate-500">{i ? "Next →" : "← Previous"}</span>
                    {item.title}
                  </Link>
                ))}
              </nav>
            )}
          </article>
        </div>
      </div>
    </DashboardLayout>
  );
}
