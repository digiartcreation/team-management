import Link from "next/link";
import BackLink from "@/components/ui/BackLink";
import { Fragment } from "react";
import { notFound, redirect } from "next/navigation";
import { getShellSession, preloadShell } from "@/lib/shell";
import { prisma } from "@/lib/prisma";
import DashboardLayout from "@/components/layout/DashboardLayout";
import CopyDocumentLink from "@/components/documentation/CopyDocumentLink";
import DeleteDocumentationButton from "@/components/documentation/DeleteDocumentationButton";
import { readableBy, documentRole, visibilityLabels } from "@/lib/documentAccess";
import { activeViewer, visibleAssignments } from "@/lib/documentUsers";
import DocumentAssignments from "@/components/documentation/DocumentAssignments";
import { sanitizeDocumentationHtmlCached } from "@/lib/documentationCache";
import { formatFileSize, isImageType } from "@/lib/uploads";
import "ckeditor5/ckeditor5-content.css";

const dateFormatter = new Intl.DateTimeFormat("en", {
  year: "numeric",
  month: "short",
  day: "numeric",
});

/** How many titles the side index lists before it stops. */
const INDEX_LIMIT = 200;

type DocumentationViewPageProps = {
  params: Promise<{ id: string }>;
};

export default async function DocumentationViewPage({
  params,
}: DocumentationViewPageProps) {
  const session = await getShellSession();

  const userId = await activeViewer(session?.user?.id);
  if (session?.user && userId) preloadShell(session);

  const { id } = await params;

  const [doc, index] = await Promise.all([
    prisma.documentation.findUnique({
      where: { id, AND: readableBy(userId) },
      select: {
        id: true,
        title: true,
        content: true,
        createdById: true,
        visibility: true,
        shares: visibleAssignments(userId),
        createdAt: true,
        updatedAt: true,
        createdBy: { select: { name: true } },
        attachment: {
          select: { fileName: true, mimeType: true, size: true },
        },
      },
    }),
    userId ? prisma.documentation.findMany({
      where: readableBy(userId), orderBy: { title: "asc" }, take: INDEX_LIMIT,
      select: { id: true, title: true },
    }) : [],
  ]);

  if (!doc) {
    if (!userId) redirect("/login");
    notFound();
  }

  const role = userId ? documentRole(userId, doc) : "Read";
  const Layout = userId ? DashboardLayout : Fragment;
  // Cleaned on save as well; again here so a row written any other way still
  // cannot put script in front of the reader.
  const html = sanitizeDocumentationHtmlCached(doc.id, doc.updatedAt, doc.content);

  return (
    <Layout>
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {userId && <BackLink href={role === "Owner" ? "/documentation" :
          doc.shares.length ? "/documentation?tab=shared" : "/documentation?tab=team"}>
          Back to Docs
        </BackLink>}

        <div className={userId ? "grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]" : "mx-auto max-w-4xl"}>
          {userId && <nav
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
                    href={`/documentation/${entry.id}`}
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
          </nav>}

          <article className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="mb-2 text-xs font-semibold text-purple-700">
                  {visibilityLabels[doc.visibility]}
                </p>
                <h1 className="break-words text-2xl font-semibold tracking-normal text-slate-950 sm:text-3xl">
                  {doc.title}
                </h1>
                <p className="mt-2 text-sm text-slate-500">
                  {userId && <>Owner &middot; {doc.createdBy?.name ?? "Former employee"}{role === "Owner" && " (you)"} &middot; </>}Created{" "}
                  {dateFormatter.format(doc.createdAt)}
                  {doc.updatedAt.getTime() !== doc.createdAt.getTime()
                    ? ` · Updated ${dateFormatter.format(doc.updatedAt)}`
                    : null}
                </p>
              </div>
              {userId ? (
                <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                  {doc.visibility !== "ONLY_ME" && <CopyDocumentLink />}
                  {role !== "Read" && <Link
                    href={`/documentation/${doc.id}/edit`}
                    className="inline-flex items-center justify-center rounded-md bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
                  >
                    {role === "Owner" ? "Edit & share" : "Edit"}
                  </Link>}
                  {role === "Owner" && <DeleteDocumentationButton id={doc.id} />}
                </div>
              ) : null}
            </header>

            {userId && <DocumentAssignments doc={doc} role={role} />}

            <div
              className="ck-content doc-content mt-6"
              dangerouslySetInnerHTML={{ __html: html }}
            />

            {doc.attachment ? (
              <section className="mt-8 border-t border-slate-200 pt-5">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Attachment
                </h2>
                {isImageType(doc.attachment.mimeType) ? (
                  <a
                    href={`/api/documentation/${doc.id}/attachment`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 block w-fit max-w-full"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/documentation/${doc.id}/attachment`}
                      alt={doc.attachment.fileName}
                      className="max-h-[32rem] max-w-full rounded-md border border-slate-200"
                    />
                  </a>
                ) : null}
                <p className="mt-3 text-sm">
                  <a
                    href={`/api/documentation/${doc.id}/attachment`}
                    target="_blank"
                    rel="noreferrer"
                    className="break-all font-medium text-[#770FC2] hover:underline"
                  >
                    {doc.attachment.fileName}
                  </a>
                  <span className="ml-2 text-xs text-slate-500">
                    {formatFileSize(doc.attachment.size)}
                  </span>
                </p>
              </section>
            ) : null}
          </article>
        </div>
      </div>
    </Layout>
  );
}
