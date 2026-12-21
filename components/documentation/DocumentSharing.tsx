"use client";

import { useState } from "react";
import type { DocumentVisibility } from "@prisma/client";
import PeoplePicker from "@/components/ui/PeoplePicker";
import { internalShares, visibilityLabels, type Share } from "@/lib/documentAccess";

export type SharingProps = {
  people?: { id: string; name: string; email: string }[];
  initialVisibility?: DocumentVisibility;
  initialShares?: Share[];
};

const descriptions = {
  ONLY_ME: "Only you can read and edit this document.",
  PRIVATE: "Only you and the people you select can open this document.",
  INTERNAL: "Everyone signed in can read. Only you and assigned writers can edit.",
  PUBLIC: "Anyone with the link can read without signing in, including images and attachments. Editing requires sign-in and write access.",
};

export default function DocumentSharing({
  people, initialVisibility = "ONLY_ME", initialShares = [],
}: SharingProps) {
  const [visibility, setVisibility] = useState(initialVisibility);
  const [manualShares, setShares] = useState(() =>
    initialVisibility === "INTERNAL" ? initialShares.filter(s => s.canWrite) : initialShares
  );
  const [internalPermissions, setInternalPermissions] = useState<Share[]>();
  const [showPicker, setShowPicker] = useState(false);

  if (!people) return (
    <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
      {visibilityLabels[visibility]} &middot; You can write. Only the owner can change sharing.
    </p>
  );

  const isPrivate = visibility === "PRIVATE";
  const isInternal = visibility === "INTERNAL";
  const shares = isInternal ? internalShares(people, internalPermissions ?? manualShares) : manualShares;
  const selected = new Map(shares.map(s => [s.userId, s.canWrite]));
  const writers = shares.filter(s => s.canWrite).length;
  const privateRequirement = "Select at least one person for a private document.";

  return (
    <div id="sharing" className="grid scroll-mt-24 gap-4 border-t border-slate-200 pt-4">
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium text-slate-700">Who can access this document?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Object.entries(visibilityLabels).map(([value, label]) => (
            <label key={value} className="flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm text-gray-800 has-checked:border-[#A05DD0] has-checked:bg-[#F8F7FB]">
              <input
                type="radio"
                name="visibility"
                value={value}
                checked={visibility === value}
                onChange={() => {
                  setVisibility(value as DocumentVisibility);
                  setShowPicker(false);
                }}
                className="accent-[#770FC2]"
              />
              {label}
            </label>
          ))}
        </div>
        <p aria-live="polite" className="text-xs leading-5 text-slate-500">
          {descriptions[visibility]}
          {visibility === "ONLY_ME" && initialShares.length > 0 && " Saving will remove all assignments."}
        </p>
      </fieldset>

      {visibility !== "ONLY_ME" && (
        isInternal || isPrivate || shares.length > 0 || showPicker ? (
          <PeoplePicker
            allowSelectAll
            selectionLocked={isInternal}
            people={people}
            selectedIds={shares.map(s => s.userId)}
            onSelectionChange={ids => setShares(ids.map(userId => ({
              userId, canWrite: selected.get(userId) ?? false,
            })))}
            name={id => selected.get(id) ? "write" : "read"}
            groupLabel="assigned people"
            legend={isInternal || shares.length
              ? `Assigned people (${shares.length}) · ${shares.length - writers} read · ${writers} write`
              : isPrivate ? "Assign people (required)" : "Assign people (optional)"}
            legendClassName="mb-2 text-sm font-medium text-slate-700"
            hint={`${isPrivate && !shares.length ? privateRequirement : "Assigned documents appear in Shared with me."} Read allows viewing. Write also allows editing.`}
            requiredMessage={isPrivate ? privateRequirement : undefined}
            selectionControl={(id, name) => (
              <select
                aria-label={`Access for ${name}`}
                className="mx-1 shrink-0 rounded-full border border-purple-200 bg-white px-2 py-1 text-xs font-medium"
                value={selected.get(id) ? "write" : "read"}
                onChange={event => {
                  const canWrite = event.target.value === "write";
                  const update = isInternal ? setInternalPermissions : setShares;
                  update(shares.map(s => s.userId === id ? { ...s, canWrite } : s));
                }}
              >
                <option value="read">Read</option>
                <option value="write">Write</option>
              </select>
            )}
          />
        ) : (
          <button
            type="button"
            className="w-fit rounded-md border border-purple-200 px-3 py-2 text-sm font-medium text-[#770FC2] hover:bg-[#F8F7FB]"
            onClick={() => setShowPicker(true)}
          >
            + Assign people (optional)
          </button>
        )
      )}
    </div>
  );
}
