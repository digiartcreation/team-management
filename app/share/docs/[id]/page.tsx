import { notFound } from "next/navigation";
import DocumentBody, { documentBodySelect } from "@/components/documentation/DocumentBody";
import { prisma } from "@/lib/prisma";

// Recheck visibility on every visit, including visits by the owner.
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Shared document",
  description: "Read a shared document.",
  robots: { index: false, follow: false },
};

export default async function PublicDocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const doc = await prisma.documentation.findUnique({
    where: { id, visibility: "PUBLIC" },
    select: documentBodySelect,
  });
  if (!doc) notFound();

  return (
    <main className="mx-auto w-full max-w-4xl px-2 py-3 sm:px-6 sm:py-10">
      <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-10">
        <header className="border-b border-slate-200 pb-5">
          <h1 className="break-words text-2xl font-semibold text-slate-950 sm:text-3xl">
            {doc.title}
          </h1>
        </header>
        <DocumentBody doc={doc} />
      </article>
    </main>
  );
}
