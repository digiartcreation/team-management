import Link from "next/link";
import BackLink from "@/components/ui/BackLink";
import { notFound, redirect } from "next/navigation";
import { getShellSession, preloadShell } from "@/lib/shell";
import { prisma } from "@/lib/prisma";
import { getPage } from "@/lib/pagination";
import DashboardLayout from "@/components/layout/DashboardLayout";
import CopyDocumentLink from "@/components/documentation/CopyDocumentLink";
import DeleteDocumentationButton from "@/components/documentation/DeleteDocumentationButton";
import { readableBy, documentRole, internalShares, visibilityLabels } from "@/lib/documentAccess";
import { activeViewer, documentPeople, visibleAssignments } from "@/lib/documentUsers";
import DocumentAssignments from "@/components/documentation/DocumentAssignments";
import DocumentBody, { documentBodySelect } from "@/components/documentation/DocumentBody";

const dateFormatter = new Intl.DateTimeFormat("en", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

/** How many titles the side index lists before it stops. */
const INDEX_LIMIT = 200;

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

  const [doc, index] = await Promise.all([
    prisma.documentation.findUnique({
      where: { id, AND: readableBy(userId) },
      select: {
        ...documentBodySelect,
        createdById: true,
        visibility: true,
        shares: visibleAssignments(userId),
        createdAt: true,
        createdBy: { select: { name: true } },
      },
    }),
    prisma.documentation.findMany({
      where: readableBy(userId), orderBy: { title: "asc" }, take: INDEX_LIMIT,
      select: { id: true, title: true },
    }),
  ]);

  if (!doc) notFound();
  const role = documentRole(userId, doc);
  if (role === "Owner" && doc.visibility === "INTERNAL") {
    const people = await documentPeople(userId);
    doc.shares = internalShares(people, doc.shares).map((share, index) => ({
      ...share, user: { name: people[index].name },
    }));
  }
  const search = typeof query.q === "string" ? query.q.trim() : "";
  const backHref = search
    ? `/documentation?tab=${query.tab === "shared" ? "shared" : "mine"}&q=${encodeURIComponent(search)}&page=${getPage(query.page)}`
    : role !== "Owner" && (doc.visibility === "INTERNAL" || doc.shares.length)
      ? "/documentation?tab=shared" : "/documentation";

  return (
    <DashboardLayout>
      <div className="docs-page mx-auto flex w-full max-w-7xl flex-col gap-3 px-3 py-3 sm:gap-6 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
        <BackLink href={backHref}>
          {search ? "Back to search results" : "Back to Docs"}
        </BackLink>

        <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
          <nav
            aria-label="Docs pages"
            className="hidden self-start rounded-lg border border-slate-200 bg-white p-3 shadow-sm lg:sticky lg:top-6 lg:block"
          >
            <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Pages
            </p>
            <ul className="grid max-h-[70vh] gap-0.5 overflow-y-auto">
              {index.map((entry) => (
                <li key={entry.id}>
                  {/* No prefetch: the index can list hundreds of documents,
                      each one a server request when prefetched in view. */}
                  <Link
                    href={`/documentation/${entry.id}?workspace=1`}
                    prefetch={false}
                    aria-current={entry.id === doc.id ? "page" : undefined}
                    className={`block break-words rounded px-2 py-1.5 text-sm transition ${
                      entry.id === doc.id
                        ? "bg-[#F3E8FF] font-medium text-[#770FC2]"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                    }`}
                  >
                    {entry.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-8">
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

            <DocumentAssignments doc={doc} role={role} />

            <DocumentBody doc={doc} />
          </article>
        </div>
      </div>
    </DashboardLayout>
  );
}
