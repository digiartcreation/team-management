"use client";

import { useState } from "react";
import type { DocumentVisibility } from "@prisma/client";
import { visibilityLabels, type Share } from "@/lib/documentAccess";

export type SharingProps = {
  people?: { id: string; name: string; email: string }[];
  initialVisibility?: DocumentVisibility;
  initialShares?: Share[];
};

const descriptions = {
  ONLY_ME: "Only you can open and edit this document.",
  PRIVATE: "Only you and the people you select can open this document.",
  INTERNAL: "Everyone signed in can read. Select people to assign this document or allow edits.",
  PUBLIC: "Anyone with the link can read, including images and attachments. Only assigned writers and you can edit.",
};

export default function DocumentSharing({
  people, initialVisibility = "ONLY_ME", initialShares = [],
}: SharingProps) {
  const [visibility, setVisibility] = useState(initialVisibility);
  const [shares, setShares] = useState(initialShares);
  const [query, setQuery] = useState("");
  if (!people) return (
    <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
      {visibilityLabels[visibility]} &middot; You can write. Only the owner can change sharing.
    </p>
  );

  const selected = new Map(shares.map(s => [s.userId, s.canWrite]));
  const matches = people.filter(p => !selected.has(p.id) &&
    [p.name, p.email].some(value => value.toLowerCase().includes(query.trim().toLowerCase())));

  return (
    <fieldset id="sharing" className="min-w-0 scroll-mt-24 rounded-lg border border-slate-200 p-4 text-sm">
      <legend className="px-1 font-semibold text-slate-800">Who can access this document?</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {Object.entries(visibilityLabels).map(([value, label]) => (
          <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 font-medium ${visibility === value
            ? "border-purple-500 bg-purple-50 text-purple-900"
            : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}>
            <input type="radio" name="visibility" value={value} checked={visibility === value}
              onChange={() => setVisibility(value as DocumentVisibility)} className="accent-purple-700" />
            {label}
          </label>
        ))}
      </div>
      <p aria-live="polite" className={`mt-3 ${visibility === "PUBLIC" ? "text-amber-800" : "text-slate-600"}`}>
        {descriptions[visibility]}
      </p>
      {visibility !== "ONLY_ME" && (
        <div className="mt-4 border-t border-slate-200 pt-4">
          <p className="font-medium text-slate-800">Assigned people ({shares.length})</p>
          <p className="mt-1 text-xs text-slate-500">Read allows viewing. Write also allows editing the heading and content.</p>
          {visibility === "PRIVATE" && !shares.length && (
            <p className="mt-2 text-sm text-amber-800">Add at least one person for private sharing.</p>
          )}
          {people.filter(p => selected.has(p.id)).map(p => (
            <div key={p.id} className="mt-3 flex flex-wrap items-center gap-3">
              <input type="hidden" name={selected.get(p.id) ? "write" : "read"} value={p.id} />
              <span className="min-w-0 flex-1 basis-36 break-words font-medium">{p.name}
                <span className="block text-xs font-normal text-slate-500">{p.email}</span>
              </span>
              <select aria-label={`Access for ${p.name}`} value={selected.get(p.id) ? "write" : "read"}
                className="rounded-md border border-slate-300 bg-white px-3 py-2"
                onChange={event => setShares(shares.map(s => s.userId === p.id
                  ? { ...s, canWrite: event.target.value === "write" } : s))}>
                <option value="read">Read</option>
                <option value="write">Write</option>
              </select>
              <button type="button" aria-label={`Remove ${p.name}`} className="text-sm text-red-700 hover:underline"
                onClick={() => setShares(shares.filter(s => s.userId !== p.id))}>Remove</button>
            </div>
          ))}
          <input type="search" aria-label="Find people" placeholder="Find people by name or email"
            value={query} onChange={e => setQuery(e.target.value)}
            className="mt-4 w-full rounded-md border border-slate-300 px-3 py-2" />
          <div className="mt-1 max-h-40 divide-y divide-slate-100 overflow-auto">
            {matches.map(p => (
              <button key={p.id} type="button" className="flex w-full items-center justify-between gap-3 rounded px-3 py-2 text-left hover:bg-purple-50"
                onClick={() => { setShares([...shares, { userId: p.id, canWrite: false }]); setQuery(""); }}>
                <span className="min-w-0 break-words">{p.name}
                  <span className="block text-xs text-slate-500">{p.email}</span>
                </span>
                <span className="font-medium text-purple-700">Add</span>
              </button>
            ))}
            {!matches.length && <p className="p-3 text-slate-500">No more matching people.</p>}
          </div>
        </div>
      )}
    </fieldset>
  );
}
