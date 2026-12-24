import { notFound, redirect } from "next/navigation";
import DashboardLayout from "@/components/layout/DashboardLayout";
import BackLink from "@/components/ui/BackLink";
import { ideaAccess, ideaDescriptionHtml } from "@/lib/ideas";
import { prisma } from "@/lib/prisma";
import { getShellSession, preloadShell } from "@/lib/shell";
import IdeaForm from "./IdeaForm";

export default async function WriteIdeaPage({ searchParams }: {
  searchParams: Promise<{ id?: string }>;
}) {
  const session = await getShellSession();
  if (!session?.user) redirect("/login");
  preloadShell(session);
  const { user, mine } = await ideaAccess(session.user.id);
  const { id } = await searchParams;
  if (id !== undefined && (typeof id !== "string" || !id)) notFound();
  const idea = id ? await prisma.idea.findUnique({
    where: { id, ...mine },
    select: { title: true, description: true },
  }) : null;
  if (id && !idea) notFound();

  return (
    <DashboardLayout>
      <div className="docs-page mx-auto grid w-full max-w-4xl grid-cols-1 gap-4 px-3 py-3 sm:gap-6 sm:px-6 sm:py-6 lg:p-8">
        <header>
          <BackLink href="/ideas">Back to ideas</BackLink>
          <h1 className="mt-2 text-2xl font-semibold text-slate-950">{idea ? "Edit idea" : "New idea"}</h1>
          {!idea && <p className="mt-1 text-sm text-slate-600">
            Visible to {user.team ? `the ${user.team.name} team and admins` : "you and admins"}.
          </p>}
        </header>
        <IdeaForm key={id ?? "new"} id={id} initialTitle={idea?.title ?? ""}
          initialDescription={idea ? ideaDescriptionHtml(idea.description) : ""} />
      </div>
    </DashboardLayout>
  );
}
