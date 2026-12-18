import Link from "next/link";
import type { DocumentVisibility } from "@prisma/client";
import type { Share } from "@/lib/documentAccess";

type Assignment = Share & { user: { name: string } };

type Props = {
  doc: { id: string; visibility: DocumentVisibility; shares: Assignment[] };
  role: "Owner" | "Read" | "Write";
};

function Person({ share }: { share: Assignment }) {
  const name = share.user.name.trim() || "Unnamed user";
  return (
    <li className="flex items-center gap-2 py-1.5">
      <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold uppercase text-slate-600">
        {name.slice(0, 1)}
      </span>
      <span className="min-w-0 flex-1 break-words text-sm text-slate-800">{name}</span>
      <span className={`rounded-md px-2 py-1 text-xs font-medium ${share.canWrite
        ? "bg-emerald-50 text-emerald-800" : "bg-blue-50 text-blue-800"}`}>
        {share.canWrite ? "Write" : "Read"}
      </span>
    </li>
  );
}

export default function DocumentAssignments({ doc, role }: Props) {
  const owner = role === "Owner";
  const shares = doc.visibility === "ONLY_ME" ? [] : doc.shares;
  const audience = {
    ONLY_ME: "Only you can open and edit this document.",
    PRIVATE: owner ? "Only you and assigned people have access." : "Shared privately with you.",
    INTERNAL: "Everyone signed in can read.",
    PUBLIC: "Anyone with the link can read without signing in.",
  };
  const limit = 3;
  return (
    <section aria-label="Document access" className="mt-4 border-t border-slate-100 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <h2 className="font-semibold text-slate-800">
          {owner ? `Assigned people (${shares.length})` : shares.length ? "Assigned to you" : "Your access"}
        </h2>
        {owner ? (
          <Link href={`/documentation/${doc.id}/edit#sharing`}
            className="font-medium text-purple-700 hover:underline">
            Manage access
          </Link>
        ) : (
          <span className="font-medium text-purple-800">
            {role === "Write" ? "Read and write" : "Read only"}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs leading-5 text-slate-500">{audience[doc.visibility]}</p>
      {owner && shares.length > 0 && (
        <ul className="mt-2 divide-y divide-slate-100">
          {shares.slice(0, limit).map(s => <Person key={s.userId} share={s} />)}
        </ul>
      )}
      {owner && shares.length > limit && (
        <details className="mt-1">
          <summary className="cursor-pointer py-1 text-xs font-medium text-purple-700">
            {shares.length - limit} more assigned
          </summary>
          <ul className="divide-y divide-slate-100">
            {shares.slice(limit).map(s => <Person key={s.userId} share={s} />)}
          </ul>
        </details>
      )}
    </section>
  );
}
