"use client";

import { useId, useState, type ReactNode } from "react";
import Avatar from "@/components/ui/Avatar";

type EntryLabelProps = {
  name: string;
  title: string;
  badge: string;
};

export function EntryLabel({ name, title, badge }: EntryLabelProps) {
  return (
    <>
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <span aria-hidden className="shrink-0"><Avatar name={name} /></span>
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 flex-1 text-sm font-semibold leading-5 text-slate-900 [overflow-wrap:anywhere]">{title}</span>
          <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
            {badge}
          </span>
        </span>
      </span>
      <span aria-hidden className="ml-auto shrink-0 -rotate-90 text-xs text-slate-400 transition-transform group-aria-expanded:rotate-0">
        &#9660;
      </span>
    </>
  );
}

/** A compact disclosure on phones, with the same content always visible on desktop. */
export default function ExpandableEntry({ children, className, ...label }: EntryLabelProps & {
  className: string;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const panel = useId();

  return (
    <article className="min-w-0 max-md:rounded-lg max-md:border max-md:border-slate-200 max-md:bg-white max-md:shadow-sm">
      <button type="button" aria-expanded={expanded} aria-controls={panel}
        onClick={() => setExpanded(value => !value)}
        className="group flex min-h-14 w-full items-center justify-between gap-3 rounded-lg px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500 md:hidden">
        <EntryLabel {...label} />
      </button>
      <div id={panel} className={`${className} max-md:border-t max-md:border-slate-100 ${expanded ? "" : "max-md:hidden"}`}>
        {children}
      </div>
    </article>
  );
}
