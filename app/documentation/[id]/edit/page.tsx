import BackLink from "@/components/ui/BackLink";
import { notFound, redirect } from "next/navigation";
import { getShellSession, preloadShell } from "@/lib/shell";
import { prisma } from "@/lib/prisma";
import DashboardLayout from "@/components/layout/DashboardLayout";
import DocumentationForm from "@/components/documentation/DocumentationForm";
import { updateDocumentation } from "@/app/documentation/actions";
import { writableBy } from "@/lib/documentAccess";
import { ownFolders, folderOptions } from "@/lib/documentFolders";
import { activeViewer, documentPeople } from "@/lib/documentUsers";

type EditDocumentationPageProps = {
  params: Promise<{ id: string }>;
};

export default async function EditDocumentationPage({
  params,
}: EditDocumentationPageProps) {
  const session = await getShellSession();

  if (!session?.user) {
    redirect("/login");
  }

  preloadShell(session);

  const userId = await activeViewer(session.user.id);
  if (!userId) redirect("/login");
  const { id } = await params;
  const doc = await prisma.documentation.findUnique({
    where: { id, AND: writableBy(userId) },
    select: {
      id: true,
      title: true,
      folderId: true,
      content: true,
      createdById: true,
      visibility: true,
      updatedAt: true,
      shares: { where: { user: { isActive: true } }, select: { userId: true, canWrite: true } },
    },
  });

  if (!doc) {
    notFound();
  }

  const owner = doc.createdById === userId;

  return (
    <DashboardLayout>
      <div className="docs-page mx-auto flex w-full max-w-5xl flex-col gap-3 px-3 py-3 sm:gap-6 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
        <header>
          <BackLink href={`/documentation/${doc.id}?workspace=1`}>Back to Page</BackLink>
          <h1 className="mt-1 text-xl sm:mt-3 sm:text-2xl font-semibold tracking-normal text-slate-950">
            Edit Page
          </h1>
        </header>

        <DocumentationForm
          folders={owner ? folderOptions(await ownFolders(userId)) : undefined}
          folderId={owner ? doc.folderId ?? undefined : undefined}
          people={owner ? await documentPeople(userId) : undefined}
          initialVisibility={doc.visibility}
          initialShares={owner ? doc.shares : undefined}
          action={updateDocumentation}
          submitLabel="Save Changes"
          pendingLabel="Saving..."
          cancelHref={`/documentation/${doc.id}?workspace=1`}
          page={{
            id: doc.id,
            version: doc.updatedAt.toISOString(),
            title: doc.title,
            content: doc.content,
          }}
        />
      </div>
    </DashboardLayout>
  );
}
