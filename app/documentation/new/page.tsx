import { activeViewer, documentPeople } from "@/lib/documentUsers";
import BackLink from "@/components/ui/BackLink";
import { redirect } from "next/navigation";
import { getShellSession, preloadShell } from "@/lib/shell";
import DashboardLayout from "@/components/layout/DashboardLayout";
import DocumentationForm from "@/components/documentation/DocumentationForm";
import { createDocumentation } from "@/app/documentation/actions";

export default async function NewDocumentationPage() {
  const session = await getShellSession();

  const userId = await activeViewer(session?.user?.id);
  if (!session?.user || !userId) {
    redirect("/login");
  }

  preloadShell(session);

  return (
    <DashboardLayout>
      <div className="docs-page mx-auto flex w-full max-w-5xl flex-col gap-3 px-3 py-3 sm:gap-6 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
        <header>
          <BackLink href="/documentation">
            Back to Docs
          </BackLink>
          <h1 className="mt-1 text-xl sm:mt-3 sm:text-2xl font-semibold tracking-normal text-slate-950">
            New Page
          </h1>
        </header>

        <DocumentationForm
          people={await documentPeople(userId)}
          action={createDocumentation}
          submitLabel="Create document"
          pendingLabel="Creating..."
          cancelHref="/documentation"
        />
      </div>
    </DashboardLayout>
  );
}
