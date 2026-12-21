"use client";

import { useState, type ReactNode } from "react";

type PeoplePickerProps = {
  people: { id: string; name: string; email?: string }[];
  /** Who is picked to start with; empty for a new record. */
  selectedIds: string[];
  /** The form field each picked id is posted as, once per person. */
  name: string | ((id: string) => string);
  /** When supplied, selectedIds is controlled by the parent form. */
  onSelectionChange?: (ids: string[]) => void;
  selectionControl?: (id: string, name: string) => ReactNode;
  requiredMessage?: string;
  allowSelectAll?: boolean;
  selectionLocked?: boolean;
  legend: string;
  legendClassName?: string;
  hint?: string;
  /** What the picked people are, for screen readers: "watchers". */
  groupLabel: string;
};

/**
 * Picks any number of people from a searchable list, showing the ones picked
 * as removable chips above it. Used for a task's watchers and for who a
 * calendar entry is shared with.
 */
export default function PeoplePicker({
  people,
  selectedIds,
  name,
  legend,
  legendClassName = "text-sm font-medium text-slate-700",
  hint,
  groupLabel,
  onSelectionChange,
  selectionControl,
  requiredMessage,
  allowSelectAll = false,
  selectionLocked = false,
}: PeoplePickerProps) {
  const [localIds, setLocalIds] = useState(selectedIds);
  const selected = new Set(onSelectionChange ? selectedIds : localIds);
  const [query, setQuery] = useState("");

  const needle = query.trim().toLowerCase();
  const visible = needle
    ? people.filter((person) => person.name.toLowerCase().includes(needle) ||
        person.email?.toLowerCase().includes(needle))
    : people;
  const chosen = people.filter((person) => selected.has(person.id));
  const selectedCount = allowSelectAll
    ? visible.filter(person => selected.has(person.id)).length
    : 0;

  function toggle(ids: string[], on: boolean) {
    const next = new Set(selected);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    (onSelectionChange ?? setLocalIds)([...next]);
  }

  return (
    <fieldset className="grid gap-2">
      <legend className={legendClassName}>{legend}</legend>
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}

      {!selectionLocked && chosen.length > 0 ? (
        <div className={`flex flex-wrap gap-1.5 ${allowSelectAll ? "max-h-40 overflow-y-auto" : ""}`}>
          {chosen.map((person) => (
            <span
              key={person.id}
              className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#F3E8FF] px-2.5 py-1 text-xs font-medium text-[#770FC2] transition hover:bg-[#E9D5FF]"
            >
              {selectionControl && <span className="truncate" title={person.email}>{person.name}</span>}
              {selectionControl?.(person.id, person.name)}
              <button
                type="button"
                onClick={() => toggle([person.id], false)}
                className="inline-flex items-center gap-1"
                aria-label={`Remove ${person.name} from ${groupLabel}`}
              >
                {!selectionControl && person.name}
                <span aria-hidden className={selectionControl ? "grid size-6 place-items-center text-base" : undefined}>&times;</span>
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <div className="rounded-md border border-slate-300">
        <input
          type="search"
          ref={input => {
            input?.setCustomValidity(!chosen.length && requiredMessage ? requiredMessage : "");
          }}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={selectionControl ? "Search by name or email" : "Search employees"}
          aria-label={selectionLocked ? `Search ${groupLabel}` : `Search employees to add as ${groupLabel}`}
          className="w-full rounded-t-md border-0 border-b border-slate-200 px-3 py-2 text-sm outline-none"
        />
        {allowSelectAll && visible.length > 0 && (
          <label className="flex cursor-pointer has-disabled:cursor-default items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              disabled={selectionLocked}
              checked={selectedCount === visible.length}
              ref={input => {
                if (input) input.indeterminate = selectedCount > 0 && selectedCount < visible.length;
              }}
              onChange={event => toggle(visible.map(person => person.id), event.target.checked)}
              className="h-4 w-4 shrink-0 rounded border-slate-300 accent-[#770FC2]"
            />
            {needle ? "Select all matches" : "Select all"}
            <span className="ml-auto text-xs text-slate-500">
              {selectedCount} of {visible.length} selected
            </span>
          </label>
        )}
        <div className="grid max-h-48 gap-0.5 overflow-y-auto p-1 sm:grid-cols-2">
          {visible.length === 0 ? (
            <p className="px-2 py-3 text-xs text-slate-400 sm:col-span-2">
              No one matches.
            </p>
          ) : (
            visible.map((person) => (
              <div
                key={person.id}
                className="flex items-center rounded text-sm text-slate-700 hover:bg-slate-50"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer has-disabled:cursor-default items-center gap-2 px-2 py-1.5">
                  <input
                    type="checkbox"
                    disabled={selectionLocked}
                    checked={selected.has(person.id)}
                    onChange={(event) => toggle([person.id], event.target.checked)}
                    className="h-4 w-4 shrink-0 rounded border-slate-300 accent-[#770FC2]"
                  />
                  <span className="truncate" title={person.email}>{person.name}</span>
                </label>
                {selectionLocked && selected.has(person.id) && selectionControl?.(person.id, person.name)}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Submitted from here rather than by the checkboxes, so someone hidden
          by the search still goes with the form. */}
      {[...selected].map((id) => (
        <input key={id} type="hidden" name={typeof name === "string" ? name : name(id)} value={id} />
      ))}
    </fieldset>
  );
}
