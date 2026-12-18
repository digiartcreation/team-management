import Link from "next/link";
import type { DocumentVisibility } from "@prisma/client";
import type { Share } from "@/lib/documentAccess";
import PermissionBadge from "./PermissionBadge";

type Assignment = Share & { user: { name: string } };

type Props = {
  doc: {
    id: string;
    visibility: DocumentVisibility;
    createdBy: { name: string } | null;
    shares: Assignment[];
  };
  role: "Owner" | "Read" | "Write";
};

const audience = {
  ONLY_ME: "Only you can open and edit this document.",
  PRIVATE: "Only the owner and assigned people can open this document.",
  INTERNAL: "Everyone signed in can read this document.",
  PUBLIC: "Anyone with the link can read without signing in.",
};

export default function DocumentAssignments({ doc, role }: Props) {
  const owner = role === "Owner";
  const shares = doc.visibility === "ONLY_ME" ? [] : doc.shares;
  const assigned = shares.length > 0;
  const writers = shares.filter(share => share.canWrite).length;
  const ownerName = doc.createdBy?.name ?? "Former employee";

  return (
    <section aria-label="Document access" className="mt-4 rounded-lg border border-slate-200 p-3 sm:p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900">Document access</h2>
        {owner && (
          <Link href={`/documentation/${doc.id}/edit#sharing`}
            className="font-medium text-purple-700 hover:underline">
            Manage access
          </Link>
        )}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-xs text-slate-500">{assigned ? "Assigned by" : "Document owner"}</dt>
          <dd className="mt-1 [overflow-wrap:anywhere] font-medium text-slate-800">
            {ownerName}{owner && " (you)"}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Your permission</dt>
          <dd className="mt-1"><PermissionBadge role={role} /></dd>
        </div>
      </dl>
      <p className="mt-3 text-xs leading-5 text-slate-600">
        {audience[doc.visibility]}{" "}
        {role === "Write" && "You can edit the title and content. Only the owner can manage access or delete the document."}
      </p>
      {owner && doc.visibility !== "ONLY_ME" && (
        <div className="mt-3 border-t border-slate-200 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-medium text-slate-800">Assigned people ({shares.length})</h3>
            {assigned && <span className="text-xs text-slate-500">
              {shares.length - writers} read only &middot; {writers} read and write
            </span>}
          </div>
          {assigned ? (
            <ul className="mt-2 max-h-52 divide-y divide-slate-100 overflow-y-auto">
              {shares.map(share => (
                <li key={share.userId} className="flex items-center justify-between gap-2 py-2">
                  <span className="min-w-0 break-words text-slate-800">{share.user.name}</span>
                  <PermissionBadge role={share.canWrite ? "Write" : "Read"} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-slate-500">No one has been assigned directly.</p>
          )}
        </div>
      )}
    </section>
  );
}
